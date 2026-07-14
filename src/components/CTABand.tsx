import Link from "next/link";
import Reveal from "./Reveal";

export default function CTABand() {
  return (
    <section className="py-24">
      <div className="container-px">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-flame-600 via-flame-500 to-flame-400 px-8 py-16 text-center shadow-2xl shadow-flame-600/25 sm:px-16">
            <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
            <div className="absolute -bottom-20 -right-10 h-72 w-72 rounded-full bg-navy-950/20 blur-2xl" />
            <h2 className="relative mx-auto max-w-2xl text-3xl sm:text-4xl font-extrabold leading-tight text-white">
              Make your next deck agent-ready.
            </h2>
            <div className="relative mt-8">
              <Link
                href="/converter"
                className="inline-flex items-center gap-2 rounded-full bg-navy-950 px-8 py-4 font-semibold text-white shadow-xl transition-transform hover:-translate-y-0.5"
              >
                Open the converter
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M3 8h10m0 0L9 4m4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
