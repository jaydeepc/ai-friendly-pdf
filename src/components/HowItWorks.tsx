import Reveal from "./Reveal";

const STEPS = [
  {
    n: "01",
    title: "Upload a deck",
    body: "Pages render in your browser — the file is never stored.",
  },
  {
    n: "02",
    title: "AI reads every slide",
    body: "Charts become data. Nothing is guessed; unclear values are flagged.",
  },
  {
    n: "03",
    title: "Download & publish",
    body: "Markdown, plain text, and JSON — ready to sit next to the PDF.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how" className="relative py-24">
      <div className="container-px">
        <Reveal className="text-center">
          <p className="eyebrow">How it works</p>
          <h2 className="mx-auto mt-3 max-w-2xl text-3xl sm:text-4xl font-extrabold leading-tight">
            Three steps to <span className="text-flame-400">agent-ready</span>
          </h2>
        </Reveal>

        <div className="relative mt-14 grid gap-6 md:grid-cols-3">
          <div className="pointer-events-none absolute left-[16%] right-[16%] top-10 hidden border-t-2 border-dashed border-skysoft-300/20 md:block" />
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={0.1 * i}>
              <div className="card relative h-full p-7">
                <div className="relative z-10 inline-flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-flame-600 to-flame-400 text-sm font-extrabold text-white shadow-lg shadow-flame-600/30">
                  {s.n}
                </div>
                <h3 className="mt-5 text-lg font-bold text-white">{s.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-skysoft-200/80">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
