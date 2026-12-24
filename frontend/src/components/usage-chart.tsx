import { type CSSProperties, type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { chartTip, TipText } from "@/components/chart-tip";
import { groupLabel } from "@/components/page";
import { Axis, Lines, NowLine, TickLabels } from "@/components/usage-chart-parts";
import { count } from "@/lib/format";
import { type Bar, type Chart, chartTicks, tipPlace } from "@/lib/usage-chart";

/**
 * Words per day, or per hour of today, as bars over lines at round steps,
 * labelled on the left. Today, or this hour, is white; the
 * rest in the voice's color; nothing where there were no words; a dashed line marks this
 * hour, with "Now" at its top. Pointing at a bar fades all the others and shows its words in a band over the plot, never over another bar
 * or the title, with a guide down to it; "Now" hides while they come within
 * 8 px of it; moving between them with the
 * arrow keys rings the bar instead. Over the band, what a bar counts; the
 * period is on the tabs above.
 */
export function UsageChart({ chart }: { chart: Chart }) {
  const { bars, ticks: labels, caption, unit, average, now } = chart;
  const [active, setActive] = useState<number>();
  const [pointed, setPointed] = useState<number>();
  // Whether the words of the bar pointed at come close to "Now", which then hides.
  const [nearNow, setNearNow] = useState(false);
  // Hours still to come can't be reached.
  const last = bars.findLastIndex((b) => !b.future);
  const [focus, setFocus] = useState(() => {
    const now = bars.findIndex((b) => b.highlight);
    return now === -1 ? last : now;
  });
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const ticks = chartTicks(Math.max(0, ...bars.map((b) => b.words)));
  // A week or a year of months has room for its numbers over the bars, so it needs no scale.
  const labelled = bars.length <= 12;
  const top = labelled ? Math.max(0, ...bars.map((b) => b.words)) : (ticks.at(-1) ?? 0);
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
        <span className={groupLabel}>{unit}</span>
        {average !== undefined && <span className="text-sm text-pencil">{average}</span>}
      </figcaption>
      {/*
       * A 32 px band between what a bar counts and the plot, of its own: the
       * words of the bar pointed at and "Now" lie in it, never over the title
       * or a bar.
       */}
      <div
        className={`grid text-sm ${labelled ? "pt-1" : "grid-cols-[calc(var(--axis)+0.75rem)_minmax(0,1fr)] pt-8"}`}
        style={{ "--axis": axis } as CSSProperties}
      >
        {!labelled && <Axis ticks={ticks} />}
        <div className={`relative ${labelled ? "h-32 tall:h-40" : "h-30 tall:h-36"}`}>
          <Lines ticks={labelled ? [0] : ticks} />
          {now !== undefined && <NowLine at={now} hidden={active !== undefined && nearNow} />}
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
                className="group/bar flex h-full min-w-0 flex-1 flex-col items-center justify-end outline-none disabled:cursor-default"
              >
                {labelled && bar.words > 0 && (
                  <span
                    aria-hidden="true"
                    className={`mb-1 text-sm leading-5 ${bar.highlight ? "font-semibold text-ink" : "text-pencil"}`}
                  >
                    {/* Twelve months in a narrow window have no room for every digit. */}
                    {bars.length > 7 && bar.words >= 10_000 ? (
                      <>
                        <span className="@max-2xl:hidden">{bar.words.toLocaleString()}</span>
                        <span className="@2xl:hidden">{`${(bar.words / 1000).toFixed(1)}k`}</span>
                      </>
                    ) : (
                      bar.words.toLocaleString()
                    )}
                  </span>
                )}
                <BarMark
                  bar={bar}
                  height={share(bar.words)}
                  dim={pointed !== undefined && pointed !== i}
                  wide={!labelled}
                  labelled={labelled}
                />
              </button>
            ))}
          </div>
          {!labelled && active !== undefined && bars[active] !== undefined && (
            <Tip
              bar={bars[active]}
              at={active}
              of={bars.length}
              height={share(bars[active].words)}
              onNearNow={setNearNow}
            />
          )}
        </div>
        {!labelled && <span />}
        <TickLabels ticks={labels} />
      </div>
    </figure>
  );
}

type BarMarkProps = { bar: Bar; height: number; dim: boolean; wide: boolean; labelled: boolean };

/** Bars while another is pointed at: solid, so the lines behind them don't show through. */
const faded = {
  now: "bg-[color-mix(in_srgb,var(--bar-now)_45%,var(--stage))]",
  rest: "bg-[color-mix(in_srgb,var(--bar)_45%,var(--stage))]",
};

/** The ring of a bar reached with the keyboard, in the text's color in both themes. */
const ring =
  "group-focus-visible/bar:ring-2 group-focus-visible/bar:ring-ink group-focus-visible/bar:ring-offset-1 group-focus-visible/bar:ring-offset-stage";

/**
 * A bar, three fifths as wide as its slot, 44 px at most, or 70% of it for hours and the days of a month. While another bar is pointed at, it fades;
 * reached with the keyboard, it gets a ring.
 */
function BarMark({ bar, height, dim, wide, labelled }: BarMarkProps) {
  if (bar.future) return null;
  const width = wide ? "w-[70%]" : "w-3/5 max-w-11";
  if (bar.words === 0) {
    // Nothing that day: a dot, as in the calendar. For an hour only the ring while it's focused.
    return labelled ? (
      <span className={`mb-2 block size-1.5 rounded-full bg-control ${ring}`} />
    ) : (
      <span className={`block h-1 ${width} rounded-xs ${ring}`} />
    );
  }
  return (
    <span
      className={`block shrink-0 ${width} ${wide ? "rounded-t-xs" : "rounded-t-md"} transition-colors duration-150 ${dim ? faded[bar.highlight ? "now" : "rest"] : bar.highlight ? "bg-bar-now" : "bg-bar"} ${ring}`}
      data-mark={bar.highlight ? "on" : ""}
      // Under a number, 24 px of the plot are the number's.
      style={{
        height: labelled
          ? `max(2px, calc((100% - 1.5rem) * ${String(height)}))`
          : `max(2px, ${String(height * 100)}%)`,
      }}
    />
  );
}

/**
 * The day and its words on one line, centered in the band over the plot, so
 * it never covers a bar: centered on the bar pointed at but never past the
 * plot's edges, with a 1 px guide from the band down to the bar. It says
 * whether it comes within 8 px of "Now".
 */
function Tip({ bar, at, of, height, onNearNow }: TipProps) {
  const x = (at + 0.5) / of;
  const [ref, left] = useTipLeft(x, `${bar.name} ${String(bar.words)}`, onNearNow);
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-0.5 w-px -translate-x-1/2 bg-pencil/50"
        style={{
          left: `${String(x * 100)}%`,
          height: `calc(${String((1 - height) * 100)}% + 2px)`,
        }}
      />
      <p
        ref={ref}
        aria-hidden="true"
        className={`${chartTip} bottom-[calc(100%+2px)]`}
        style={{ left }}
      >
        <TipText words={count(bar.words, "word")} name={bar.name} />
      </p>
    </>
  );
}

type TipProps = {
  bar: Bar;
  at: number;
  of: number;
  height: number;
  onNearNow: (near: boolean) => void;
};

/** How close the words of a bar may come to "Now" before it hides. */
const nowGap = 8;

/**
 * Where a box centered at x, from 0 to 1 across its parent, starts: kept
 * inside the parent; measured again when x or the box's text changes, and
 * then says whether it comes close to "Now".
 */
function useTipLeft(x: number, text: string, onNearNow: (near: boolean) => void) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [left, setLeft] = useState<number>();
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement ?? null;
    if (el === null || parent === null) return;
    const now = parent.querySelector<HTMLElement>("[data-now]");
    const room = parent.clientWidth;
    const width = el.offsetWidth;
    // Measured on screen, since "Now" is centered on its line by a transform.
    const origin = parent.getBoundingClientRect().left;
    const box = now?.getBoundingClientRect();
    const span =
      box === undefined ? undefined : { from: box.left - origin, to: box.right - origin };
    const placed = tipPlace({ center: x * room, width, room, now: span, gap: nowGap });
    setLeft(placed.left);
    onNearNow(placed.hidesNow);
  }, [x, text, onNearNow]);
  return [ref, left] as const;
}
