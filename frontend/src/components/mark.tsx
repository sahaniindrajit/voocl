/**
 * The Voocl mark: sound level bars that rise into a text cursor, because what
 * you say becomes text where the cursor is. The same shape as the app icon,
 * which scripts/icons draws.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <g className="fill-current">
        <rect x="1" y="8.5" width="3" height="7" rx="1.5" />
        <rect x="6" y="6" width="3" height="12" rx="1.5" />
        <rect x="11" y="4" width="3" height="16" rx="1.5" />
        <rect x="17.5" y="1.5" width="3" height="21" rx="1.5" />
        <rect x="15.5" y="1.5" width="7" height="3" rx="1.5" />
        <rect x="15.5" y="19.5" width="7" height="3" rx="1.5" />
      </g>
    </svg>
  );
}

/** The app icon: the mark on a blue tile, lit from above. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[23%] bg-linear-to-b from-[#5B7CFF] to-[#3149D8] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_1px_2px_rgb(20_30_90/0.25)] ${className ?? ""}`}
    >
      <Mark className="size-[58%]" />
    </span>
  );
}
