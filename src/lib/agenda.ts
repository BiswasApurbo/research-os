/** Everything with a due time, from every module, in one time-sorted list. Pure. */
import type { IcsEvent } from "./ics";
import type { Data, Deadline, IndexingClaim } from "./schema";
import { safeUrl } from "./text";
import { daysBetween, formatDate, formatWall, lastSafeStart, localDate, wallToInstant } from "./time";

export const DEADLINE_KIND_LABEL: Record<Deadline["kind"], string> = {
  abstract: "Abstract",
  full_paper: "Full paper",
  camera_ready: "Camera-ready",
  notification: "Notification",
  other: "Other",
};

export type StartStatus = "ok" | "soon" | "late";
export type AgendaItem = {
  /** Unique across the list. */
  id: string;
  /** Stable calendar identifier, so importing again updates the same event. */
  uid: string;
  kind: "venue" | "manuscript" | "review";
  title: string;
  detail: string;
  at: number;
  local: string;
  timezone: string;
  href: string;
  demo: boolean;
  /** Link to the venue's own page, when one is recorded. */
  url?: string;
  /** Calendar date, set only when the deadline has effort or buffer days. */
  lastSafeStart?: string;
  startStatus?: StartStatus;
};

const SOON_DAYS = 7;

export function startStatus(start: string, today: string): StartStatus {
  if (today > start) return "late";
  return daysBetween(today, start) <= SOON_DAYS ? "soon" : "ok";
}

export function buildAgenda(data: Data, now: number): AgendaItem[] {
  const items: AgendaItem[] = [];
  const add = (item: Omit<AgendaItem, "uid" | "at">) =>
    items.push({ ...item, uid: `${item.id}@research-os`, at: wallToInstant(item.local, item.timezone) });

  for (const d of data.deadlines) {
    const start =
      d.effortDays + d.bufferDays > 0
        ? lastSafeStart(d.local.slice(0, 10), d.effortDays, d.bufferDays, d.weekdaysOnly)
        : undefined;
    add({
      id: `venue-${d.id}`,
      kind: "venue",
      title: d.venue,
      detail: DEADLINE_KIND_LABEL[d.kind],
      local: d.local,
      timezone: d.timezone,
      href: `/deadlines#${d.id}`,
      demo: d.demo,
      ...(safeUrl(d.url) ? { url: d.url } : {}),
      ...(start ? { lastSafeStart: start, startStatus: startStatus(start, localDate(now, d.timezone)) } : {}),
    });
  }

  for (const m of data.manuscripts) {
    for (const d of m.deadlines) {
      if (d.done) continue;
      add({
        id: `manuscript-${m.id}-${d.id}`,
        kind: "manuscript",
        title: d.label,
        detail: m.title,
        local: d.local,
        timezone: d.timezone,
        href: `/manuscripts/${m.id}`,
        demo: m.demo,
      });
    }
  }

  for (const r of data.reviews) {
    if (!r.due) continue;
    // A round with no comments entered yet still has work to do.
    if (r.items.length > 0 && r.items.every((i) => i.status === "done" || i.status === "declined")) continue;
    add({
      id: `review-${r.id}`,
      kind: "review",
      title: r.title,
      detail: `Response to reviewers, round ${r.round}`,
      local: r.due.local,
      timezone: r.due.timezone,
      href: `/reviews/${r.id}`,
      demo: r.demo,
    });
  }

  return items.sort((a, b) => a.at - b.at || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export type SourcedStatus = { text: string; verified: boolean };
export const NOT_VERIFIED = "Not verified";

/** An indexing claim counts only with a working link to its source and the date it was checked. */
export function indexingStatus(claim: Pick<IndexingClaim, "sourceUrl" | "checkedOn">): SourcedStatus {
  return safeUrl(claim.sourceUrl) && claim.checkedOn
    ? { text: `Source checked ${formatDate(claim.checkedOn)}`, verified: true }
    : { text: NOT_VERIFIED, verified: false };
}

/** The fee as entered. Without a source link the text itself says it is not verified. */
export function feeStatus(d: Pick<Deadline, "fee" | "feeSourceUrl">): SourcedStatus {
  const fee = d.fee.trim();
  if (!fee) return { text: NOT_VERIFIED, verified: false };
  return safeUrl(d.feeSourceUrl) ? { text: fee, verified: true } : { text: `${fee} (${NOT_VERIFIED.toLowerCase()})`, verified: false };
}

/** Calendar events with reminders a week and a day ahead, and on the last safe start. */
export function agendaEvents(items: AgendaItem[]): IcsEvent[] {
  return items.map((i) => {
    const lead = i.lastSafeStart ? daysBetween(i.lastSafeStart, i.local.slice(0, 10)) : null;
    return {
      uid: i.uid,
      title: `${i.title}: ${i.detail}`,
      start: i.at,
      description: [
        ...(i.demo ? ["Demo record, fictional."] : []),
        `Due ${formatWall(i.local, i.timezone)}.`,
        ...(i.lastSafeStart ? [`Last safe start: ${formatDate(i.lastSafeStart)}.`] : []),
      ].join("\n"),
      url: i.url,
      alarmsDaysBefore: [7, 1, ...(lead === null ? [] : [lead])],
    };
  });
}
