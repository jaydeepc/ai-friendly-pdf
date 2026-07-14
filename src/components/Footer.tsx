import Link from "next/link";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="border-t border-skysoft-300/10 bg-navy-950/80 py-12">
      <div className="container-px flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
        <div className="max-w-md">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-skysoft-300/70">
            Decks your AI readers can cite. Output is a draft — review flagged
            items before publishing.
          </p>
        </div>
        <nav className="flex gap-8 text-sm text-skysoft-200/80">
          <Link href="/#demo" className="hover:text-white transition-colors">
            Demo
          </Link>
          <Link href="/#how" className="hover:text-white transition-colors">
            How it works
          </Link>
          <Link href="/converter" className="hover:text-white transition-colors">
            Converter
          </Link>
        </nav>
      </div>
      <div className="container-px mt-10 border-t border-skysoft-300/10 pt-6 text-xs text-skysoft-300/50">
        © 2026 Piramal Finance. Decks are processed in your browser and never
        stored.
      </div>
    </footer>
  );
}
