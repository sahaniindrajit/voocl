import { type CSSProperties, type KeyboardEvent, useRef, useState } from "react";
import { groupLabel } from "@/components/page";
import { count } from "@/lib/format";
import { type Bar, type Chart, niceTicks, type Tick } from "@/lib/usage-chart";

/**
 * Words per day, or per hour of today, as bars over lines at round steps,
 * labelled on the left. Today, or this hour, is in the strongest green; the
 * rest weaker; nothing where there were no words; a dashed line marks this
 * hour. Pointing at a bar dims all the others to one tint and shows its words
 * above the plot; moving between them with the arrow keys rings the bar
 * instead. title names the period, over the plot, with what a bar counts.
 */
export function UsageChart({ chart, title }: { chart: Chart; title: string }) {
  const { bars, ticks: labels, caption, unit, now } = chart;
  const [active, setActive] = useState<number>();
  const [pointed, setPointed] = useState<number>();
  // Hours still to come can't be reached.
  const last = bars.findLastIndex((b) => !b.future);
  const [focus, setFocus] = useState(() => {
    const now = bars.findIndex((b) => b.highlight);
    return now === -1 ? last : now;
  });
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const ticks = niceTicks(Math.max(0, ...bars.map((b) => b.words)));
  const top = ticks.at(-1) ?? 0;
  const total = bars.reduce((sum, b) => sum + b.words, 0);
  const share = (words: number) => (top > 0 ? words / top : 0);
  // The axis is as wide as its longest number, so that number starts on the card's padding.
  const axis = `${String(Math.max(...ticks.map((t) => t.toLocaleString().length)))}ch`;

  const move = (e: KeyboardEvent, i: number) => {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: last }[e.key];
    if (next === undefined || next < 0 || next > last) return;
    e.preventDefault();
    setFocus(next);
    setActive(next);
    refs.current[next]?.focus();
  };

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between gap-4">
        <h2 className={groupLabel}>{title}</h2>
        <span className="text-sm text-pencil">{unit}</span>
      </figcaption>
      {/* 48 px over the plot are kept for the words of the bar pointed at. */}
      <div
        className="grid grid-cols-[calc(var(--axis)+0.75rem)_minmax(0,1fr)] pt-12 text-sm"
        style={{ "--axis": axis } as CSSProperties}
      >
        <Axis ticks={ticks} />
        <div className="relative h-36">
          <Lines ticks={ticks} />
          {now !== undefined && <NowLine at={now} />}
          <div
            role="group"
            aria-label={`${caption}: ${count(total, "word")}`}
            className="relative flex h-full items-end"
            onPointerLeave={() => {
              setActive(undefined);
              setPointed(undefined);
            }}
          >
            {bars.map((bar, i) => (
              <button
                key={bar.key}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                tabIndex={i === focus ? 0 : -1}
                disabled={bar.future}
                aria-label={`${bar.name}: ${count(bar.words, "word")}`}
                onPointerEnter={() => {
                  if (bar.future) return;
                  setActive(i);
                  setPointed(i);
                }}
                onFocus={() => {
                  setFocus(i);
                  setActive(i);
                }}
                onBlur={() => {
                  setActive(undefined);
                }}
                onKeyDown={(e) => {
                  move(e, i);
                }}
                className="group/bar flex h-full min-w-0 flex-1 items-end justify-center outline-none disabled:cursor-default"
              >
                <BarMark
                  bar={bar}
                  height={share(bar.words)}
                  dim={pointed !== undefined && pointed !== i}
                />
              </button>
            ))}
          </div>
          {active !== undefined && bars[active] !== undefined && (
            <Tip bar={bars[active]} at={active} of={bars.length} />
          )}
        </div>
        <span />
        <TickLabels ticks={labels} />
      </div>
    </figure>
  );
}

type BarMarkProps = { bar: Bar; height: number; dim: boolean };

/** The ring of a bar reached with the keyboard, in the text's color in both themes. */
const ring =
  "group-focus-visible/bar:ring-2 group-focus-visible/bar:ring-ink group-focus-visible/bar:ring-offset-1 group-focus-visible/bar:ring-offset-paper";

/**
 * A bar, half as wide as its slot, with 3 px corners on top and square on the
 * baseline. While another bar is pointed at, it takes the one dimmed tint, as
 * every other bar does, today's too; reached with the keyboard, it gets a ring.
 */
function BarMark({ bar, height, dim }: BarMarkProps) {
  if (bar.future) return null;
  if (bar.words === 0) {
    // Nothing that day or hour: no mark, only the ring on the baseline while it's focused.
    return <span className={`block h-1 w-1/2 rounded-[2px] ${ring}`} />;
  }
  return (
    <span
      className={`block w-1/2 rounded-t-[3px] transition-colors duration-150 ${dim ? "bg-bar-dim" : bar.highlight ? "bg-brand-solid" : "bg-bar"} ${ring}`}
      style={{ height: `max(2px, ${String(height * 100)}%)` }}
    />
  );
}

/** The numbers left of the plot, one per line of the scale. */
function Axis({ ticks }: { ticks: number[] }) {
  const top = ticks.at(-1) ?? 0;
  const label = "absolute right-3 -translate-y-1/2 text-sm text-pencil tabular-nums";
  return (
    <div aria-hidden="true" className="relative h-36">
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

function Lines({ ticks }: { ticks: number[] }) {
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
 * behind the bars, over "Now".
 */
function NowLine({ at }: { at: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,var(--pencil)_0_3px,transparent_3px_6px)] opacity-60"
      style={{ left: `${String(at * 100)}%` }}
    />
  );
}

/**
 * The day and its words, 6 px above the top line of the plot, so it never
 * covers a taller bar next to it, and inside the chart's edges.
 */
function Tip({ bar, at, of }: { bar: Bar; at: number; of: number }) {
  const x = (at + 0.5) / of;
  const align =
    x < 0.15
      ? "translate-x-[-12px]"
      : x > 0.85
        ? "-translate-x-[calc(100%-12px)]"
        : "-translate-x-1/2";
  return (
    <p
      aria-hidden="true"
      className={`pointer-events-none absolute z-10 rounded-sm bg-ink px-2 py-1 text-xs whitespace-nowrap text-paper shadow-md ${align}`}
      style={{ left: `${String(x * 100)}%`, bottom: "calc(100% + 6px)" }}
    >
      <span className="block opacity-80">{bar.name}</span>
      <span className="block font-semibold tabular-nums">{count(bar.words, "word")}</span>
    </p>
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
function TickLabels({ ticks }: { ticks: Tick[] }) {
  return (
    <div aria-hidden="true" className="relative mt-2 h-5 text-sm text-pencil">
      {ticks.map((tick) => (
        <span
          key={`${tick.label}-${String(tick.at)}`}
          className={`absolute whitespace-nowrap ${tick.strong ? "font-semibold text-ink" : ""}`}
          style={place(tick.at)}
        >
          {tick.label}
        </span>
      ))}
    </div>
  );
}
