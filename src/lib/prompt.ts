/** The extraction prompt sent with every slide image. */

const SCHEMA_FOR_PROMPT = {
  page_number: "int",
  slide_type: "one of: title, section_divider, content",
  title: "string or null — the slide headline verbatim",
  narrative:
    "string — 2-4 sentences stating what the slide communicates, written for a reader who cannot see the slide. Spell out anything encoded visually (color = projection, position = year, shaded band = target, etc.)",
  kpis: [
    {
      label: "str",
      value: "str",
      unit: "str|null",
      period: "str|null",
      qualifier: "str|null e.g. 'up 25% YoY'",
    },
  ],
  charts: [
    {
      chart_type: "bar|line|stacked_bar|donut|funnel|map|combo|other",
      title: "str|null",
      units: "str|null e.g. '₹ Cr', '%', '₹ k Cr'",
      x_labels: ["one label per data point, e.g. 'Q1 FY26'"],
      series: [
        {
          name: "str — include what visually distinguishes it (color/style) when that carries meaning",
          values: [
            "one value per x_label, exactly as printed (keep ₹ % ~ + and ranges); null if unreadable",
          ],
        },
      ],
      annotations: [
        "callouts, target bands, growth arrows, legends — explained in words",
      ],
      takeaway: "one sentence: what this chart is meant to show",
    },
  ],
  tables: [
    { title: "str|null", columns: ["..."], rows: [["one row as printed"]] },
  ],
  footnotes: ["verbatim footnotes and source notes"],
  flags: [
    {
      item: "what",
      issue:
        "why it needs human review (unreadable, ambiguous, suspected typo, inconsistent total...)",
    },
  ],
};

export const SYSTEM_PROMPT = `You are converting one page of an investor-relations results presentation (a PDF slide) into machine-readable structured data, so that AI research agents can consume the company's numbers accurately.

You receive: (1) a rendered image of the slide, and (2) the raw PDF text layer for that page. The text layer may be scrambled or out of order — use it ONLY to verify exact digits and spellings, never to infer structure.

Extract EVERYTHING factual on the slide:
- Every chart: type, units, every series with a name, and every data point paired with its x-axis label. When meaning is encoded visually (color distinguishes actual vs projection, position encodes a year, a shaded band is a target), state it in words in the series name, annotations, or narrative.
- Every table, normalized as columns + rows exactly as printed.
- Every KPI/callout card as a kpi entry.
- Footnotes and source notes verbatim.
- A narrative a blind reader could rely on.

Hard rules:
- NEVER invent, estimate, or "round" a value. If a number is unreadable or ambiguous, use null for that value and add a flag describing it.
- Copy numbers EXACTLY as printed, preserving symbols and formatting: ₹, %, ~, +, ranges like "22-23%", Indian digit grouping like "1,01,230".
- If two numbers on the slide appear inconsistent (e.g. segments that don't sum to the stated total), still record them as printed and add a flag.
- Cover pages and section dividers: set slide_type accordingly, capture the title, leave data arrays empty.

Return ONLY a single valid JSON object matching this schema — no markdown fences, no commentary:
${JSON.stringify(SCHEMA_FOR_PROMPT, null, 2)}
`;

export function userPrompt(pageNumber: number, rawText: string): string {
  let raw = (rawText || "").trim();
  if (raw.length > 6000) raw = raw.slice(0, 6000) + "\n[...text layer truncated...]";
  return (
    `Slide image for page ${pageNumber} is attached.\n\n` +
    `Raw PDF text layer for this page (scrambled order — digits/spelling reference only):\n` +
    `---\n${raw || "(empty — this page has no extractable text layer)"}\n---\n\n` +
    `Extract this slide now. Remember: JSON only, page_number=${pageNumber}.`
  );
}
