import { type KeyboardEvent, type PointerEvent, useMemo, useState } from "react";
import type { UsageDay } from "@/hooks/use-usage";
import { calendarOf, type Cell, cellName, firstWeekday, monthTotals } from "@/lib/activity";
import { count } from "@/lib/format";

/**
 * A day is drawn as the logo's cursor, a round stroke leaning 20° to the
 * right. These are its slot, half its height and lean, and its width.
 */
const slot = { x: 14, y: 17.5 };
const stroke = { dx: 1.75, dy: 4.75, width: 5.5 };
/** Left of the days for the weekdays' names, and over them for the months'. */
const edge = { left: 32, top: 20 };

const heat = [
  "stroke-heat-0",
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
  /** Without the weekdays' names on the left, where there's little room. */
  compact?: boolean;
};

/**
 * Words per day as a calendar, a column per week. Pointing at a day, or going
 * to it with the arrow keys, says its words over it. Screen readers get the
 * totals of each month.
 */
export function ActivityCalendar({ days, weeks, compact = false }: ActivityCalendarProps) {
  const calendar = useMemo(() => calendarOf(days, weeks, firstWeekday()), [days, weeks]);
  const [active, setActive] = useState<Cell>();
  const left = compact ? 0 : edge.left;
  const width = left + weeks * slot.x;
  const height = edge.top + 7 * slot.y;
  const x = (week: number) => left + (week + 0.5) * slot.x;
  const y = (row: number) => edge.top + (row + 0.5) * slot.y;
  const at = (week: number, row: number) =>
    calendar.cells.find((c) => c.week === week && c.row === row);

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * width;
    const py = ((e.clientY - box.top) / box.height) * height;
    setActive(at(Math.floor((px - left) / slot.x), Math.floor((py - edge.top) / slot.y)));
  };
  const move = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const from =
      active === undefined ? calendar.cells.length - 1 - step : calendar.cells.indexOf(active);
    const next = calendar.cells[from + step];
    if (next !== undefined) setActive(next);
  };

  return (
    <div className="relative">
      <div
        role="group"
        aria-label="The year day by day. Arrow keys go from one day to another."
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
          <g className="fill-pencil text-[10.5px]">
            {calendar.months.map(({ week, label }) => (
              <text key={`${String(week)}-${label}`} x={x(week) - slot.x / 2 + 1} y={10}>
                {label}
              </text>
            ))}
            {!compact &&
              calendar.weekdays.map((name, row) =>
                row % 2 === 0 ? (
                  <text key={name} x={0} y={y(row) + 3.5}>
                    {name}
                  </text>
                ) : null,
              )}
          </g>
          <g strokeLinecap="round" strokeWidth={stroke.width}>
            {calendar.cells.map((cell) => (
              <line
                key={cell.date}
                x1={x(cell.week) + stroke.dx}
                y1={y(cell.row) - stroke.dy}
                x2={x(cell.week) - stroke.dx}
                y2={y(cell.row) + stroke.dy}
                className={`transition-[stroke-width] duration-100 ${heat[cell.level]}`}
                strokeWidth={cell === active ? stroke.width + 2.5 : stroke.width}
              />
            ))}
          </g>
        </svg>
      </div>
      {active !== undefined && (
        <Tip cell={active} x={x(active.week) / width} y={(y(active.row) - slot.y / 2) / height} />
      )}
      <p role="status" className="sr-only">
        {active !== undefined && `${cellName(active.date)}: ${count(active.words, "word")}`}
      </p>
      <ul className="sr-only">
        {monthTotals(days).map(({ name, words }) => (
          <li key={name}>
            {name}: {count(words, "word")}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The day's words, then its date, over the day but inside the calendar. x and y are shares. */
function Tip({ cell, x, y }: { cell: Cell; x: number; y: number }) {
  // Near an edge, it lines up with that side of the day instead of its middle.
  const shift = x < 0.15 ? "-12%" : x > 0.85 ? "-88%" : "-50%";
  return (
    <p
      aria-hidden="true"
      className="pointer-events-none absolute z-10 rounded-[9px] bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-paper shadow-float"
      style={{
        left: `${String(x * 100)}%`,
        top: `${String(y * 100)}%`,
        transform: `translate(${shift}, calc(-100% - 6px))`,
      }}
    >
      <span className="block text-sm font-semibold tabular-nums">
        {cell.words === 0 ? "No words" : count(cell.words, "word")}
      </span>
      <span className="block opacity-75">{cellName(cell.date)}</span>
    </p>
  );
}

/** What the calendar's colors mean: less on the left, more on the right. */
export function ActivityLegend() {
  return (
    <p className="flex items-center gap-1.5 text-xs text-pencil">
      Less
      <svg viewBox="0 0 62 16" aria-hidden="true" className="h-4 w-auto">
        <g strokeLinecap="round" strokeWidth={stroke.width}>
          {heat.map((color, i) => (
            <line
              key={color}
              x1={7 + i * 12 + stroke.dx}
              y1={8 - stroke.dy}
              x2={7 + i * 12 - stroke.dx}
              y2={8 + stroke.dy}
              className={color}
            />
          ))}
        </g>
      </svg>
      More
    </p>
  );
}
