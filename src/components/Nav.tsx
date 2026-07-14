"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Logo from "./Logo";

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled ? "glass shadow-lg shadow-navy-950/40" : "bg-transparent"
      }`}
    >
      <div className="container-px flex h-16 items-center justify-between">
        <Link href="/" aria-label="AgentReady home">
          <Logo />
        </Link>
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-skysoft-200/90">
          <Link href="/#demo" className="hover:text-white transition-colors">
            Demo
          </Link>
          <Link href="/#why" className="hover:text-white transition-colors">
            Who it&apos;s for
          </Link>
          <Link href="/#how" className="hover:text-white transition-colors">
            How it works
          </Link>
        </nav>
        <Link href="/converter" className="btn-primary !py-2.5 !px-5 text-sm">
          Convert a deck
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3 8h10m0 0L9 4m4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>
    </header>
  );
}
