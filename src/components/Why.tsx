import Image from "next/image";
import Reveal from "./Reveal";

const DECKS = [
  "Earnings & IR decks",
  "Sales & partner decks",
  "Board & strategy packs",
  "Product launches",
  "Research & training decks",
  "Policy & compliance docs",
];

export default function Why() {
  return (
    <section id="why" className="relative py-24">
      <div className="orb left-[-10rem] top-1/3 h-96 w-96 bg-flame-600/15" />
      <div className="container-px relative grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <Reveal>
          <div className="card overflow-hidden p-2">
            <Image
              src="/img/agents.jpg"
              alt="AI agents scanning charts"
              width={800}
              height={800}
              className="rounded-[0.9rem] object-cover"
            />
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <p className="eyebrow">Who it&apos;s for</p>
          <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold leading-tight">
            Not just IR decks.{" "}
            <span className="text-flame-400">Any deck AI will traverse.</span>
          </h2>
          <p className="mt-4 max-w-lg text-skysoft-200/85">
            If an AI will ever read it, publish an edition it can&apos;t
            misread.
          </p>
          <ul className="mt-8 flex flex-wrap gap-3">
            {DECKS.map((d) => (
              <li
                key={d}
                className="glass rounded-full px-5 py-2.5 text-sm font-medium text-skysoft-200 transition-colors hover:text-white hover:border-flame-400/40"
              >
                {d}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
