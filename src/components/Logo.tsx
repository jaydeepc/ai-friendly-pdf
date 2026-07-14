/* Official Piramal Finance logo (public/img/piramal-logo.svg) + product tag. */
export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3 select-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/img/piramal-logo.svg"
        alt="Piramal Finance"
        className={compact ? "h-8 w-auto" : "h-9 w-auto"}
      />
      {!compact && (
        <span className="hidden sm:inline-flex items-center gap-3">
          <span className="h-6 w-px bg-skysoft-300/25" />
          <span className="text-[11px] font-semibold tracking-[0.3em] text-skysoft-300/80 uppercase">
            AgentReady
          </span>
        </span>
      )}
    </span>
  );
}
