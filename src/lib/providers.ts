/**
 * Server-side vision provider adapters. Keys come from .env — they never
 * reach the browser. Only import this module from API route handlers.
 */

import { SYSTEM_PROMPT, userPrompt } from "./prompt";
import {
  normalizeSlide,
  type Provider,
  type ProviderInfo,
  type SlideExtract,
} from "./types";

export interface PagePayload {
  pageNumber: number;
  imageB64: string;
  mediaType: string;
  rawText: string;
}

const MODELS = {
  openai: () => process.env.OPENAI_MODEL || "gpt-4o",
  gemini: () => process.env.GEMINI_MODEL || "gemini-2.5-flash",
  anthropic: () => process.env.ANTHROPIC_MODEL || "claude-opus-4-6",
};

export function configuredProviders(): {
  providers: ProviderInfo[];
  defaultProvider: Provider;
} {
  const providers: ProviderInfo[] = [
    { id: "gemini", label: "Google Gemini", configured: !!process.env.GEMINI_API_KEY, model: MODELS.gemini() },
    { id: "openai", label: "OpenAI", configured: !!process.env.OPENAI_API_KEY, model: MODELS.openai() },
    { id: "anthropic", label: "Anthropic Claude", configured: !!process.env.ANTHROPIC_API_KEY, model: MODELS.anthropic() },
    { id: "mock", label: "Demo mode (no AI key)", configured: true, model: "builtin-mock" },
  ];
  const requested = (process.env.DEFAULT_PROVIDER || "").toLowerCase() as Provider;
  const isUsable = (id: string) =>
    providers.some((p) => p.id === id && p.configured);
  const defaultProvider: Provider = isUsable(requested)
    ? requested
    : (providers.find((p) => p.configured && p.id !== "mock")?.id as Provider) ?? "mock";
  return { providers, defaultProvider };
}

/* ---------------------------------- utils --------------------------------- */

class ProviderError extends Error {
  constructor(msg: string, public retryable: boolean) {
    super(msg);
  }
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs = 150_000,
): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
}

function parseModelJson(text: string): unknown {
  let t = (text || "").trim();
  t = t.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`model did not return JSON (got: "${t.slice(0, 120)}...")`);
  }
  return JSON.parse(t.slice(start, end + 1));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withRetries<T>(fn: () => Promise<T>): Promise<T> {
  const delays = [2_000, 6_000];
  let lastErr: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      const retryable =
        e instanceof ProviderError ? e.retryable : true; // network/timeouts retry
      if (!retryable || attempt === delays.length) break;
      await sleep(delays[attempt]);
    }
  }
  throw lastErr;
}

async function readError(res: Response): Promise<never> {
  const text = (await res.text().catch(() => "")).slice(0, 300);
  const retryable = res.status === 429 || res.status >= 500;
  throw new ProviderError(`HTTP ${res.status}: ${text}`, retryable);
}

/* -------------------------------- providers ------------------------------- */

async function callOpenAI(page: PagePayload): Promise<unknown> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new ProviderError("OPENAI_API_KEY is not configured", false);
  const res = await postJson(
    "https://api.openai.com/v1/chat/completions",
    { authorization: `Bearer ${key}` },
    {
      model: MODELS.openai(),
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: userPrompt(page.pageNumber, page.rawText) },
            {
              type: "image_url",
              image_url: { url: `data:${page.mediaType};base64,${page.imageB64}` },
            },
          ],
        },
      ],
      response_format: { type: "json_object" },
    },
  );
  if (!res.ok) await readError(res);
  const data = await res.json();
  return parseModelJson(data?.choices?.[0]?.message?.content ?? "");
}

async function callGemini(page: PagePayload): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ProviderError("GEMINI_API_KEY is not configured", false);
  const model = MODELS.gemini();
  const res = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {},
    {
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [
        {
          role: "user",
          parts: [
            { text: userPrompt(page.pageNumber, page.rawText) },
            { inlineData: { mimeType: page.mediaType, data: page.imageB64 } },
          ],
        },
      ],
      generationConfig: { temperature: 0, responseMimeType: "application/json" },
    },
  );
  if (!res.ok) await readError(res);
  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts ?? [])
    .map((p: { text?: string }) => p?.text ?? "")
    .join("");
  return parseModelJson(text);
}

async function callAnthropic(page: PagePayload): Promise<unknown> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new ProviderError("ANTHROPIC_API_KEY is not configured", false);
  const res = await postJson(
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": key, "anthropic-version": "2023-06-01" },
    {
      model: MODELS.anthropic(),
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: page.mediaType,
                data: page.imageB64,
              },
            },
            { type: "text", text: userPrompt(page.pageNumber, page.rawText) },
          ],
        },
      ],
      // Note: no temperature/top_p — current Claude models reject sampling params.
    },
  );
  if (!res.ok) await readError(res);
  const data = await res.json();
  const text = (data?.content ?? [])
    .filter((b: { type?: string }) => b?.type === "text")
    .map((b: { text?: string }) => b?.text ?? "")
    .join("");
  return parseModelJson(text);
}

function mockExtract(page: PagePayload): SlideExtract {
  const lines = (page.rawText || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const title =
    lines.find((l) => l.length > 3 && !/^\d+$/.test(l))?.slice(0, 120) ??
    `Page ${page.pageNumber}`;
  const compact = (page.rawText || "").replace(/\s+/g, " ").trim();
  const slide_type =
    page.pageNumber === 1
      ? "title"
      : compact.length < 180
        ? "section_divider"
        : "content";
  const figures = Array.from(
    new Set(compact.match(/[₹]?[\d][\d,.]*%?/g) ?? []),
  ).slice(0, 10);
  return normalizeSlide(
    {
      page_number: page.pageNumber,
      slide_type,
      title,
      narrative:
        "Demo mode (no AI key): only the slide title and raw figures were captured. Configure a Gemini, OpenAI, or Claude key in .env to extract every chart as structured, labeled data.",
      tables: figures.length
        ? [
            {
              title: "Raw figures detected on this slide (unstructured)",
              columns: ["figure"],
              rows: figures.map((f) => [f]),
            },
          ]
        : [],
      flags: [
        {
          item: "demo mode",
          issue:
            "Extraction ran without an AI provider; charts were not interpreted.",
        },
      ],
    },
    page.pageNumber,
  );
}

export async function extractPage(
  provider: Provider,
  page: PagePayload,
): Promise<SlideExtract> {
  if (provider === "mock") return mockExtract(page);
  const call =
    provider === "openai"
      ? callOpenAI
      : provider === "gemini"
        ? callGemini
        : provider === "anthropic"
          ? callAnthropic
          : null;
  if (!call) throw new Error(`Unknown provider: ${provider}`);
  const raw = await withRetries(() => call(page));
  return normalizeSlide(raw, page.pageNumber);
}
