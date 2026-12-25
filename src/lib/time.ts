/** Timezone-aware date arithmetic. Pure: "now" is always passed in. */

export const AOE = "AoE";
const MINUTE = 60_000;
export const DAY = 86_400_000;

/** "Anywhere on Earth" is UTC-12. The IANA name for it has an inverted sign. */
export function toIana(tz: string): string {
  return tz === AOE ? "Etc/GMT+12" : tz;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: toIana(tz),
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(tz, f);
  }
  return f;
}

/** The wall clock at `instant` in `tz`, encoded as if it were UTC milliseconds. */
function wallAsUtc(instant: number, tz: string): number {
  const p: Record<string, number> = {};
  for (const { type, value } of partsFormatter(tz).formatToParts(instant)) {
    if (type !== "literal") p[type] = Number(value);
  }
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

/** Offset of `tz` from UTC at `instant`, in minutes. */
export function offsetMinutes(instant: number, tz: string): number {
  return Math.round((wallAsUtc(instant, tz) - Math.floor(instant / 1000) * 1000) / MINUTE);
}

/**
 * Convert a wall-clock reading ("2027-03-01T23:59") in a timezone to an instant.
 *
 * Around daylight-saving changes a reading may occur twice or not at all. Both
 * cases resolve to the EARLIER candidate: for a deadline, early is the safe error.
 */
export function wallToInstant(local: string, tz: string): number {
  const wall = Date.parse(`${local}:00Z`);
  if (Number.isNaN(wall)) return NaN;
  const candidates = [wall - DAY, wall + DAY].map((probe) => wall - offsetMinutes(probe, tz) * MINUTE);
  const exact = candidates.filter((c) => wallAsUtc(c, tz) === wall);
  return Math.min(...(exact.length ? exact : candidates));
}

export function instantToWall(instant: number, tz: string): string {
  return new Date(wallAsUtc(instant, tz)).toISOString().slice(0, 16);
}

export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function localDate(instant: number, tz = localTimeZone()): string {
  return instantToWall(instant, tz).slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** Whole calendar days from `a` to `b`. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
}

function isWeekend(date: string): boolean {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 || d === 6;
}

/**
 * The latest date you can start and still finish `effortDays` of work plus
 * `bufferDays` of slack before the deadline day.
 *
 * The deadline day itself is not counted as a working day. With `weekdaysOnly`,
 * effort skips Saturdays and Sundays; the buffer is always calendar days.
 */
export function lastSafeStart(deadlineDate: string, effortDays: number, bufferDays: number, weekdaysOnly = false): string {
  let cursor = addDays(deadlineDate, -bufferDays);
  let left = effortDays;
  while (left > 0) {
    cursor = addDays(cursor, -1);
    if (!weekdaysOnly || !isWeekend(cursor)) left -= 1;
  }
  return cursor;
}

export type Countdown = { past: boolean; days: number; hours: number; minutes: number; label: string };

export function countdown(target: number, now: number): Countdown {
  const past = target <= now;
  const total = Math.floor(Math.abs(target - now) / MINUTE);
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  const size = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  return { past, days, hours, minutes, label: past ? `${size} ago` : size };
}

/** Monday that starts the week containing `date`. */
export function weekStart(date: string): string {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}

export function isInWeek(date: string, today: string): boolean {
  const start = weekStart(today);
  return date >= start && date < addDays(start, 7);
}

export function formatDate(date: string): string {
  const t = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(t)) return "Invalid date";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(t);
}

/** "1 Mar 2027, 23:59 AoE" */
export function formatWall(local: string, tz: string): string {
  return `${formatDate(local.slice(0, 10))}, ${local.slice(11)} ${tz === AOE ? "AoE" : tz.replaceAll("_", " ")}`;
}

export function formatInstant(instant: number, tz = localTimeZone()): string {
  if (Number.isNaN(instant)) return "Invalid date";
  return formatWall(instantToWall(instant, tz), tz);
}

export function timeZoneOptions(): string[] {
  const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return [AOE, "UTC", ...all.filter((z) => z !== "UTC")];
}
