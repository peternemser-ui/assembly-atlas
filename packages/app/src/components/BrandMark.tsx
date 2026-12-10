/**
 * The Assembly Atlas lockup: an "A" drawn as an exploded flat-pack joint —
 * two panel strokes and a crossbar pulled apart along the assembly axis, with
 * the cobalt dowel that joins them floating above. Product name is a proper
 * noun and is not translated.
 */
export function BrandMark() {
  return (
    <span className="flex items-center gap-2.5" aria-label="Assembly Atlas">
      <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M5 24 12.5 7.5" />
          <path d="M15.5 7.5 23 24" />
          <path d="M10 18.5h8" />
        </g>
        <circle cx="14" cy="4" r="2" fill="var(--accent)" />
      </svg>
      <span className="text-[15px] font-semibold leading-none tracking-tight">
        Assembly&nbsp;Atlas
      </span>
    </span>
  );
}
