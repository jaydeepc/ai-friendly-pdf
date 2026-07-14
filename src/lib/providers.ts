/**
 * Server-side vision provider adapters. Keys come from .env — they never
 * reach the browser. Only import this module from API route handlers.
 */

import { SYSTEM_PROMPT, userPrompt } from "./prompt";
import {
  normalizeSlide,
  type ModelOption,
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

/** Curated, server-validated model options per provider (cheapest first). */
const CATALOG: Record<Exclude<Provider, "mock">, ModelOption[]> = {
  gemini: [
    { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite", hint: "cheapest", cost: "$" },
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", hint: "best value", cost: "$" },
    { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro", hint: "highest quality", cost: "$$" },
  ],
  openai: [
    { id: "gpt-4o-mini", label: "GPT-4o mini", hint: "cheapest", cost: "$" },
    { id: "gpt-4.1-mini", label: "GPT-4.1 mini", hint: "best value", cost: "$" },
    { id: "gpt-4.1", label: "GPT-4.1", hint: "higher quality", cost: "$$" },
  ],
  anthropic: [
    { id: "claude-haiku-4-5", label: "Claude Haiku 4.5", hint: "cheapest", cost: "$" },
    { id: "claude-sonnet-5", label: "Claude Sonnet 5", hint: "best value", cost: "$$" },
    { id: "claude-opus-4-6", label: "Claude Opus 4.6", hint: "high quality", cost: "$$$" },
    { id: "claude-opus-4-8", label: "Claude Opus 4.8", hint: "max quality", cost: "$$$" },
  ],
};

const ENV_OVERRIDE: Record<Exclude<Provider, "mock">, string | undefined> = {
  gemini: process.env.GEMINI_MODEL,
  openai: process.env.OPENAI_MODEL,
  anthropic: process.env.ANTHROPIC_MODEL,
};

function modelsFor(provider: Exclude<Provider, "mock">): ModelOption[] {
  const models = [...CATALOG[provider]];
  const override = (ENV_OVERRIDE[provider] || "").trim();
  if (override && !models.some((m) => m.id === override)) {
    models.push({ id: override, label: override, hint: "custom (from env)", cost: "$$" });
  }
  return models;
}

function defaultModelFor(provider: Exclude<Provider, "mock">): string {
  const override = (ENV_OVERRIDE[provider] || "").trim();
  return override || CATALOG[provider][0].id; // cheapest first = default
}

export function resolveModel(provider: Provider, requested: string): string {
  if (provider === "mock") return "builtin-mock";
  const allowed = modelsFor(provider);
  const wanted = (requested || "").trim();
  if (!wanted) return defaultModelFor(provider);
  const found = allowed.find((m) => m.id === wanted);
  if (!found) throw new Error(`Model "${wanted}" is not enabled for ${provider}`);
  return found.id;
}

export function configuredProviders(): {
  providers: ProviderInfo[];
  defaultProvider: Provider;
} {
  const providers: ProviderInfo[] = [
    { id: "gemini", label: "Google Gemini", configured: !!process.env.GEMINI_API_KEY, models: modelsFor("gemini"), defaultModel: defaultModelFor("gemini") },
    { id: "openai", label: "OpenAI", configured: !!process.env.OPENAI_API_KEY, models: modelsFor("openai"), defaultModel: defaultModelFor("openai") },
    { id: "anthropic", label: "Anthropic Claude", configured: !!process.env.ANTHROPIC_API_KEY, models: modelsFor("anthropic"), defaultModel: defaultModelFor("anthropic") },
    {
      id: "mock",
      label: "Demo mode",
      configured: true,
      models: [{ id: "builtin-mock", label: "Demo mode (no AI)", hint: "free, structure only", cost: "$" }],
      defaultModel: "builtin-mock",
    },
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

async function callOpenAI(model: string, page: PagePayload): Promise<unknown> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new ProviderError("OPENAI_API_KEY is not configured", false);
  const res = await postJson(
    "https://api.openai.com/v1/chat/completions",
    { authorization: `Bearer ${key}` },
    {
      model,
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

async function callGemini(model: string, page: PagePayload): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ProviderError("GEMINI_API_KEY is not configured", false);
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

async function callAnthropic(model: string, page: PagePayload): Promise<unknown> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new ProviderError("ANTHROPIC_API_KEY is not configured", false);
  const res = await postJson(
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": key, "anthropic-version": "2023-06-01" },
    {
      model,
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
  requestedModel: string,
  page: PagePayload,
): Promise<SlideExtract> {
  if (provider === "mock") return mockExtract(page);
  const model = resolveModel(provider, requestedModel); // throws on unknown model
  const call =
    provider === "openai"
      ? callOpenAI
      : provider === "gemini"
        ? callGemini
        : provider === "anthropic"
          ? callAnthropic
          : null;
  if (!call) throw new Error(`Unknown provider: ${provider}`);
  const raw = await withRetries(() => call(model, page));
  return normalizeSlide(raw, page.pageNumber);
}
