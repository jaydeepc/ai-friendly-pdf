"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Logo from "@/components/Logo";
import { assembleJson, assembleMarkdown, assembleText, type DeckMeta } from "@/lib/assemble";
import { loadPdf, renderPage, type RenderedPage } from "@/lib/pdfclient";
import { errorSlide, type Provider, type ProviderInfo, type SlideExtract } from "@/lib/types";

type PageStatus = "pending" | "rendering" | "extracting" | "done" | "error";

interface PageState {
  number: number;
  status: PageStatus;
  thumbUrl?: string;
  error?: string;
}

type Phase = "idle" | "working" | "done";
type Tab = "preview" | "markdown" | "text" | "json" | "flags";

const CONCURRENCY = 3;

function download(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

async function extractViaApi(
  page: RenderedPage,
  provider: Provider,
): Promise<SlideExtract> {
  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider,
          pageNumber: page.number,
          imageB64: page.imageB64,
          mediaType: page.mediaType,
          rawText: page.rawText,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
      return data.slide as SlideExtract;
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(lastError);
}

export default function ConverterPage() {
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [provider, setProvider] = useState<Provider>("mock");
  const [phase, setPhase] = useState<Phase>("idle");
  const [fileName, setFileName] = useState("");
  const [pages, setPages] = useState<PageState[]>([]);
  const [slides, setSlides] = useState<(SlideExtract | null)[]>([]);
  const [outputs, setOutputs] = useState<{ md: string; txt: string; json: string } | null>(null);
  const [tab, setTab] = useState<Tab>("preview");
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const startedAt = useRef(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    fetch("/api/providers")
      .then((r) => r.json())
      .then((d) => {
        setProviders(d.providers ?? []);
        setProvider(d.defaultProvider ?? "mock");
      })
      .catch(() => setGlobalError("Could not load provider configuration."));
  }, []);

  useEffect(() => {
    if (phase !== "working") return;
    const t = setInterval(
      () => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)),
      1000,
    );
    return () => clearInterval(t);
  }, [phase]);

  const updatePage = useCallback((idx: number, patch: Partial<PageState>) => {
    setPages((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  }, []);

  const processBuffer = useCallback(
    async (buf: ArrayBuffer, name: string) => {
      setGlobalError(null);
      setOutputs(null);
      setFileName(name);
      setPhase("working");
      setTab("preview");
      startedAt.current = Date.now();
      setElapsed(0);
      try {
        const doc = await loadPdf(buf);
        const n = doc.numPages;
        setPages(
          Array.from({ length: n }, (_, i) => ({
            number: i + 1,
            status: "pending" as PageStatus,
          })),
        );
        const results: (SlideExtract | null)[] = new Array(n).fill(null);
        setSlides(results);

        let cursor = 0;
        const worker = async () => {
          while (true) {
            const idx = cursor++;
            if (idx >= n) return;
            try {
              updatePage(idx, { status: "rendering" });
              const rendered = await renderPage(doc, idx + 1);
              updatePage(idx, { status: "extracting", thumbUrl: rendered.thumbUrl });
              const slide = await extractViaApi(rendered, provider);
              results[idx] = slide;
              updatePage(idx, {
                status: "done",
                error: undefined,
              });
            } catch (e) {
              const msg = e instanceof Error ? e.message : String(e);
              results[idx] = errorSlide(idx + 1, msg);
              updatePage(idx, { status: "error", error: msg });
            }
            setSlides([...results]);
          }
        };
        await Promise.all(
          Array.from({ length: Math.min(CONCURRENCY, n) }, () => worker()),
        );

        const info = providers.find((p) => p.id === provider);
        const meta: DeckMeta = {
          sourceName: name,
          pageCount: n,
          provider,
          model: info?.model ?? "unknown",
          generatedAt: new Date().toISOString().slice(0, 19) + "Z",
        };
        const finalSlides = results.filter(Boolean) as SlideExtract[];
        setOutputs({
          md: assembleMarkdown(finalSlides, meta),
          txt: assembleText(finalSlides, meta),
          json: assembleJson(finalSlides, meta),
        });
        setPhase("done");
      } catch (e) {
        setGlobalError(e instanceof Error ? e.message : String(e));
        setPhase("idle");
      }
    },
    [provider, providers, updatePage],
  );

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        setGlobalError("Please upload a PDF file.");
        return;
      }
      if (file.size > 60 * 1024 * 1024) {
        setGlobalError("File larger than 60 MB — please split the deck.");
        return;
      }
      await processBuffer(await file.arrayBuffer(), file.name);
    },
    [processBuffer],
  );

  const stats = useMemo(() => {
    const done = pages.filter((p) => p.status === "done").length;
    const failed = pages.filter((p) => p.status === "error").length;
    return { done, failed, total: pages.length };
  }, [pages]);

  const flags = useMemo(
    () =>
      (slides.filter(Boolean) as SlideExtract[]).flatMap((s) =>
        s.flags.map((f) => ({ page: s.page_number, ...f })),
      ),
    [slides],
  );

  const providerInfo = providers.find((p) => p.id === provider);
  const busy = phase === "working";
  const baseName = fileName.replace(/\.pdf$/i, "") || "deck";

  const copyMd = async () => {
    if (!outputs) return;
    await navigator.clipboard.writeText(outputs.md);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="min-h-screen">
      <header className="glass sticky top-0 z-40">
        <div className="container-px flex h-16 items-center justify-between">
          <Link href="/" aria-label="Back to home">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <label htmlFor="provider" className="text-xs text-skysoft-300/70 hidden sm:block">
              Engine
            </label>
            <select
              id="provider"
              value={provider}
              disabled={busy}
              onChange={(e) => setProvider(e.target.value as Provider)}
              className="rounded-lg border border-skysoft-300/25 bg-navy-900 px-3 py-2 text-sm font-medium text-white outline-none focus:border-flame-400"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id} disabled={!p.configured}>
                  {p.label}
                  {p.configured ? "" : " — no key in .env"}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="container-px py-10">
        <div className="mb-8">
          <p className="eyebrow">Deck converter</p>
          <h1 className="mt-2 text-3xl font-extrabold">
            Upload a deck, get the{" "}
            <span className="text-flame-400">AI-friendly edition</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-skysoft-200/80">
            Each slide is read by{" "}
            <span className="font-semibold text-white">
              {providerInfo?.label ?? "…"}
            </span>
            {providerInfo && providerInfo.id !== "mock" && (
              <span className="text-skysoft-300/70"> ({providerInfo.model})</span>
            )}
            . Output: Markdown, plain text, and JSON — anything uncertain is
            flagged.
          </p>
        </div>

        {globalError && (
          <div className="mb-6 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {globalError}
          </div>
        )}

        {phase === "idle" && (
          <div
            className={`card relative flex min-h-72 flex-col items-center justify-center gap-4 border-2 border-dashed p-10 text-center transition-colors ${
              dragOver ? "border-flame-400 bg-flame-500/10" : "border-skysoft-300/25"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFile(f);
            }}
          >
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" className="text-flame-400" aria-hidden>
              <path d="M12 16V4m0 0 4 4m-4-4L8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <div>
              <p className="text-lg font-semibold text-white">
                Drop your deck here
              </p>
              <p className="mt-1 text-sm text-skysoft-300/70">
                Rendered in your browser — the file is never stored.
              </p>
            </div>
            <button className="btn-primary" onClick={() => inputRef.current?.click()}>
              Choose a PDF
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.currentTarget.value = "";
              }}
            />
          </div>
        )}

        {phase !== "idle" && (
          <>
            <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{fileName}</p>
                <p className="mt-0.5 text-xs text-skysoft-300/70">
                  {busy
                    ? `Converting… ${stats.done + stats.failed}/${stats.total} pages · ${elapsed}s elapsed`
                    : `Done — ${stats.done}/${stats.total} pages extracted` +
                      (stats.failed ? `, ${stats.failed} failed` : "") +
                      ` · ${flags.length} review flag(s)`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {busy && (
                  <span className="inline-flex h-5 w-5 animate-spin rounded-full border-2 border-flame-400 border-t-transparent" aria-label="working" />
                )}
                {!busy && (
                  <button
                    className="btn-ghost !px-4 !py-2 text-xs"
                    onClick={() => {
                      setPhase("idle");
                      setPages([]);
                      setSlides([]);
                      setOutputs(null);
                    }}
                  >
                    Convert another deck
                  </button>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-navy-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-flame-600 to-flame-400 transition-all duration-500"
                  style={{
                    width: `${stats.total ? ((stats.done + stats.failed) / stats.total) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="mb-8 grid grid-cols-4 gap-3 sm:grid-cols-7 lg:grid-cols-10">
              {pages.map((p, i) => (
                <div
                  key={p.number}
                  title={p.error ? `Page ${p.number}: ${p.error}` : `Page ${p.number}`}
                  className={`relative overflow-hidden rounded-lg border transition-all ${
                    p.status === "done"
                      ? "border-emerald-400/50"
                      : p.status === "error"
                        ? "border-red-400/60"
                        : p.status === "pending"
                          ? "border-skysoft-300/15 opacity-50"
                          : "border-flame-400/70"
                  }`}
                >
                  {p.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.thumbUrl} alt={`Page ${p.number}`} className="aspect-video w-full object-cover" />
                  ) : (
                    <div className="aspect-video w-full bg-navy-800/70" />
                  )}
                  <span className="absolute bottom-1 left-1 rounded bg-navy-950/80 px-1.5 py-0.5 text-[10px] font-semibold text-skysoft-200">
                    {p.number}
                  </span>
                  {(p.status === "rendering" || p.status === "extracting") && (
                    <span className="absolute right-1 top-1 inline-flex h-3.5 w-3.5 animate-spin rounded-full border-2 border-flame-400 border-t-transparent" />
                  )}
                  {p.status === "done" && (
                    <span className="absolute right-1 top-1 text-emerald-300 text-xs">✓</span>
                  )}
                  {p.status === "error" && (
                    <span className="absolute right-1 top-1 text-red-300 text-xs">✕</span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {outputs && (
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-skysoft-300/10 px-5 py-4">
              <div className="flex gap-1 rounded-lg bg-navy-900/80 p-1">
                {(
                  [
                    ["preview", "Preview"],
                    ["markdown", "Markdown"],
                    ["text", "Plain text"],
                    ["json", "JSON"],
                    ["flags", `Flags (${flags.length})`],
                  ] as [Tab, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setTab(id)}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      tab === id
                        ? "bg-flame-500 text-white"
                        : "text-skysoft-200/80 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn-ghost !px-4 !py-2 text-xs" onClick={copyMd}>
                  {copied ? "Copied ✓" : "Copy Markdown"}
                </button>
                <button
                  className="btn-ghost !px-4 !py-2 text-xs"
                  onClick={() => download(`${baseName}.ai.txt`, outputs.txt, "text/plain")}
                >
                  ↓ .txt
                </button>
                <button
                  className="btn-ghost !px-4 !py-2 text-xs"
                  onClick={() =>
                    download(`${baseName}.ai.json`, outputs.json, "application/json")
                  }
                >
                  ↓ .json
                </button>
                <button
                  className="btn-primary !px-4 !py-2 text-xs"
                  onClick={() => download(`${baseName}.ai.md`, outputs.md, "text/markdown")}
                >
                  ↓ Download Markdown
                </button>
              </div>
            </div>

            <div className="panel-scroll max-h-[36rem] overflow-auto p-6">
              {tab === "preview" && (
                <div className="md-preview">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{outputs.md}</ReactMarkdown>
                </div>
              )}
              {tab === "markdown" && (
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-skysoft-200/90">
                  {outputs.md}
                </pre>
              )}
              {tab === "text" && (
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-skysoft-200/90">
                  {outputs.txt}
                </pre>
              )}
              {tab === "json" && (
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-skysoft-200/90">
                  {outputs.json}
                </pre>
              )}
              {tab === "flags" && (
                <ul className="space-y-2">
                  {flags.length === 0 && (
                    <li className="text-sm text-skysoft-300/70">
                      No review flags — every value was read cleanly.
                    </li>
                  )}
                  {flags.map((f, i) => (
                    <li
                      key={i}
                      className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-100"
                    >
                      <span className="font-semibold">Slide {f.page}</span>
                      {f.item ? ` · ${f.item}` : ""} — {f.issue}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <p className="mt-8 text-center text-xs text-skysoft-300/50">
          Output is a machine-generated draft — review flagged items before
          publishing.
        </p>
      </main>
    </div>
  );
}
