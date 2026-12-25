import { describe, expect, it } from "vitest";
import { analyseMatrix, canonicalMetric, checkReported, parseMatrix, parseReportedList, type Matrix } from "@/lib/verify/matrix";

const matrix = (text: string, o: "actual-rows" | "predicted-rows" = "actual-rows"): Matrix => {
  const r = parseMatrix(text, o);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const get = (m: Matrix, id: string, pos = 1) => analyseMatrix(m, pos).metrics.find((x) => x.id === id)!.value;
const error = (text: string) => {
  const r = parseMatrix(text, "actual-rows");
  return r.ok ? null : r.error;
};

const BINARY = "188 12\n20 180"; // TN 188, FP 12, FN 20, TP 180
const THREE = "x Healthy Rust Blight\nHealthy 90 6 4\nRust 5 40 5\nBlight 2 3 45";

describe("binary matrix against hand-computed values", () => {
  const m = matrix(BINARY);
  it.each([
    ["accuracy", 0.92], // 368/400
    ["precision", 0.9375], // 180/192
    ["recall", 0.9], // 180/200
    ["specificity", 0.94], // 188/200
    ["f1", 0.9183673469], // 360/392
    ["npv", 0.9038461538], // 188/208
    ["balanced_accuracy", 0.92], // (0.90 + 0.94)/2
    ["kappa", 0.84], // (0.92 - 0.5)/(1 - 0.5)
    ["mcc", 0.8406727], // 168/sqrt(192*208)
  ])("%s", (id, want) => expect(get(m, id)).toBeCloseTo(want, 6));

  it("switches the positive class", () => {
    expect(get(m, "precision", 0)).toBeCloseTo(188 / 208, 12);
    expect(get(m, "recall", 0)).toBeCloseTo(0.94, 12);
  });
  it("transposes predicted-by-row input", () => {
    expect(matrix("188 20\n12 180", "predicted-rows").counts).toEqual(m.counts);
  });
  it("bounds AUC from the operating point", () => {
    const b = analyseMatrix(m).aucBounds!;
    expect(b.lo).toBeCloseTo(0.846, 12); // 0.9*0.94
    expect(b.hi).toBeCloseTo(0.994, 12); // 1 - 0.06*0.1
  });
});

describe("multi-class matrix against hand-computed values", () => {
  const m = matrix(THREE);
  it.each([
    ["accuracy", 0.875], // 175/200
    ["macro_precision", (90 / 97 + 40 / 49 + 45 / 54) / 3],
    ["macro_recall", (0.9 + 0.8 + 0.9) / 3],
    ["macro_f1", (180 / 197 + 80 / 99 + 90 / 104) / 3], // 0.862390
    ["weighted_f1", 0.8752194], // 0.5*0.913706 + 0.25*0.808081 + 0.25*0.865385
    ["weighted_recall", 0.875],
    ["kappa", 0.8011928], // (0.875-0.37125)/0.62875
  ])("%s", (id, want) => expect(get(m, id)).toBeCloseTo(want, 6));
  it("has no single positive class", () => {
    const a = analyseMatrix(m);
    expect(a.positiveIndex).toBeNull();
    expect(a.metrics.some((x) => x.id === "precision")).toBe(false);
  });
  it("one-vs-rest counts add up for every class", () => {
    for (const c of analyseMatrix(m).classes) expect(c.tp + c.fp + c.fn + c.tn).toBe(200);
  });
});

describe("parsing", () => {
  it.each([
    ["csv", "188,12\n20,180"],
    ["tabs", "188\t12\n20\t180"],
    ["python", "[[188, 12],\n [20, 180]]"],
    ["markdown", "| | No | Yes |\n|---|---|---|\n| No | 188 | 12 |\n| Yes | 20 | 180 |"],
    ["latex", "& No & Yes \\\\ \\hline\nNo & 188 & 12 \\\\\nYes & 20 & 180 \\\\"],
    ["numeric class names", "  0 1\n0 188 12\n1 20 180"],
  ])("%s", (_, text) => expect(matrix(text).counts).toEqual([[188, 12], [20, 180]]));

  it("keeps class names", () => expect(matrix(THREE).labels).toEqual(["Healthy", "Rust", "Blight"]));
  it("rejects what cannot be trusted", () => {
    expect(error("")).toMatch(/two rows/);
    expect(error("1 2 3\n4 5 6")).toMatch(/square/);
    expect(error("0.9 0.1\n0.2 0.8")).toMatch(/normalised/);
    expect(error("5 -1\n2 3")).toMatch(/Whole counts/);
    expect(error("0 0\n0 0")).toMatch(/zero/);
    expect(error("x A B\nB 1 2\nA 3 4")).toMatch(/different order/);
  });
});

describe("degenerate matrices never produce NaN", () => {
  it.each(["10 0\n5 0", "0 10\n0 5", "0 0\n3 7", "10 0\n0 0", "0 5\n5 0"])("%s", (t) => {
    for (const x of analyseMatrix(matrix(t)).metrics) {
      expect(x.value === null || Number.isFinite(x.value), x.id).toBe(true);
      expect(x.steps.join()).not.toMatch(/NaN|Infinity/);
    }
  });
  it("reports undefined precision instead of zero", () => {
    const a = analyseMatrix(matrix("10 0\n5 0"));
    expect(a.metrics.find((x) => x.id === "precision")!.value).toBeNull();
    expect(checkReported(a, "Precision", "0.00").status).toBe("unverifiable");
  });
});

describe("reconciling reported values", () => {
  const a = analyseMatrix(matrix(BINARY));
  const status = (n: string, v: string) => checkReported(a, n, v).status;
  it("accepts correct rounding at any precision, as fraction or percent", () => {
    for (const v of ["0.9", "0.92", "0.918", "0.9184", "91.8%", "91.84", "92"]) expect(status("F1", v), v).toBe("match");
  });
  it("accepts an exact tie in both directions", () => {
    expect(status("Precision", "0.938")).toBe("match");
    expect(status("Precision", "0.937")).toBe("match");
  });
  it("separates truncation from error", () => {
    expect(status("MCC", "0.840")).toBe("truncated"); // 0.84067
    expect(status("MCC", "0.839")).toBe("mismatch");
  });
  it("flags inconsistent values", () => {
    expect(status("Accuracy", "0.947")).toBe("mismatch");
    expect(status("F1", "0.941")).toBe("mismatch");
  });
  it("flags an impossible AUC but never confirms a possible one", () => {
    expect(status("AUC", "0.998")).toBe("mismatch");
    expect(status("AUC", "0.95")).toBe("unverifiable");
  });
  it("recognises another convention", () => {
    const c = checkReported(a, "Recall", "0.94"); // recall of the other class
    expect(c.status).toBe("alternative");
    expect(c.message).toMatch(/Negative/);
    const t = analyseMatrix(matrix(THREE));
    expect(checkReported(t, "Macro F1", "0.875").message).toMatch(/Weighted F1/);
  });
  it("checks one class by name", () => {
    const t = analyseMatrix(matrix(THREE));
    expect(checkReported(t, "Recall (Rust)", "0.80").status).toBe("match");
    expect(checkReported(t, "Blight precision", "0.90").status).toBe("mismatch");
  });
  it("does not guess at unknown metrics or impossible numbers", () => {
    expect(status("Vibes", "0.9")).toBe("unverifiable");
    expect(status("Accuracy", "920")).toBe("unverifiable");
    expect(status("Accuracy", "")).toBe("unverifiable");
  });
});

it("maps common metric spellings", () => {
  expect(["Sensitivity", "TPR", "F1-score", "macro-avg F1", "weighted_f1", "ROC-AUC", "micro F1", "PPV"].map(canonicalMetric)).toEqual([
    "recall", "recall", "f1", "macro_f1", "weighted_f1", "auc", "accuracy", "precision",
  ]);
});

it("reads reported lines in several styles", () => {
  expect(parseReportedList("Accuracy: 0.92\nF1 = 91.8%\n# note\n\nMacro F1\t.88\nRecall (Class 1): 0.9\nnothing here")).toEqual([
    { name: "Accuracy", raw: "0.92" },
    { name: "F1", raw: "91.8%" },
    { name: "Macro F1", raw: ".88" },
    { name: "Recall (Class 1)", raw: "0.9" },
    { name: "nothing here", raw: "" },
  ]);
});
