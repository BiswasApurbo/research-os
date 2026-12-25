import { describe, expect, it } from "vitest";
import { evaluate, overall } from "@/lib/verify";
import { aucFromRoc, aucFromScores } from "@/lib/verify/auc";
import { EXAMPLES } from "@/lib/verify/examples";
import { verificationReport } from "@/lib/verify/report";
import { compare, parseReported } from "@/lib/verify/reported";
import { checkTable, parseTable, possibleCounts, type Finding } from "@/lib/verify/table";

describe("reported numbers", () => {
  it("derives tolerance from printed decimals", () => {
    expect(parseReported("0.92")).toMatchObject({ value: 0.92, half: 0.005, decimals: 2, percent: false });
    expect(parseReported("0.920")!.half).toBeCloseTo(0.0005, 12);
    const p = parseReported("92.4%")!;
    expect(p.value).toBeCloseTo(0.924, 12);
    expect(p.half).toBeCloseTo(0.0005, 12);
  });
  it("reads bare values above 1 as percentages only for bounded metrics", () => {
    expect(parseReported("92.4")!.value).toBeCloseTo(0.924, 12);
    expect(parseReported("92.4", "free")!.value).toBe(92.4);
    expect(parseReported("1")!.value).toBe(1);
  });
  it("rejects text, ranges and overflow", () => {
    for (const s of ["", "abc", "0.9±0.1", "1e5", "0.9-0.95", "101", "."]) expect(parseReported(s), s).toBeNull();
  });
  it("handles negatives, including a typographic minus", () => {
    expect(compare(parseReported("−0.12")!, -0.1199).verdict).toBe("match");
    expect(compare(parseReported("0.12")!, -0.12).verdict).toBe("mismatch");
  });
  it("sits exactly on the tolerance boundary", () => {
    const r = parseReported("0.92")!;
    expect(compare(r, 0.925).verdict).toBe("match");
    expect(compare(r, 0.915).verdict).toBe("match");
    expect(compare(r, 0.9149).verdict).toBe("mismatch");
    expect(compare(r, 0.9251).verdict).toBe("truncated");
    expect(compare(r, 0.93).verdict).toBe("mismatch");
  });
  it("prints the expected value in the reported style", () => {
    expect(compare(parseReported("94.1%")!, 0.918367).expected).toBe("91.8%");
    expect(compare(parseReported("0.94")!, 0.925).expected).toBe("0.93");
  });
});

describe("AUC", () => {
  const val = (r: ReturnType<typeof aucFromRoc>) => (r.ok ? r.value.value : r.error);
  it("integrates ROC points by hand-checked trapezoids", () => {
    // 0.03 + 0.14 + 0.2625 + 0.39
    expect(val(aucFromRoc("0 0\n0.1 0.6\n0.3 0.8\n0.6 0.95\n1 1"))).toBeCloseTo(0.8225, 12);
  });
  it("adds missing end points and says so", () => {
    const r = aucFromRoc("0.5, 0.5");
    expect(val(r)).toBeCloseTo(0.5, 12);
    expect(r.ok && r.value.note).toMatch(/\(0, 0\) and \(1, 1\)/);
  });
  it("respects a tpr-first header", () => expect(val(aucFromRoc("tpr, fpr\n0.8, 0.2"))).toBeCloseTo(0.8, 12));
  it("rejects a falling curve", () => expect(val(aucFromRoc("0.1 0.9\n0.5 0.4"))).toMatch(/falls/));

  it("ranks scores with ties counting half", () => {
    // pairs won: 4 + 4 + 2.5 + 1 = 11.5 of 16
    expect(val(aucFromScores("1 .9\n1 .8\n0 .7\n1 .6\n0 .6\n0 .4\n1 .3\n0 .2"))).toBeCloseTo(11.5 / 16, 12);
  });
  it("agrees with brute force and with its own ROC curve", () => {
    const rows = Array.from({ length: 60 }, (_, i) => [((i * 7) % 5) % 2, ((i * 37) % 23) / 23] as const);
    const pos = rows.filter((r) => r[0] === 1);
    const neg = rows.filter((r) => r[0] === 0);
    const wins = pos.flatMap((p) => neg.map((n): number => (p[1] > n[1] ? 1 : p[1] === n[1] ? 0.5 : 0))).reduce((a, b) => a + b, 0);
    const r = aucFromScores(rows.map((x) => x.join(",")).join("\n"));
    if (!r.ok) throw new Error(r.error);
    expect(r.value.value).toBeCloseTo(wins / (pos.length * neg.length), 12);
    expect(val(aucFromRoc(r.value.points.map((p) => `${p.fpr},${p.tpr}`).join("\n")))).toBeCloseTo(r.value.value, 9);
  });
  it("needs both classes", () => expect(val(aucFromScores("1 .9\n1 .8"))).toMatch(/at least one/));
});

describe("metrics tables", () => {
  const run = (text: string, identity: "single" | "averaged" = "single", n: number | null = null): Finding[] => {
    const t = parseTable(text);
    if (!t.ok) throw new Error(t.error);
    return checkTable(t.value, identity, n);
  };
  const bad = (f: Finding[]) => f.filter((x) => x.status === "inconsistent").map((x) => `${x.row}: ${x.check}`);

  it("tests F1 against P and R with rounding intervals", () => {
    expect(bad(run("Model Precision Recall F1\nA 0.80 0.60 0.69\nB 0.80 0.60 0.72"))).toEqual(["B: F1 follows from precision and recall"]);
  });
  it("does not apply the identity to averaged scores", () => {
    const f = run("Model Precision Recall F1\nB 0.80 0.60 0.72", "averaged");
    expect(f.map((x) => x.status)).toEqual(["not-checkable"]);
  });
  it("finds recalls no whole count can give", () => {
    expect(possibleCounts(parseReported("0.91")!, 50)).toEqual([]);
    expect(possibleCounts(parseReported("0.90")!, 50)).toEqual([45]);
    expect(possibleCounts(parseReported("1.00")!, 3)).toEqual([3]);
  });
  it("checks accuracy granularity from the sample size", () => {
    expect(bad(run("Model Accuracy\nA 0.93\nB 0.95", "single", 20))).toEqual(["A: Accuracy is reachable with 20 examples"]);
  });
  it("recomputes from counts when given", () => {
    const f = run("Model TP FP FN TN Precision Recall F1 Accuracy\nA 180 12 20 188 0.938 0.900 0.918 0.920\nB 180 12 20 188 0.938 0.900 0.940 0.920");
    expect(f).toHaveLength(8);
    expect(bad(f)).toEqual(["B: F1 from the row’s counts"]);
  });
  it("reads a scikit-learn report, including its short accuracy row", () => {
    const text = `              precision    recall  f1-score   support

     Healthy       0.93      0.90      0.91       100
        Rust       0.82      0.80      0.81        50
      Blight       0.83      0.90      0.87        50

    accuracy                           0.88       200
   macro avg       0.86      0.87      0.86       200
weighted avg       0.88      0.88      0.88       200`;
    const f = run(text);
    expect(bad(f)).toEqual([]);
    expect(f.some((x) => x.check === "Accuracy equals support-weighted recall")).toBe(true);
    expect(bad(run(text.replace("0.88       200\n   macro", "0.93       200\n   macro")))).toEqual(["accuracy: Accuracy equals support-weighted recall"]);
    expect(bad(run(text.replace("macro avg       0.86      0.87      0.86", "macro avg       0.86      0.87      0.90")))).toEqual(["macro avg: Macro F1 from the class rows"]);
  });
  it("says when a cell is unreadable instead of skipping it", () => {
    expect(run("Model Accuracy F1\nA 0.9±0.1 0.8")[0]).toMatchObject({ status: "not-checkable" });
  });
  it("reports structural problems", () => {
    expect(parseTable("a b\n1 2")).toMatchObject({ ok: false });
    expect(parseTable("Model, Precision, Recall\nA, 0.5")).toMatchObject({ ok: true });
    expect(parseTable("Model, Precision, Recall, F1\n0.5, 0.4")).toMatchObject({ ok: false });
  });
});

describe("worked examples and reports", () => {
  const verdict = (id: string) => overall(evaluate(EXAMPLES.find((e) => e.id === id)!.input));
  it("behave as described", () => {
    expect(verdict("binary").tone).toBe("ok");
    expect(verdict("inconsistent")).toEqual({ tone: "bad", label: "3 values do not reconcile" });
    expect(verdict("multiclass").tone).toBe("warn");
    expect(verdict("table").label).toBe("2 values do not reconcile");
    expect(verdict("roc").tone).toBe("ok");
    expect(verdict("scores").tone).toBe("ok");
  });
  it("produce complete reports", () => {
    for (const e of EXAMPLES) {
      const md = verificationReport(e.title, e.input, 0);
      expect(md).not.toMatch(/NaN|undefined \||\[object/);
      expect(md).toContain("## Method");
    }
    expect(verificationReport("x", EXAMPLES[1].input, 0)).toContain("DOES NOT RECONCILE");
    expect(verificationReport("x", { ...EXAMPLES[0].input, text: "junk" } as never, 0)).toContain("could not be read");
  });
});
