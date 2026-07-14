"use client";

import Reveal from "./Reveal";

/* The scrambled stream below is the real `pdftotext` output of slide 5 of a
   published results deck — the motivating example for this product. */
const SOUP = `5
2  Profitability – On track to achieve
long range goals
1.5%
1.6%
1.8%
2.1%
1.1% 1.0% 1.1%
1.7%
0.00%
0.25%
0.50%
0.75%
1.00%
1.25%
1.50%
1.75%
2.00%
2.25%
2.50%
2.75%
3.00%
3.25%
Q1 Q2 Q3 Q4
FY26 FY25
Long range goal*
2.1 2.1
2.3
2.6 2.6 2.6
2.8
2.9
3.0
3.2`;

function MiniChart() {
  // Recreates the RoAUM chart: FY26 (orange) vs FY25 (blue), Q1..Q4, y 0–3.25%
  const pts = (vals: number[]) =>
    vals
      .map((v, i) => `${24 + i * 56},${118 - (v / 3.25) * 100}`)
      .join(" ");
  const fy26 = [1.5, 1.6, 1.8, 2.1];
  const fy25 = [1.1, 1.0, 1.1, 1.7];
  return (
    <svg viewBox="0 0 220 140" className="w-full" aria-hidden>
      <rect x="14" y="8" width="196" height="18" rx="3" fill="#A9CBEA" opacity="0.14" />
      <text x="112" y="21" textAnchor="middle" fontSize="9" fill="#A9CBEA" opacity="0.9">
        Long range goal*
      </text>
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1="18" x2="206" y1={118 - i * 31} y2={118 - i * 31} stroke="#A9CBEA" strokeOpacity="0.12" />
      ))}
      <polyline points={pts(fy26)} fill="none" stroke="#F26522" strokeWidth="2.5" strokeLinecap="round" />
      <polyline points={pts(fy25)} fill="none" stroke="#7FB2E5" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 0" />
      {fy26.map((v, i) => (
        <g key={`o${i}`}>
          <circle cx={24 + i * 56} cy={118 - (v / 3.25) * 100} r="3" fill="#F26522" />
          <text x={24 + i * 56} y={118 - (v / 3.25) * 100 - 7} textAnchor="middle" fontSize="8.5" fill="#FBA25C" fontWeight="700">
            {v.toFixed(1)}%
          </text>
        </g>
      ))}
      {fy25.map((v, i) => (
        <g key={`b${i}`}>
          <circle cx={24 + i * 56} cy={118 - (v / 3.25) * 100} r="3" fill="#7FB2E5" />
          <text x={24 + i * 56} y={118 - (v / 3.25) * 100 + 14} textAnchor="middle" fontSize="8.5" fill="#A9CBEA">
            {v.toFixed(1)}%
          </text>
        </g>
      ))}
      {["Q1", "Q2", "Q3", "Q4"].map((q, i) => (
        <text key={q} x={24 + i * 56} y="134" textAnchor="middle" fontSize="9" fill="#A9CBEA" opacity="0.85">
          {q}
        </text>
      ))}
    </svg>
  );
}

const STRUCTURED = [
  "**Growth business RoAUM** _(line; units: %)_",
  "",
  "| Quarter | FY26 (orange) | FY25 (blue) |",
  "| ------- | ------------- | ----------- |",
  "| Q1      | 1.5%          | 1.1%        |",
  "| Q2      | 1.6%          | 1.0%        |",
  "| Q3      | 1.8%          | 1.1%        |",
  "| Q4      | 2.1%          | 1.7%        |",
  "",
  "- ℹ️ Shaded band = long-range goal (Mar-28)",
].join("\n");

function Panel({
  step,
  title,
  caption,
  tone,
  children,
}: {
  step: string;
  title: string;
  caption: string;
  tone: "ok" | "bad" | "brand";
  children: React.ReactNode;
}) {
  const toneCls =
    tone === "bad"
      ? "text-red-300"
      : tone === "ok"
        ? "text-emerald-300"
        : "text-flame-300";
  return (
    <div className="card flex h-full flex-col p-5">
      <p className="eyebrow !text-skysoft-300/70">{step}</p>
      <h3 className="mt-1.5 text-lg font-bold text-white">{title}</h3>
      <div className="mt-4 flex-1 overflow-hidden rounded-xl border border-skysoft-300/10 bg-navy-950/70">
        {children}
      </div>
      <p className={`mt-4 text-sm font-medium leading-snug ${toneCls}`}>{caption}</p>
    </div>
  );
}

export default function TokenSoupDemo() {
  return (
    <section id="demo" className="relative py-24">
      <div className="container-px">
        <Reveal>
          <p className="eyebrow">A real slide · a real extraction</p>
          <h2 className="mt-3 max-w-3xl text-3xl sm:text-4xl font-extrabold leading-tight">
            Slides speak in{" "}
            <span className="text-flame-400">position and colour</span>.
            AI gets token soup.
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          <Reveal delay={0.05}>
            <Panel
              step="What people see"
              title="A two-series chart"
              tone="brand"
              caption="Colour and position carry the meaning."
            >
              <div className="p-4">
                <p className="mb-1 text-[11px] font-semibold text-skysoft-200/80">
                  Growth business RoAUM
                </p>
                <MiniChart />
              </div>
            </Panel>
          </Reveal>

          <Reveal delay={0.15}>
            <Panel
              step="What AI is given"
              title="Token soup"
              tone="bad"
              caption="Which number belongs to which year? The stream doesn't say."
            >
              <div className="relative h-64 overflow-hidden p-4 font-mono text-[11px] leading-relaxed text-skysoft-200/75">
                <div className="soup-scroll whitespace-pre">
                  {SOUP}
                  {"\n"}
                  {SOUP}
                </div>
                <div className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-navy-950 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-navy-950 to-transparent" />
              </div>
            </Panel>
          </Reveal>

          <Reveal delay={0.25}>
            <Panel
              step="What AgentReady delivers"
              title="Data an agent can cite"
              tone="ok"
              caption="Every value paired with its label. Colour spelled out in words."
            >
              <pre className="panel-scroll h-64 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-emerald-100/90 whitespace-pre">
                {STRUCTURED}
              </pre>
            </Panel>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
