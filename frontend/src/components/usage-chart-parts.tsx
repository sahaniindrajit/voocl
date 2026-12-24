import type { Tick } from "@/lib/usage-chart";

// The parts of the usage chart around its bars: the scale, its lines, "Now" and the days.

/** The numbers left of the plot, one per line of the scale. */
export function Axis({ ticks }: { ticks: number[] }) {
  const top = ticks.at(-1) ?? 0;
  const label = "absolute right-3 -translate-y-1/2 text-sm text-pencil tabular-nums";
  return (
    <div aria-hidden="true" className="relative h-43">
      {ticks.map((tick) => (
        <span
          key={tick}
          className={label}
          style={{ top: `${String(top > 0 ? 100 - (tick / top) * 100 : 100)}%` }}
        >
          {tick.toLocaleString()}
        </span>
      ))}
    </div>
  );
}

export function Lines({ ticks }: { ticks: number[] }) {
  const top = ticks.at(-1) ?? 0;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {ticks.map((tick) =>
        tick === 0 ? (
          <span key={tick} className="absolute inset-x-0 bottom-0 h-px bg-line" />
        ) : (
          <span
            key={tick}
            className="absolute inset-x-0 h-px bg-[color-mix(in_oklab,var(--rule)_65%,var(--paper))]"
            style={{ top: `${String(100 - (tick / top) * 100)}%` }}
          />
        ),
      )}
    </div>
  );
}

/**
 * This hour: a dashed line in pencil from the top of the plot to its base,
 * behind the bars, with "Now" over its top, centered in the band, 12 px
 * medium ink; hidden, the label alone gives way to a bar's words.
 */
export function NowLine({ at, hidden }: { at: number; hidden: boolean }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,var(--pencil)_0_3px,transparent_3px_6px)] opacity-60"
        style={{ left: `${String(at * 100)}%` }}
      />
      <span
        data-now=""
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-full mb-1.5 text-xs leading-4 font-medium whitespace-nowrap text-ink ${hidden ? "invisible" : ""}`}
        style={place(at)}
      >
        Now
      </span>
    </>
  );
}

/**
 * Where a label goes: centered under its place, but never past the plot's
 * edges, where it lines up with the edge instead.
 */
function place(at: number) {
  if (at < 0.04) return { left: 0 };
  if (at > 0.96) return { right: 0 };
  return { left: `${String(at * 100)}%`, transform: "translateX(-50%)" };
}

/** The days or hours under the plot; those on its edges line up with them. */
export function TickLabels({ ticks }: { ticks: Tick[] }) {
  return (
    <div aria-hidden="true" className="relative mt-2 h-5 text-sm text-pencil">
      {ticks.map((tick) => (
        <span
          key={`${tick.label}-${String(tick.at)}`}
          className={`absolute whitespace-nowrap ${tick.strong ? "text-xs leading-5 font-medium text-ink" : ""}`}
          style={place(tick.at)}
        >
          {tick.label}
        </span>
      ))}
    </div>
  );
}
