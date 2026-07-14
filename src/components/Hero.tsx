import Link from "next/link";
import Image from "next/image";

export default function Hero() {
  return (
    <section className="relative overflow-hidden pt-36 pb-24">
      <div className="orb -top-24 -left-24 h-96 w-96 bg-navy-600/80" />
      <div className="orb top-40 right-[-8rem] h-[28rem] w-[28rem] bg-flame-600/25" />
      <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(70%_60%_at_50%_35%,black,transparent)]" />

      <div className="container-px relative grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <p className="eyebrow mb-5 anim-fade-up">A tool from Piramal Finance</p>
          <h1
            className="anim-fade-up text-4xl sm:text-5xl lg:text-[3.6rem] font-extrabold leading-[1.08] tracking-tight"
            style={{ animationDelay: "0.08s" }}
          >
            Your next deck will be read by{" "}
            <span className="bg-gradient-to-r from-flame-400 via-flame-500 to-flame-300 bg-clip-text text-transparent">
              AI
            </span>
            .<br />
            Make sure it can be.
          </h1>
          <p
            className="anim-fade-up mt-6 max-w-xl text-lg text-skysoft-200/90 leading-relaxed"
            style={{ animationDelay: "0.18s" }}
          >
            Upload any presentation PDF. Get a machine-readable edition —
            every chart as data, every number as printed.
          </p>
          <div
            className="anim-fade-up mt-9 flex flex-wrap items-center gap-4"
            style={{ animationDelay: "0.28s" }}
          >
            <Link href="/converter" className="btn-primary">
              Convert a deck
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                <path d="M3 8h10m0 0L9 4m4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link href="/#demo" className="btn-ghost">
              See the difference
            </Link>
          </div>
        </div>

        <div className="anim-fade-scale relative" style={{ animationDelay: "0.22s" }}>
          <div className="card overflow-hidden p-2 shadow-2xl shadow-navy-950/60">
            <Image
              src="/img/hero.jpg"
              alt="Presentation pages dissolving into structured data streams"
              width={1376}
              height={768}
              priority
              className="rounded-[0.9rem] object-cover"
            />
          </div>
          <div className="glass chip-enter absolute -right-4 bottom-10 rounded-xl px-4 py-3 text-xs font-medium shadow-xl">
            <span className="text-emerald-300">✓ numbers as printed</span>{" "}
            <span className="text-skysoft-200">· uncertain values flagged</span>
          </div>
        </div>
      </div>
    </section>
  );
}
