/**
 * The Voocl mark: three sound level bars that end in a text cursor, because
 * what you say becomes text where the cursor is. The same shape as the app
 * icon, which scripts/icons draws.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <g className="fill-current">
        <rect x="1" y="8.5" width="3.5" height="7" rx="1.75" />
        <rect x="6.25" y="4" width="3.5" height="16" rx="1.75" />
        <rect x="11.5" y="7" width="3.5" height="10" rx="1.75" />
        <rect x="18.25" y="1.5" width="3" height="21" rx="1.5" />
        <rect x="15.75" y="1.5" width="8" height="3" rx="1.5" />
        <rect x="15.75" y="19.5" width="8" height="3" rx="1.5" />
      </g>
    </svg>
  );
}

/** The app icon: the mark on a tile. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[28%] bg-leaf text-on-leaf ${className ?? ""}`}
    >
      <Mark className="size-[62%]" />
    </span>
  );
}
