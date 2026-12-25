import { describe, expect, it } from "vitest";
import { agendaEvents, buildAgenda, feeStatus, indexingStatus, startStatus } from "@/lib/agenda";
import { buildIcs, escapeIcsText, foldLine } from "@/lib/ics";
import { emptyData } from "@/lib/integrity";
import { dataSchema, type Data } from "@/lib/schema";
import { buildSeed } from "@/lib/seed";

const NOW = Date.parse("2027-01-06T10:00:00Z");
const octets = (s: string) => new TextEncoder().encode(s).length;
const unfold = (s: string) => s.replace(/\r\n /g, "");
const event = { uid: "a@research-os", title: "Paper", start: Date.parse("2027-03-02T11:59:00Z") };
const base = { createdAt: "2027-01-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z" };
const data = (rows: Record<string, unknown[]>): Data => dataSchema.parse(rows);
const venue = (over: object = {}) => ({ ...base, id: "d", venue: "V", local: "2027-03-01T23:59", timezone: "AoE", ...over });

describe("escapeIcsText", () => {
  it("escapes backslash, semicolon, comma and every kind of line break", () => {
    expect(escapeIcsText("a\\b;c,d")).toBe("a\\\\b\\;c\\,d");
    expect(escapeIcsText("a\nb\r\nc\rd")).toBe("a\\nb\\nc\\nd");
  });
  it("keeps a typed backslash-n distinct from a line break", () => expect(escapeIcsText("\\n")).toBe("\\\\n"));
  it("drops control characters", () => expect(escapeIcsText("a\u0000\u001bb\u007f")).toBe("ab"));
});

describe("foldLine", () => {
  it("leaves 75 octets alone and folds the 76th", () => {
    expect(foldLine("x".repeat(75))).toBe("x".repeat(75));
    expect(foldLine("x".repeat(76))).toBe(`${"x".repeat(75)}\r\n x`);
  });
  it("counts the leading space of a continuation", () => {
    expect(foldLine("x".repeat(75 + 74 + 1)).split("\r\n").map(octets)).toEqual([75, 75, 2]);
  });
  it.each(["é", "গ", "漢", "😀"])("never splits %s", (char) => {
    for (let pad = 0; pad < 5; pad++) {
      const line = "x".repeat(pad) + char.repeat(120);
      const folded = foldLine(line);
      expect(folded.split("\r\n").every((l) => octets(l) <= 75)).toBe(true);
      expect(folded).not.toContain("\ufffd");
      expect(unfold(folded)).toBe(line);
    }
  });
});

describe("buildIcs", () => {
  it("writes a complete calendar in UTC with CRLF endings", () => {
    expect(buildIcs([{ ...event, alarmsDaysBefore: [1] }], NOW)).toBe(
      [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Research OS//Deadlines//EN", "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT", "UID:a@research-os", "DTSTAMP:20270106T100000Z", "DTSTART:20270302T115900Z", "SUMMARY:Paper", "TRANSP:TRANSPARENT",
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Paper", "TRIGGER:-P1D", "END:VALARM",
        "END:VEVENT", "END:VCALENDAR", "",
      ].join("\r\n"),
    );
  });
  it("has no bare line feed even with multi-line input", () => {
    const ics = buildIcs([{ ...event, title: "A\nB", description: "one\ntwo\r\nEND:VEVENT" }], NOW);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(ics).toContain("SUMMARY:A B\r\n");
    expect(ics).toContain("DESCRIPTION:one\\ntwo\\nEND:VEVENT\r\n");
    expect(ics.match(/^END:VEVENT/gm)).toHaveLength(1);
  });
  it("keeps only http and https links", () => {
    const url = (u: string) => unfold(buildIcs([{ ...event, url: u }], NOW)).match(/^URL:(.*)\r$/m)?.[1];
    expect(url("https://example.org/cfp?a=1,2;b")).toBe("https://example.org/cfp?a=1,2;b");
    expect(url("javascript:alert(1)")).toBeUndefined();
    expect(url("ftp://example.org")).toBeUndefined();
    expect(url("https://example.org/a\nATTACH:x")).not.toMatch(/\n/);
  });
  it("drops repeated, negative and fractional alarms", () => {
    const ics = buildIcs([{ ...event, alarmsDaysBefore: [1, 7, 7, -2, 1.5, 0] }], NOW);
    expect(ics.match(/TRIGGER:.*(?=\r)/g)).toEqual(["TRIGGER:-P7D", "TRIGGER:-P1D", "TRIGGER:-P0D"]);
  });
  it("leaves out events without a valid start", () => {
    expect(buildIcs([{ ...event, start: NaN }], NOW)).not.toContain("BEGIN:VEVENT");
  });
});

describe("buildAgenda", () => {
  it("is empty for an empty workspace", () => expect(buildAgenda(emptyData(), NOW)).toEqual([]));

  it("sorts by instant, not by the clock reading", () => {
    const agenda = buildAgenda(
      data({
        deadlines: [
          venue({ id: "aoe", local: "2027-03-01T23:59" }),
          venue({ id: "tokyo", local: "2027-03-02T09:00", timezone: "Asia/Tokyo" }),
        ],
        manuscripts: [{ ...base, id: "m", title: "Paper", deadlines: [{ id: "x", label: "Draft", local: "2027-03-02T10:00", timezone: "UTC" }] }],
      }),
      NOW,
    );
    expect(agenda.map((i) => [i.id, new Date(i.at).toISOString()])).toEqual([
      ["venue-tokyo", "2027-03-02T00:00:00.000Z"],
      ["manuscript-m-x", "2027-03-02T10:00:00.000Z"],
      ["venue-aoe", "2027-03-02T11:59:00.000Z"],
    ]);
  });

  it("describes each kind and links to its record", () => {
    const agenda = buildAgenda(
      data({
        deadlines: [venue({ demo: true, kind: "abstract", url: "https://example.org" })],
        manuscripts: [{ ...base, id: "m", title: "Paper", deadlines: [{ id: "x", label: "Draft", local: "2027-04-01T10:00", timezone: "UTC" }] }],
        reviews: [{ ...base, id: "r", title: "Round", round: 2, due: { local: "2027-05-01T10:00", timezone: "UTC" } }],
      }),
      NOW,
    );
    expect(agenda.map((i) => [i.kind, i.title, i.detail, i.href, i.demo])).toEqual([
      ["venue", "V", "Abstract", "/deadlines#d", true],
      ["manuscript", "Draft", "Paper", "/manuscripts/m", false],
      ["review", "Round", "Response to reviewers, round 2", "/reviews/r", false],
    ]);
    expect(agenda[0].url).toBe("https://example.org");
    expect(new Set(agenda.map((i) => i.uid)).size).toBe(3);
  });

  it("skips finished manuscript deadlines", () => {
    const d = { id: "x", label: "Draft", local: "2027-03-02T10:00", timezone: "UTC", done: true };
    expect(buildAgenda(data({ manuscripts: [{ ...base, id: "m", title: "P", deadlines: [d] }] }), NOW)).toEqual([]);
  });

  it("skips a review round only when every comment is dealt with", () => {
    const count = (statuses: string[]) =>
      buildAgenda(
        data({
          reviews: [{
            ...base, id: "r", title: "R", due: { local: "2027-03-02T10:00", timezone: "UTC" },
            items: statuses.map((status, i) => ({ id: `i${i}`, reviewer: "1", comment: "c", status })),
          }],
        }),
        NOW,
      ).length;
    expect(count(["done", "declined"])).toBe(0);
    expect(count(["done", "drafted"])).toBe(1);
    expect(count(["open"])).toBe(1);
    expect(count([])).toBe(1);
  });

  it("sets a safe start only when days were entered", () => {
    const [none] = buildAgenda(data({ deadlines: [venue()] }), NOW);
    expect(none).not.toHaveProperty("lastSafeStart");
    expect(none).not.toHaveProperty("startStatus");
    const [buffer] = buildAgenda(data({ deadlines: [venue({ bufferDays: 1 })] }), NOW);
    expect(buffer.lastSafeStart).toBe("2027-02-28");
    const [both] = buildAgenda(data({ deadlines: [venue({ effortDays: 5, bufferDays: 2, weekdaysOnly: true })] }), NOW);
    expect(both.lastSafeStart).toBe("2027-02-22"); // Mon 1 Mar, minus 2 days, minus five weekdays
  });

  it("switches status at the boundaries", () => {
    expect(startStatus("2027-01-14", "2027-01-06")).toBe("ok");
    expect(startStatus("2027-01-13", "2027-01-06")).toBe("soon");
    expect(startStatus("2027-01-06", "2027-01-06")).toBe("soon");
    expect(startStatus("2027-01-05", "2027-01-06")).toBe("late");
  });

  it("takes today from the deadline's own timezone", () => {
    const status = (now: string) =>
      buildAgenda(data({ deadlines: [venue({ local: "2027-01-20T23:59", effortDays: 10 })] }), Date.parse(now))[0].startStatus;
    // The last safe start is 10 Jan; that day ends in AoE at 12:00 UTC on 11 Jan.
    expect(status("2027-01-11T11:59:00Z")).toBe("soon");
    expect(status("2027-01-11T12:00:00Z")).toBe("late");
  });

  it("works on the demo data and exports it", () => {
    const agenda = buildAgenda(buildSeed(NOW), NOW);
    expect(agenda.length).toBeGreaterThan(2);
    expect(agenda.every((i) => i.demo && Number.isFinite(i.at))).toBe(true);
    const ics = buildIcs(agendaEvents(agenda), NOW);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(agenda.length);
    expect(ics.split("\r\n").every((l) => octets(l) <= 75)).toBe(true);
    expect(unfold(ics)).toContain("Demo record\\, fictional.");
  });
});

describe("agendaEvents", () => {
  it("adds a reminder on the last safe start", () => {
    const [e] = agendaEvents(buildAgenda(data({ deadlines: [venue({ effortDays: 20 })] }), NOW));
    expect(e.alarmsDaysBefore).toEqual([7, 1, 20]);
    expect(e.title).toBe("V: Full paper");
    expect(e.description).toBe("Due 1 Mar 2027, 23:59 AoE.\nLast safe start: 9 Feb 2027.");
  });
});

describe("verified or not", () => {
  it.each([
    ["", null, false],
    ["https://example.org", null, false],
    ["", "2027-01-03", false],
    ["javascript:alert(1)", "2027-01-03", false],
    ["https://example.org", "2027-01-03", true],
  ])("indexing with source %j checked %j is %s", (sourceUrl, checkedOn, verified) => {
    const s = indexingStatus({ sourceUrl, checkedOn });
    expect(s).toEqual({ verified, text: verified ? "Source checked 3 Jan 2027" : "Not verified" });
  });
  it.each([
    ["", "", "Not verified", false],
    ["  ", "https://example.org", "Not verified", false],
    ["EUR 100", "", "EUR 100 (not verified)", false],
    ["EUR 100", "not a link", "EUR 100 (not verified)", false],
    ["EUR 100", "https://example.org", "EUR 100", true],
  ])("fee %j from %j reads %j", (fee, feeSourceUrl, text, verified) => {
    expect(feeStatus({ fee, feeSourceUrl })).toEqual({ text, verified });
  });
});
