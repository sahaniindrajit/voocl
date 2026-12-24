import { type KeyboardEvent, type PointerEvent, useMemo, useState } from "react";
import { chartTip, TipText } from "@/components/chart-tip";
import type { UsageDay } from "@/hooks/use-usage";
import {
  type Calendar,
  calendarOf,
  type Cell,
  cellName,
  firstWeekday,
  monthTotals,
} from "@/lib/activity";
import { count } from "@/lib/format";

/**
 * A day is drawn as the logo's cursor, a round stroke leaning 20° to the
 * right. These are its slot, half its height and lean, and its width.
 */
const slot = { x: 14, y: 17 };
const stroke = { dx: 1.75, dy: 4.75, width: 5.5 };

/** A day without words: a dot, as an hour without any on Home, so the days with some stand out by shape too. */
function Dot({ x, y, className = "" }: { x: number; y: number; className?: string }) {
  return <circle cx={x} cy={y} r={1.6} className={`fill-control stroke-none ${className}`} />;
}

/** The two ends of a day's stroke, around its middle. */
const ends = (x: number, y: number) => ({
  x1: x + stroke.dx,
  y1: y - stroke.dy,
  x2: x - stroke.dx,
  y2: y + stroke.dy,
});

/** A day's color by how its words compare with the other days'. */
const heat = [
  "", // a dot
  "stroke-heat-1",
  "stroke-heat-2",
  "stroke-heat-3",
  "stroke-heat-4",
] as const;

type ActivityCalendarProps = {
  /** Oldest first, ending today. */
  days: UsageDay[];
  /** How many weeks to show. */
  weeks: number;
  /** Only the days, without the names of months and weekdays, where there's little room. */
  compact?: boolean;
  /** Told the day pointed at, to say it somewhere else than over the days. */
  onPoint?: (cell: Cell | undefined) => void;
};

/**
 * Words per day as a calendar, a column per week. Pointing at a day, or going
 * to it with the arrow keys, Home and End, rings it and says its words over it. Screen readers get the
 * totals of each month, or of the days shown when there are few.
 */
export function ActivityCalendar({ days, weeks, compact = false, onPoint }: ActivityCalendarProps) {
  const calendar = useMemo(() => calendarOf(days, weeks, firstWeekday()), [days, weeks]);
  const [active, setCell] = useState<Cell>();
  const setActive = (cell: Cell | undefined) => {
    setCell(cell);
    onPoint?.(cell);
  };
  const width = weeks * slot.x;
  const height = 7 * slot.y;
  const x = (week: number) => (week + 0.5) * slot.x;
  const y = (row: number) => (row + 0.5) * slot.y;

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const week = Math.floor(((e.clientX - box.left) / box.width) * weeks);
    const row = Math.floor(((e.clientY - box.top) / box.height) * 7);
    setActive(calendar.cells.find((c) => c.week === week && c.row === row));
  };
  const move = (e: KeyboardEvent) => {
    const last = calendar.cells.length - 1;
    const from = active === undefined ? undefined : calendar.cells.indexOf(active);
    const to = {
      ArrowLeft: from === undefined ? last : from - 7,
      ArrowRight: from === undefined ? last : from + 7,
      ArrowUp: from === undefined ? last : from - 1,
      ArrowDown: from === undefined ? last : from + 1,
      Home: 0,
      End: last,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = calendar.cells[to];
    if (next !== undefined) setActive(next);
  };

  return (
    <div className={compact ? "" : "grid grid-cols-[2.25rem_minmax(0,1fr)] text-xs text-pencil"}>
      {!compact && <Months months={calendar.months} weeks={weeks} />}
      {!compact && <Weekdays names={calendar.weekdays} />}
      <div className="relative">
        <div
          role="application"
          aria-label="Words day by day. Arrow keys go from one day to another."
          tabIndex={0}
          className="rounded-sm"
          onKeyDown={move}
          onBlur={() => {
            setActive(undefined);
          }}
        >
          <svg
            viewBox={`0 0 ${String(width)} ${String(height)}`}
            aria-hidden="true"
            className="block w-full overflow-visible"
            onPointerMove={point}
            onPointerLeave={() => {
              setActive(undefined);
            }}
          >
            <g strokeLinecap="round" strokeWidth={stroke.width}>
              {calendar.cells.map((cell) =>
                cell.level === 0 ? (
                  <Dot
                    key={cell.date}
                    x={x(cell.week)}
                    y={y(cell.row)}
                    className={cell.before ? "opacity-45" : ""}
                  />
                ) : (
                  <line
                    key={cell.date}
                    {...ends(x(cell.week), y(cell.row))}
                    className={heat[cell.level]}
                  />
                ),
              )}
              {active !== undefined && (
                // The day pointed at, ringed in the text's color.
                <>
                  <line
                    {...ends(x(active.week), y(active.row))}
                    strokeWidth={stroke.width + 5.5}
                    className="stroke-ink"
                  />
                  <line
                    {...ends(x(active.week), y(active.row))}
                    strokeWidth={stroke.width + 2.5}
                    className="stroke-paper"
                  />
                  {active.level === 0 ? (
                    <Dot x={x(active.week)} y={y(active.row)} />
                  ) : (
                    <line {...ends(x(active.week), y(active.row))} className={heat[active.level]} />
                  )}
                </>
              )}
            </g>
          </svg>
        </div>
        {active !== undefined && onPoint === undefined && (
          <Tip cell={active} x={x(active.week) / width} y={(y(active.row) - slot.y / 2) / height} />
        )}
        <p role="status" className="sr-only">
          {active !== undefined && `${cellName(active.date)}: ${count(active.words, "word")}`}
        </p>
        {compact ? (
          <p className="sr-only">{totalOf(calendar.cells)}</p>
        ) : (
          <ul className="sr-only">
            {monthTotals(days).map(({ name, words }) => (
              <li key={name}>
                {name}: {count(words, "word")}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** The words of the days shown, and on how many of them there were any. */
function totalOf(cells: Cell[]): string {
  const words = cells.reduce((sum, c) => sum + c.words, 0);
  return `${count(words, "word")} on ${count(cells.filter((c) => c.words > 0).length, "day")}`;
}

/** The months' names, each over its first week. */
function Months({ months, weeks }: Pick<Calendar, "months" | "weeks">) {
  return (
    <div aria-hidden="true" className="relative col-start-2 h-5.5">
      {months.map(({ week, label }) => (
        <span
          key={`${String(week)}-${label}`}
          className="absolute whitespace-nowrap"
          style={{ left: `${String((week / weeks) * 100)}%` }}
        >
          {label}
        </span>
      ))}
    </div>
  );
}

/** Every other weekday's name, next to its row. */
function Weekdays({ names }: { names: string[] }) {
  return (
    <div aria-hidden="true" className="relative">
      {names.map((name, row) =>
        row % 2 === 0 ? (
          <span
            key={name}
            className="absolute left-0 -translate-y-1/2"
            style={{ top: `${String(((row + 0.5) / 7) * 100)}%` }}
          >
            {name}
          </span>
        ) : null,
      )}
    </div>
  );
}

/** The day's words and its date, over the day but inside the calendar. x and y are shares. */
function Tip({ cell, x, y }: { cell: Cell; x: number; y: number }) {
  return (
    <p
      aria-hidden="true"
      className={chartTip}
      style={{
        left: `${String(x * 100)}%`,
        top: `${String(y * 100)}%`,
        // Near an edge, it lines up with that side of the day instead of its middle.
        transform: `translate(-${String(x * 100)}%, calc(-100% - 5px))`,
      }}
    >
      <TipText
        words={cell.words === 0 ? "No words" : count(cell.words, "word")}
        name={cellName(cell.date)}
      />
    </p>
  );
}

/** What the calendar's colors mean: less on the left, more on the right. */
export function ActivityLegend() {
  return (
    <p className="flex h-6 items-center gap-1 text-xs text-pencil">
      Less
      <svg viewBox="0 0 62 16" aria-hidden="true" className="h-4 w-auto">
        <g strokeLinecap="round" strokeWidth={stroke.width}>
          <Dot x={7} y={8} />
          {heat.slice(1).map((color, i) => (
            <line key={color} {...ends(19 + i * 12, 8)} className={color} />
          ))}
        </g>
      </svg>
      More
    </p>
  );
}
