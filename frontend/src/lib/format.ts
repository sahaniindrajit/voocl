const dayMs = 24 * 60 * 60 * 1000;

/** "Today", "Yesterday", "Monday", or a date. */
export function dayLabel(at: number, now = Date.now()): string {
  const date = new Date(at);
  const days = Math.round((startOfDay(now) - startOfDay(at)) / dayMs);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return date.toLocaleDateString(undefined, { weekday: "long" });
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: sameYear ? undefined : "numeric",
  });
}

function startOfDay(at: number): number {
  return new Date(at).setHours(0, 0, 0, 0);
}

/** The time of day, such as "14:02" or "2:02 PM". */
export function timeLabel(at: number): string {
  return new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** "1 word", "1,204 words". */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`;
}

/** A duration for reading, such as "45 seconds", "12 minutes" or "3.5 hours". */
export function duration(seconds: number): string {
  if (seconds < 59.5) return count(Math.round(seconds), "second");
  if (seconds < 59.5 * 60) return count(Math.round(seconds / 60), "minute");
  return count(Math.round(seconds / 360) / 10, "hour");
}

/** A short duration for figures, such as "45 s", "12 min", "1 h 30 min" or "12 h". */
export function shortDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return `${Math.round(seconds).toString()} s`;
  if (minutes < 60) return `${minutes.toString()} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours >= 10 || rest === 0) return `${Math.round(minutes / 60).toLocaleString()} h`;
  return `${hours.toString()} h ${rest.toString()} min`;
}

/** A duration for tables, such as "0:45" or "1:02:09". */
export function clock(seconds: number): string {
  const total = Math.round(seconds);
  const pad = (n: number) => n.toString().padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  return hours > 0
    ? `${hours.toString()}:${pad(minutes)}:${pad(total % 60)}`
    : `${minutes.toString()}:${pad(total % 60)}`;
}

/** Dollars. Single dictations cost far less than a cent, so small amounts get more digits. */
export function cost(usd: number): string {
  if (usd === 0) return "$0";
  if (usd < 0.0001) return "under $0.0001";
  return `$${usd.toFixed(usd < 0.01 ? 4 : 2)}`;
}

/** A short date such as "Dec 20" from "2026-12-20". */
export function dateLabel(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

/** Megabytes, as a whole number. */
export function megabytes(bytes: number): string {
  return Math.round(bytes / 1_000_000).toLocaleString();
}

/**
 * The lines of a text for a preview on one line: without blank ones or list
 * marks, and a line that ends in a colon joined to the next by a space.
 */
export function previewLines(text: string): string[] {
  const lines = text
    .split("\n")
    .map((line) => line.trim().replace(/^([-*•]|\d+[.)])\s+/, ""))
    .filter((line) => line !== "");
  return lines.reduce<string[]>((out, line) => {
    const last = out.at(-1);
    if (last?.endsWith(":") === true) out[out.length - 1] = `${last} ${line}`;
    else out.push(line);
    return out;
  }, []);
}

/** A text on one line: its preview lines joined by " / ". */
export function oneLine(text: string): string {
  return previewLines(text).join(" / ");
}

/**
 * When the last dictation was, for under the greeting: "just now",
 * "12 min ago", "today at 2:02 PM", "yesterday at 6:21 PM", "on Monday" or a date.
 */
export function lastDictation(at: number, now = Date.now()): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "Last dictation just now";
  if (minutes < 60) return `Last dictation ${minutes.toString()} min ago`;
  const day = dayLabel(at, now);
  if (day === "Today" || day === "Yesterday")
    return `Last dictation ${day.toLowerCase()} at ${timeLabel(at)}`;
  return `Last dictation on ${day}`;
}
