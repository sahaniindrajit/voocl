/**
 * The Voocl mark: sound level bars that rise into a text cursor, because what
 * you say becomes text where the cursor is. The same shape as the app icon,
 * which scripts/icons draws.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <g className="fill-current">
        <rect x="0.8" y="8.3" width="3.4" height="7.4" rx="1.7" />
        <rect x="5.8" y="5.8" width="3.4" height="12.4" rx="1.7" />
        <rect x="10.8" y="3.8" width="3.4" height="16.4" rx="1.7" />
        <rect x="17.3" y="1.3" width="3.4" height="21.4" rx="1.7" />
        <rect x="15.3" y="1.3" width="7.4" height="3.4" rx="1.7" />
        <rect x="15.3" y="19.3" width="7.4" height="3.4" rx="1.7" />
      </g>
    </svg>
  );
}

/** The app icon: the mark on a blue tile, lit softly from above. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-[23%] bg-linear-to-b from-[#406CED] to-[#335CDB] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12),inset_0_1px_0_rgb(255_255_255/0.22),0_1px_2px_rgb(20_30_90/0.22)] ${className ?? ""}`}
    >
      <Mark className="size-[58%]" />
    </span>
  );
}

/** The logo and the name, as they appear in the sidebar and the welcome. */
export function Wordmark({ size = "sm" }: { size?: "sm" | "lg" }) {
  return (
    <span className={`inline-flex items-center ${size === "lg" ? "gap-3" : "gap-2.5"}`}>
      <Logo className={size === "lg" ? "size-9" : "size-6"} />
      <Name className={size === "lg" ? "text-lg" : "text-heading"} />
    </span>
  );
}

/** The name, set the same everywhere next to the logo. */
export function Name({ className = "" }: { className?: string }) {
  return <span className={`font-semibold tracking-[-0.015em] ${className}`}>Voocl</span>;
}
