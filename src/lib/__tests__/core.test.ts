import { describe, expect, it } from "vitest";
import { traceClaim } from "@/lib/claims";
import { countDemo, countRecords, emptyData, repairReferences, withoutDemo } from "@/lib/integrity";
import { buildExport, mergeData, parseImport } from "@/lib/io";
import { changeStatus, diffLines, nextStatuses } from "@/lib/manuscripts";
import { formatScore, scoreChecklist, scoreExperiments, unsupportedTicks } from "@/lib/reproducibility";
import { checklistSchema, experimentSchema, settingsSchema, type AppState } from "@/lib/schema";
import { buildSeed } from "@/lib/seed";
import { escapeLatex, safeUrl, slugify } from "@/lib/text";
import * as T from "@/lib/time";

const NOW = Date.parse("2027-01-06T10:00:00Z"); // a Wednesday

describe("deadlines and timezones", () => {
  const iso = (l: string, z: string) => new Date(T.wallToInstant(l, z)).toISOString();
  it("treats AoE as UTC-12", () => expect(iso("2027-03-01T23:59", "AoE")).toBe("2027-03-02T11:59:00.000Z"));
  it("applies standard and daylight offsets", () => {
    expect(iso("2027-01-15T12:00", "America/New_York")).toBe("2027-01-15T17:00:00.000Z");
    expect(iso("2027-07-15T12:00", "America/New_York")).toBe("2027-07-15T16:00:00.000Z");
    expect(iso("2027-01-15T12:00", "Asia/Kolkata")).toBe("2027-01-15T06:30:00.000Z");
    expect(iso("2027-01-15T12:00", "Asia/Dhaka")).toBe("2027-01-15T06:00:00.000Z");
  });
  it("takes the earlier instant when clocks change", () => {
    expect(iso("2027-11-07T01:30", "America/New_York")).toBe("2027-11-07T05:30:00.000Z"); // happens twice
    expect(iso("2027-03-14T02:30", "America/New_York")).toBe("2027-03-14T06:30:00.000Z"); // never happens
  });
  it("round-trips", () => {
    for (const z of ["AoE", "UTC", "Asia/Kathmandu", "Pacific/Auckland"])
      expect(T.instantToWall(T.wallToInstant("2027-06-30T08:15", z), z)).toBe("2027-06-30T08:15");
  });
  it("counts down without NaN on either side", () => {
    expect(T.countdown(NOW + 2 * T.DAY + 3 * 3_600_000, NOW)).toMatchObject({ past: false, days: 2, hours: 3, label: "2d 3h" });
    expect(T.countdown(NOW - 90 * 60_000, NOW).label).toBe("1h 30m ago");
    expect(T.countdown(NOW, NOW).past).toBe(true);
  });
  it("finds the last safe start", () => {
    // Deadline Fri 29 Jan 2027
    expect(T.lastSafeStart("2027-01-29", 10, 3)).toBe("2027-01-16");
    // minus 3 days = Tue 26; five weekdays back = Mon 25, Fri 22, Thu 21, Wed 20, Tue 19
    expect(T.lastSafeStart("2027-01-29", 5, 3, true)).toBe("2027-01-19");
    expect(T.lastSafeStart("2027-01-29", 0, 0)).toBe("2027-01-29");
  });
  it("uses Monday weeks, including on Sunday", () => {
    expect(T.weekStart("2027-01-06")).toBe("2027-01-04");
    expect(T.weekStart("2027-01-10")).toBe("2027-01-04");
    expect(T.isInWeek("2027-01-11", "2027-01-06")).toBe(false);
  });
});

const experiment = (over: object) =>
  experimentSchema.parse({ id: "e", name: "x", date: "2027-01-01", createdAt: "2027-01-01T00:00:00Z", updatedAt: "2027-01-01T00:00:00Z", ...over });

describe("reproducibility score", () => {
  it("divides ticks by applicable items", () => {
    const c = checklistSchema.parse({ seedFixed: "yes", codeTagged: "yes", hardwareRecorded: "na", repeatedRuns: "na" });
    expect(scoreChecklist(c)).toEqual({ done: 2, applicable: 8, value: 0.25 });
  });
  it("is not scored, rather than NaN or 0, when nothing applies", () => {
    const all = Object.fromEntries(Object.keys(checklistSchema.shape).map((k) => [k, "na"]));
    expect(scoreChecklist(checklistSchema.parse(all)).value).toBeNull();
    expect(formatScore(scoreExperiments([]))).toBe("Not scored");
  });
  it("pools runs and ignores planned ones", () => {
    const a = experiment({ checklist: { seedFixed: "yes" } }); // 1/10
    const b = experiment({ checklist: { seedFixed: "yes", codeTagged: "yes", dataVersioned: "yes" } }); // 3/10
    expect(scoreExperiments([a, b, experiment({ status: "planned" })])).toEqual({ done: 4, applicable: 20, value: 0.2 });
  });
  it("points out ticks the record contradicts", () => {
    expect(unsupportedTicks(experiment({ checklist: { seedFixed: "yes" } }))).toHaveLength(1);
    expect(unsupportedTicks(experiment({ seed: "7", checklist: { seedFixed: "yes" } }))).toHaveLength(0);
  });
});

describe("manuscripts", () => {
  const m = buildSeed(NOW).manuscripts.find((x) => x.status === "draft")!;
  it("records status changes and marks corrections", () => {
    expect(nextStatuses("draft")).toEqual(["submitted"]);
    const a = changeStatus(m, "submitted", "2027-01-06T10:00:00Z", "n");
    expect(a.statusHistory.at(-1)).toMatchObject({ status: "submitted", note: "" });
    expect(changeStatus(m, "accepted", "2027-01-06T10:00:00Z", "n", "typo").statusHistory.at(-1)!.note).toBe("Correction from Draft: typo");
    expect(changeStatus(m, "draft", "2027-01-06T10:00:00Z", "n").statusHistory).toHaveLength(m.statusHistory.length);
  });
  it("diffs drafts losslessly", () => {
    const a = "one\ntwo\nthree";
    const b = "one\n2\nthree\nfour";
    const d = diffLines(a, b)!;
    expect(d.filter((l) => l.kind !== "added").map((l) => l.text).join("\n")).toBe(a);
    expect(d.filter((l) => l.kind !== "removed").map((l) => l.text).join("\n")).toBe(b);
    expect(d.filter((l) => l.kind === "same")).toHaveLength(2);
  });
});

describe("claims", () => {
  const data = buildSeed(NOW);
  it("traces, contradicts and reports missing sources", () => {
    expect(data.manuscripts[0].claims.map((c) => traceClaim(c, data).label)).toEqual(["Traced", "Does not match source", "No source"]);
  });
  it("compares unbounded metrics as written", () => {
    const e = experiment({ id: "lat", metrics: [{ id: "m", name: "Latency ms", value: 48.24 }] });
    const d = { ...emptyData(), experiments: [e] };
    const claim = (reported: string) => ({ id: "c", text: "t", location: "", reported, source: { kind: "experiment" as const, experimentId: "lat", metric: "Latency ms" } });
    expect(traceClaim(claim("48.2"), d).label).toBe("Traced");
    expect(traceClaim(claim("48.9"), d).label).toBe("Does not match source");
  });
});

describe("integrity, export and import", () => {
  const state: AppState = { schemaVersion: 1, data: buildSeed(NOW), settings: settingsSchema.parse({}) };
  const json = buildExport(state, {}, NOW);

  it("labels every seed record as demo", () => {
    expect(countDemo(state.data)).toBe(countRecords(state.data));
    expect(countRecords(withoutDemo(state.data))).toBe(0);
  });
  it("round-trips exactly", () => {
    const r = parseImport(json);
    expect(r.ok && r.file.data).toEqual(state.data);
    expect(r.ok && r.file.settings).toEqual(state.settings);
  });
  it("rejects bad files with a reason", () => {
    const err = (t: string) => {
      const r = parseImport(t);
      return r.ok ? "" : r.errors.join();
    };
    const edit = (f: (o: ReturnType<typeof JSON.parse>) => void) => {
      const o = JSON.parse(json);
      f(o);
      return JSON.stringify(o);
    };
    expect(err("{")).toMatch(/not valid JSON/);
    expect(err("[]")).toMatch(/not exported/);
    expect(err(edit((o) => (o.schemaVersion = 99)))).toMatch(/version 99/);
    expect(err(edit((o) => (o.data.manuscripts[0].status = "published")))).toMatch(/manuscripts\.0\.status/);
    expect(err(edit((o) => (o.data.deadlines[0].local = "2027-02-30T10:00")))).toMatch(/real local date/);
    expect(err(edit((o) => o.data.projects.push(o.data.projects[0])))).toMatch(/appears twice/);
    expect(err(edit((o) => (o.images = { x: "javascript:alert(1)" })))).toMatch(/image/);
  });
  it("clears dangling references instead of importing them", () => {
    const o = JSON.parse(json);
    o.data.experiments = [];
    const r = parseImport(JSON.stringify(o));
    expect(r.ok && r.file.repaired).toBe(2);
    expect(r.ok && r.file.data.manuscripts[0].claims[0].source).toEqual({ kind: "none" });
  });
  it("merges by id, newest edit winning, without losing existing records", () => {
    const mine = { ...state.data, projects: [{ ...state.data.projects[0], name: "Mine", updatedAt: "2028-01-01T00:00:00.000Z" }, { ...state.data.projects[1], id: "own" }] };
    const { data, summary } = mergeData(mine, state.data);
    expect(data.projects.map((p) => p.id).sort()).toEqual(["demo-p-leaf", "demo-p-pump", "own"]);
    expect(data.projects.find((p) => p.id === "demo-p-leaf")!.name).toBe("Mine");
    expect(summary.added).toBe(1);
    expect(summary.updated).toBe(0);
  });
  it("leaves valid data untouched when repairing", () => expect(repairReferences(state.data).data).toBe(state.data));
});

describe("text", () => {
  it("escapes LaTeX once", () => expect(escapeLatex("50% & a_b \\ {x}")).toBe("50\\% \\& a\\_b \\textbackslash{} \\{x\\}"));
  it("allows only web links", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("https://example.org/a")).toBe("https://example.org/a");
  });
  it("always gives a usable file name", () => {
    expect(slugify("Étude: a/b")).toBe("etude-a-b");
    expect(slugify("???")).toBe("untitled");
  });
});
