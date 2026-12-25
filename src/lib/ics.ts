/** Calendar export in iCalendar format (RFC 5545). Pure: "now" is passed in. */
import { safeUrl } from "./text";

export type IcsEvent = {
  uid: string;
  title: string;
  /** Instant in milliseconds. Written in UTC, so no timezone table is needed. */
  start: number;
  description?: string;
  url?: string;
  alarmsDaysBefore?: number[];
};

const encoder = new TextEncoder();
const MAX_OCTETS = 75;

/** Escape a TEXT value. Control characters other than line breaks are not allowed in one. */
export function escapeIcsText(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
     
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/[\\;,]/g, (c) => `\\${c}`)
    .replace(/\n/g, "\\n");
}

/** Split a content line so no physical line exceeds 75 octets, never inside a character. */
export function foldLine(line: string): string {
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > MAX_OCTETS) {
      out.push(current);
      current = " "; // The leading space marks a continuation and counts towards the limit.
      size = 1;
    }
    current += char;
    size += bytes;
  }
  out.push(current);
  return out.join("\r\n");
}

function utcStamp(instant: number): string {
  return new Date(instant).toISOString().replace(/\.\d{3}Z$/, "Z").replace(/[-:]/g, "");
}

function eventLines(e: IcsEvent, stamp: string): string[] {
  const title = escapeIcsText(e.title.replace(/\s+/g, " ").trim() || "Deadline");
  const url = e.url ? safeUrl(e.url) : null;
  const alarms = [...new Set(e.alarmsDaysBefore ?? [])].filter((d) => Number.isInteger(d) && d >= 0).sort((a, b) => b - a);
  return [
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(e.uid.replace(/\s+/g, ""))}`,
    `DTSTAMP:${stamp}`,
    // With no DTEND or DURATION the event ends the moment it starts, which is what a deadline is.
    `DTSTART:${utcStamp(e.start)}`,
    `SUMMARY:${title}`,
    ...(e.description?.trim() ? [`DESCRIPTION:${escapeIcsText(e.description.trim())}`] : []),
    ...(url ? [`URL:${url}`] : []),
    "TRANSP:TRANSPARENT",
    ...alarms.flatMap((d) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, `TRIGGER:-P${d}D`, "END:VALARM"]),
    "END:VEVENT",
  ];
}

/** Events without a valid start are left out, because a calendar cannot place them. */
export function buildIcs(events: IcsEvent[], now: number): string {
  const stamp = utcStamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Research OS//Deadlines//EN",
    "CALSCALE:GREGORIAN",
    ...events.filter((e) => Number.isFinite(e.start)).flatMap((e) => eventLines(e, stamp)),
    "END:VCALENDAR",
  ];
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
