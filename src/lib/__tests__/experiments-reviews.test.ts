import { describe, expect, it } from "vitest";
import { buildAttention, buildGuide } from "@/lib/attention";
import { compareRuns, parseArtefactLines, parseMetricLines, parseParamLines, printArtefactLines, printMetricLines, printParamLines, showNumber, showSigned } from "@/lib/experiments";
import { toPdfText } from "@/lib/pdf";
import { letterLatex, letterMarkdown, progress, splitReview } from "@/lib/reviews";
import { experimentSchema, reviewRoundSchema, settingsSchema } from "@/lib/schema";
import { buildSeed } from "@/lib/seed";

const T = "2027-01-01T00:00:00Z";
const run = (metrics: Record<string, number>, hyper: Record<string, string> = {}, more = {}) =>
  experimentSchema.parse({
    id: Math.random().toString(), name: "r", date: "2027-01-01", createdAt: T, updatedAt: T,
    metrics: Object.entries(metrics).map(([name, value]) => ({ id: name, name, value, direction: name === "Loss" ? "lower" : "higher" })),
    hyperparameters: Object.entries(hyper).map(([key, value]) => ({ id: key, key, value })),
    ...more,
  });

describe("comparing runs", () => {
  it("computes clean deltas against the first run", () => {
    const [acc] = compareRuns([run({ Accuracy: 0.87 }), run({ accuracy: 0.92 })]).metrics;
    expect(acc.cells[0]).toMatchObject({ delta: null, best: false });
    expect(acc.cells[1]).toMatchObject({ delta: 0.05, better: true, best: true });
    expect(acc.cells[1].relative).toBeCloseTo(0.0574713, 6);
  });
  it("knows a lower loss is better", () => {
    const [loss] = compareRuns([run({ Loss: 0.3 }), run({ Loss: 0.2 }), run({ Loss: 0.4 })]).metrics;
    expect(loss.cells.map((c) => c.better)).toEqual([null, true, false]);
    expect(loss.cells.map((c) => c.best)).toEqual([false, true, false]);
  });
  it("leaves gaps empty and never divides by zero", () => {
    const rows = compareRuns([run({ A: 0 }), run({ A: 0.5, B: 1 })]).metrics;
    expect(rows[0].cells[1]).toMatchObject({ delta: 0.5, relative: null });
    expect(rows[1].cells[0].value).toBeNull();
    expect(rows[1].cells[1]).toMatchObject({ delta: null, best: false });
  });
  it("does not rank runs that disagree on direction", () => {
    const b = run({ X: 2 });
    b.metrics[0].direction = "lower";
    const [x] = compareRuns([run({ X: 1 }), b]).metrics;
    expect(x.conflict).toBe(true);
    expect(x.cells.every((c) => !c.best && c.better === null)).toBe(true);
  });
  it("marks settings that differ", () => {
    const { settings } = compareRuns([run({}, { lr: "0.1", bs: "32" }), run({}, { LR: "0.2", bs: "32" })]);
    expect(settings).toEqual([{ name: "lr", values: ["0.1", "0.2"], differs: true }, { name: "bs", values: ["32", "32"], differs: false }]);
  });
  it("prints numbers plainly", () => {
    expect([0, 0.9183673469, 1234567, 1e-7, 1e12].map(showNumber)).toEqual(["0", "0.918367", "1234570", "1.000e-7", "1.000e+12"]);
    expect([0.05, -0.05, 0].map(showSigned)).toEqual(["+0.05", "−0.05", "0"]);
  });
});

describe("quick entry", () => {
  it("round-trips metrics, settings and artefacts", () => {
    const m = parseMetricLines("Accuracy = 0.92\nLoss: 2.1e-1\nWidth = 3 (lower)\nError bars ok = 1 (higher)");
    if (!m.ok) throw new Error(m.error);
    expect(m.items.map((i) => [i.name, i.value, i.direction])).toEqual([["Accuracy", 0.92, "higher"], ["Loss", 0.21, "lower"], ["Width", 3, "lower"], ["Error bars ok", 1, "higher"]]);
    expect(parseMetricLines(printMetricLines(m.items))).toEqual(m);
    const p = parseParamLines("learning rate = 1e-3\nurl = http://x?a=b");
    expect(p.ok && p.items[1]).toEqual({ key: "url", value: "http://x?a=b" });
    expect(p.ok && parseParamLines(printParamLines(p.items))).toEqual(p);
    const a = parseArtefactLines("Weights | https://example.org/w\nhttps://example.org/log\n/disk/run1");
    expect(a.ok && a.items.map((x) => x.url)).toEqual(["https://example.org/w", "https://example.org/log", ""]);
    expect(a.ok && parseArtefactLines(printArtefactLines(a.items))).toEqual(a);
  });
  it("explains bad lines", () => {
    const err = (r: { ok: boolean; error?: string }) => r.error;
    expect(err(parseMetricLines("Accuracy = 92%"))).toMatch(/fraction/);
    expect(err(parseMetricLines("ok = 1\nAccuracy = NaN"))).toMatch(/Line 2/);
    expect(err(parseMetricLines("F1 = 1\nf1 = 2"))).toMatch(/twice/);
    expect(err(parseMetricLines("just text"))).toMatch(/Line 1/);
    expect(err(parseArtefactLines("x | javascript:alert(1)"))).toMatch(/not a web link/);
  });
});

describe("reviews", () => {
  it("splits by reviewer and number, keeping the words", () => {
    const got = splitReview("Reviewer 1:\nOverall fine.\n1. First point\nsecond line\n2) Uses 3.5 GB. Why?\n\nReviewer #2\n1. Other");
    expect(got).toEqual([
      { reviewer: "Reviewer 1", number: "", comment: "Overall fine." },
      { reviewer: "Reviewer 1", number: "1", comment: "First point\nsecond line" },
      { reviewer: "Reviewer 1", number: "2", comment: "Uses 3.5 GB. Why?" },
      { reviewer: "Reviewer #2", number: "1", comment: "Other" },
    ]);
  });
  it("falls back to paragraphs and ignores mentions of reviewers", () => {
    const got = splitReview("I agree with Reviewer 2 here.\n\nSecond paragraph.");
    expect(got.map((g) => g.comment)).toEqual(["I agree with Reviewer 2 here.", "Second paragraph."]);
    expect(splitReview("  \n ")).toEqual([]);
  });

  const round = reviewRoundSchema.parse({
    id: "r", title: "t", createdAt: T, updatedAt: T,
    items: [
      { id: "1", reviewer: "Reviewer 1", number: "1", comment: "Line a\nLine b", response: "Fixed 50% & more", change: "Rewrote", location: "Sec. 2", status: "done" },
      { id: "2", reviewer: "Reviewer 1", comment: "Unanswered" },
    ],
  });
  it("marks missing responses loudly in both formats", () => {
    const md = letterMarkdown(round, { title: "Paper", submissionId: "X_1" });
    expect(md).toContain("> Line a\n> Line b");
    expect(md).toContain("### Comment 2");
    expect(md.match(/RESPONSE MISSING/g)).toHaveLength(1);
    const t = letterLatex(round, { title: "Paper", submissionId: "X_1" });
    expect(t).toContain("Fixed 50\\% \\& more");
    expect(t).toContain("X\\_1");
    expect(t.match(/RESPONSE MISSING/g)).toHaveLength(1);
    expect(t.trim().endsWith("\\end{document}")).toBe(true);
  });
  it("counts progress", () => expect(progress(round.items)).toEqual({ total: 2, resolved: 1, missingResponse: 1, missingLocation: 0 }));
});

describe("dashboard logic", () => {
  const now = Date.parse("2027-01-06T10:00:00Z");
  const data = buildSeed(now);
  const modules = settingsSchema.parse({}).modules;
  it("collects real problems, worst first", () => {
    const a = buildAttention(data, [], modules, now);
    expect(a.map((x) => x.id)).toEqual(["claims-demo-m-leaf", "verify-demo-v-bad", "review-demo-r-leaf", "exp-demo-e-pump-1"]);
    expect(buildAttention(data, [], { ...modules, verifier: false, reviews: false }, now)).toHaveLength(2);
  });
  it("does not credit demo data on the guided path", () => {
    expect(buildGuide(data).some((s) => s.done)).toBe(false);
    const mine = { ...data, citations: data.citations.map((c) => ({ ...c, demo: false })) };
    expect(buildGuide(mine).filter((s) => s.done).map((s) => s.module)).toEqual(["citations"]);
  });
});

it("maps typography to what PDF fonts can print", () => {
  expect(toPdfText("a − b × “c” é ₖ 数")).toBe('a - b x "c" é _k ?');
});
