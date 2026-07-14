# AgentReady — AI-Friendly PDF Converter

**By Piramal Finance.** Convert investor-relations results presentations into
machine-readable editions that AI research agents can consume accurately.

Slide decks encode meaning spatially — position, colour, proximity, chart
geometry. PDF text extractors flatten that into a token stream in whatever
order the layout engine emits, so an AI reading the raw PDF can pair the right
number with the wrong year. AgentReady renders every page, has a vision model
transcribe every chart into labeled data (numbers exactly as printed, nothing
guessed, uncertainties flagged), and assembles a canonical Markdown / plain
text / JSON edition for Investor Relations to review and publish.

## Stack

- **Next.js 16 (App Router) + TypeScript + Tailwind v4 + framer-motion**
- **pdf.js** renders PDF pages client-side (decks never touch server storage)
- API routes call the configured vision model server-side:
  **Google Gemini, OpenAI, or Anthropic Claude** — keys live in `.env`
- Demo mode works with no keys (titles + raw figures only, clearly labeled)

## Quickstart

```bash
npm install
cp .env.example .env   # add at least one provider key
npm run dev            # http://localhost:3000
```

`.env`:

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Enable that provider's models in the UI picker |
| `DEFAULT_PROVIDER` | Preselected engine (`gemini`/`openai`/`anthropic`/`mock`) |
| `GEMINI_MODEL` / `OPENAI_MODEL` / `ANTHROPIC_MODEL` | Optional: add a custom model to the picker and make it default |
| `CONVERT_PASSWORD` | Shared access code required to convert (empty = gate off). Enforced server-side. |

**Model picker** (validated server-side; cheapest preselected). Rough cost for a
56-page deck: Gemini 2.5 Flash-Lite ≈ $0.05 · Flash ≈ $0.25 · GPT-4.1 mini ≈
$0.25 · Claude Haiku 4.5 ≈ $0.6 · Claude Sonnet 5 ≈ $1.5–2 · Gemini 2.5 Pro ≈
$1.5 · Claude Opus 4.6/4.8 ≈ $3+.

## How it works

1. **Browser**: pdf.js renders each page to a JPEG + extracts the raw text
   layer (used only to double-check digits, never for structure).
2. **`POST /api/extract`** (per page): the vision model returns strict JSON —
   narrative, KPIs, every chart as `x_labels × series`, tables, footnotes, and
   `flags` for anything unreadable/ambiguous. Values are transcribed exactly
   as printed (₹, %, ~, ranges, Indian digit grouping preserved).
3. **Browser** assembles the outputs: `deck.ai.md` (canonical), `deck.ai.txt`
   (prose edition), `deck.ai.json` (raw structured data), plus a review-flags
   panel for IR sign-off.

## Publishing workflow (recommended)

1. Convert the deck; fix/verify every flagged item with IR.
2. Publish `*.ai.md` next to the PDF on your IR page.
3. Reference it from `llms.txt` on your website so agents can discover it.

## Notes for operators

- Keys are server-side only; the browser never sees them.
- A results deck is price-sensitive before announcement (UPSI). Run
  conversions **after** publication, or self-host and use zero-retention API
  tiers with provider agreements that fit your compliance posture.
- Output is always a **draft pending IR review** — the file header says so and
  the converter surfaces per-slide flags.
- Replace the placeholder logo in `src/components/Logo.tsx` with the official
  asset when available.
- The landing-page imagery lives in `public/img/` (generated; swap freely).
