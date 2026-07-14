export type Provider = "openai" | "gemini" | "anthropic" | "mock";

export interface KPI {
  label?: string | null;
  value?: string | null;
  unit?: string | null;
  period?: string | null;
  qualifier?: string | null;
}

export interface Series {
  name?: string | null;
  values: (string | number | null)[];
}

export interface Chart {
  chart_type?: string | null;
  title?: string | null;
  units?: string | null;
  x_labels: (string | number)[];
  series: Series[];
  annotations: string[];
  takeaway?: string | null;
}

export interface TableData {
  title?: string | null;
  columns: (string | number)[];
  rows: (string | number | null)[][];
}

export interface Flag {
  item?: string | null;
  issue?: string | null;
}

export interface SlideExtract {
  page_number: number;
  slide_type: string; // title | section_divider | content
  title?: string | null;
  narrative?: string | null;
  kpis: KPI[];
  charts: Chart[];
  tables: TableData[];
  footnotes: string[];
  flags: Flag[];
  error?: string | null;
}

export interface ModelOption {
  id: string;
  label: string;
  hint: string; // "cheapest" | "best value" | "highest quality" | ...
  cost: "$" | "$$" | "$$$";
}

export interface ProviderInfo {
  id: Provider;
  label: string;
  configured: boolean;
  models: ModelOption[];
  defaultModel: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const asArray = (v: any): any[] => (Array.isArray(v) ? v : []);
const asStr = (v: any): string | null =>
  v === null || v === undefined ? null : String(v);

/** Defensively normalize whatever the model returned into a SlideExtract. */
export function normalizeSlide(raw: any, pageNumber: number): SlideExtract {
  const r = raw && typeof raw === "object" ? raw : {};
  return {
    page_number: Number(r.page_number) || pageNumber,
    slide_type: asStr(r.slide_type) || "content",
    title: asStr(r.title),
    narrative: asStr(r.narrative),
    kpis: asArray(r.kpis).map((k: any) => ({
      label: asStr(k?.label),
      value: asStr(k?.value),
      unit: asStr(k?.unit),
      period: asStr(k?.period),
      qualifier: asStr(k?.qualifier),
    })),
    charts: asArray(r.charts).map((c: any) => ({
      chart_type: asStr(c?.chart_type),
      title: asStr(c?.title),
      units: asStr(c?.units),
      x_labels: asArray(c?.x_labels),
      series: asArray(c?.series).map((s: any) => ({
        name: asStr(s?.name),
        values: asArray(s?.values),
      })),
      annotations: asArray(c?.annotations).map((a: any) => String(a)),
      takeaway: asStr(c?.takeaway),
    })),
    tables: asArray(r.tables).map((t: any) => ({
      title: asStr(t?.title),
      columns: asArray(t?.columns),
      rows: asArray(t?.rows).map((row: any) => asArray(row)),
    })),
    footnotes: asArray(r.footnotes).map((f: any) => String(f)),
    flags: asArray(r.flags).map((f: any) => ({
      item: asStr(f?.item),
      issue: asStr(f?.issue),
    })),
    error: asStr(r.error),
  };
}

export function errorSlide(pageNumber: number, message: string): SlideExtract {
  return {
    page_number: pageNumber,
    slide_type: "content",
    title: null,
    narrative: null,
    kpis: [],
    charts: [],
    tables: [],
    footnotes: [],
    flags: [{ item: `page ${pageNumber}`, issue: `Extraction failed: ${message}` }],
    error: message,
  };
}
