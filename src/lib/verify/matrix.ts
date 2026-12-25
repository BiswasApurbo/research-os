/** Confusion matrices: parsing and every metric that follows from the counts. */
import { compare, fmt, parseReported, type Comparison } from "./reported";

export type Orientation = "actual-rows" | "predicted-rows";
/** counts[actual][predicted] */
export type Matrix = { labels: string[]; counts: number[][]; total: number };
export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export function splitRow(line: string): string[] {
  const l = line.trim().replace(/\\\\\s*$/, "").replace(/\\hline/g, "").trim();
  const by = (d: string | RegExp) => l.split(d).map((c) => c.trim());
  if (l.includes("|")) return by("|").filter((c, i, a) => c !== "" || (i > 0 && i < a.length - 1));
  if (l.includes("&")) return by("&");
  if (l.includes("\t")) return by("\t");
  if (l.includes(";")) return by(";");
  if (l.includes(",")) return by(",");
  return l.split(/\s+/);
}

const isRule = (l: string) => /^[\s|:+=\-]*$/.test(l) || /^\\(hline|toprule|midrule|bottomrule|begin|end)\b/.test(l.trim());
const isCount = (s: string) => /^\d+$/.test(s);
const isNumber = (s: string) => /^[+-]?(\d+(\.\d*)?|\.\d+)%?$/.test(s);

export function parseMatrix(text: string, orientation: Orientation): Parsed<Matrix> {
  const cleaned = text.replace(/[[\](){}]/g, (c) => (c === "]" ? "\n" : " "));
  const rows = cleaned
    .split("\n")
    .map((l) => l.trim().replace(/^,|,$/g, "").trim())
    .filter((l) => l !== "" && !isRule(l))
    .map(splitRow);
  if (rows.length < 2) return { ok: false, error: "Paste at least two rows of counts, one row per line." };

  let header: string[] | null = null;
  if (rows[0].filter((c) => c !== "").every((c) => !isNumber(c))) header = rows.shift()!;
  // Numeric class names (0 1 2) make a header look like data: catch it by its missing row label.
  else if (rows.length > 2 && rows[0].length === rows[1].length - 1 && rows.slice(1).every((r) => r.length === rows[1].length))
    header = rows.shift()!;

  const n = rows.length;
  let rowLabels: string[] | null = null;
  let body = rows;
  // Without a header, a leading number could be a count, so only text is taken as a row name.
  if (rows.every((r) => r.length === n + 1 && (header !== null || !isNumber(r[0])))) {
    rowLabels = rows.map((r) => r[0]);
    body = rows.map((r) => r.slice(1));
  }
  const badRow = body.findIndex((r) => r.length !== n);
  if (badRow >= 0)
    return {
      ok: false,
      error: `The matrix must be square: found ${n} rows but row ${badRow + 1} has ${body[badRow].length} values. Leave out totals.`,
    };
  if (n < 2) return { ok: false, error: "A confusion matrix needs at least two classes." };
  if (n > 50) return { ok: false, error: "Up to 50 classes are supported." };
  for (const [i, r] of body.entries())
    for (const [j, c] of r.entries())
      if (!isCount(c))
        return {
          ok: false,
          error: isNumber(c)
            ? `Row ${i + 1}, column ${j + 1} is “${c}”. Whole counts are needed: a normalised matrix no longer holds the class sizes, so metrics cannot be recomputed from it.`
            : `Row ${i + 1}, column ${j + 1} is “${c}”, which is not a count.`,
        };
  const raw = body.map((r) => r.map(Number));
  if (raw.flat().some((v) => !Number.isSafeInteger(v))) return { ok: false, error: "A count is too large to handle exactly." };

  const headerLabels = header ? (header.length === n + 1 ? header.slice(1) : header.length === n ? header : null) : null;
  if (header && !headerLabels)
    return { ok: false, error: `The header has ${header.length} names for ${n} classes.` };
  const labels = (rowLabels ?? headerLabels ?? raw.map((_, i) => (n === 2 ? ["Negative", "Positive"][i] : `Class ${i + 1}`))).map(
    (l, i) => l || `Class ${i + 1}`,
  );
  if (new Set(labels).size !== labels.length) return { ok: false, error: "Two classes have the same name." };
  if (rowLabels && headerLabels && rowLabels.some((l, i) => l !== headerLabels[i]) && [...rowLabels].sort().join("\0") === [...headerLabels].sort().join("\0"))
    return { ok: false, error: "Rows and columns list the classes in a different order. Put them in the same order." };

  const counts = orientation === "actual-rows" ? raw : raw.map((_, i) => raw.map((r) => r[i]));
  const total = counts.flat().reduce((a, b) => a + b, 0);
  if (total === 0) return { ok: false, error: "All counts are zero." };
  return { ok: true, value: { labels, counts, total } };
}

export type Computed = {
  /** Null means the formula divides by zero; `steps` says so. */
  value: number | null;
  steps: string[];
};

export type ClassMetrics = {
  label: string;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  support: number;
  precision: Computed;
  recall: Computed;
  specificity: Computed;
  npv: Computed;
  f1: Computed;
};

function ratio(name: string, formula: string, plug: string, num: number, den: number): Computed {
  const head = `${name} = ${formula} = ${plug} = ${num} / ${den}`;
  return den === 0
    ? { value: null, steps: [`${head}, which is undefined (division by zero)`] }
    : { value: num / den, steps: [`${head} = ${fmt(num / den)}`] };
}

export function classMetrics(m: Matrix, k: number): ClassMetrics {
  const tp = m.counts[k][k];
  const support = m.counts[k].reduce((a, b) => a + b, 0);
  const predicted = m.counts.reduce((a, r) => a + r[k], 0);
  const fn = support - tp;
  const fp = predicted - tp;
  const tn = m.total - tp - fn - fp;
  return {
    label: m.labels[k],
    tp,
    fp,
    fn,
    tn,
    support,
    precision: ratio("Precision", "TP / (TP + FP)", `${tp} / (${tp} + ${fp})`, tp, tp + fp),
    recall: ratio("Recall", "TP / (TP + FN)", `${tp} / (${tp} + ${fn})`, tp, tp + fn),
    specificity: ratio("Specificity", "TN / (TN + FP)", `${tn} / (${tn} + ${fp})`, tn, tn + fp),
    npv: ratio("NPV", "TN / (TN + FN)", `${tn} / (${tn} + ${fn})`, tn, tn + fn),
    f1: ratio("F1", "2TP / (2TP + FP + FN)", `2×${tp} / (2×${tp} + ${fp} + ${fn})`, 2 * tp, 2 * tp + fp + fn),
  };
}

export type MetricId = string;
export type NamedMetric = Computed & { id: MetricId; label: string; group: "overall" | "positive" | "macro" | "weighted" };

export type Analysis = {
  matrix: Matrix;
  classes: ClassMetrics[];
  positiveIndex: number | null;
  metrics: NamedMetric[];
  warnings: string[];
  /** Range any ROC curve through this operating point can have. Binary only. */
  aucBounds: { lo: number; hi: number; steps: string[] } | null;
};

const PER_CLASS = ["precision", "recall", "specificity", "f1"] as const;
const NAMES = { precision: "Precision", recall: "Recall", specificity: "Specificity", f1: "F1" };

function average(kind: "macro" | "weighted", metric: (typeof PER_CLASS)[number], classes: ClassMetrics[], total: number): Computed {
  const vals = classes.map((c) => c[metric].value ?? 0);
  if (kind === "macro") {
    const v = vals.reduce((a, b) => a + b, 0) / vals.length;
    return { value: v, steps: [`Macro ${NAMES[metric]} = (${vals.map((x) => fmt(x)).join(" + ")}) / ${vals.length} = ${fmt(v)}`] };
  }
  const v = classes.reduce((a, c, i) => a + c.support * vals[i], 0) / total;
  return {
    value: v,
    steps: [`Weighted ${NAMES[metric]} = (${classes.map((c, i) => `${c.support}×${fmt(vals[i])}`).join(" + ")}) / ${total} = ${fmt(v)}`],
  };
}

export function analyseMatrix(m: Matrix, positiveIndex = 1): Analysis {
  const n = m.labels.length;
  const N = m.total;
  const classes = m.labels.map((_, k) => classMetrics(m, k));
  const correct = classes.reduce((a, c) => a + c.tp, 0);
  const metrics: NamedMetric[] = [];
  const add = (id: string, label: string, group: NamedMetric["group"], c: Computed) => metrics.push({ id, label, group, ...c });

  add("accuracy", "Accuracy", "overall", ratio("Accuracy", "correct / total", `(${classes.map((c) => c.tp).join(" + ")}) / ${N}`, correct, N));

  const binary = n === 2;
  const pos = binary ? Math.min(Math.max(positiveIndex, 0), 1) : null;
  if (pos !== null) {
    const p = classes[pos];
    add("precision", "Precision", "positive", p.precision);
    add("recall", "Recall (sensitivity)", "positive", p.recall);
    add("specificity", "Specificity", "positive", p.specificity);
    add("f1", "F1", "positive", p.f1);
    add("npv", "Negative predictive value", "positive", p.npv);
  }

  const withSupport = classes.filter((c) => c.support > 0);
  const recalls = withSupport.map((c) => c.recall.value!);
  const bal = recalls.reduce((a, b) => a + b, 0) / recalls.length;
  add("balanced_accuracy", "Balanced accuracy", "overall", {
    value: bal,
    steps: [`Balanced accuracy = mean recall over classes that occur = (${recalls.map((r) => fmt(r)).join(" + ")}) / ${recalls.length} = ${fmt(bal)}`],
  });

  const predicted = m.labels.map((_, k) => m.counts.reduce((a, r) => a + r[k], 0));
  const sumTP = classes.reduce((a, c, k) => a + c.support * predicted[k], 0);
  const pe = sumTP / (N * N);
  const po = correct / N;
  add("kappa", "Cohen’s kappa", "overall", {
    value: N * N === sumTP ? null : (po - pe) / (1 - pe),
    steps: [
      `Observed agreement po = ${correct} / ${N} = ${fmt(po)}`,
      `Chance agreement pe = (${classes.map((c, k) => `${c.support}×${predicted[k]}`).join(" + ")}) / ${N}² = ${fmt(pe)}`,
      N * N === sumTP ? "Kappa = (po − pe) / (1 − pe), which is undefined because pe = 1" : `Kappa = (po − pe) / (1 − pe) = ${fmt((po - pe) / (1 - pe))}`,
    ],
  });

  const a = correct * N - sumTP;
  const b = N * N - predicted.reduce((s, p) => s + p * p, 0);
  const c = N * N - classes.reduce((s, k) => s + k.support * k.support, 0);
  add("mcc", "Matthews correlation", "overall", {
    value: b === 0 || c === 0 ? null : a / Math.sqrt(b * c),
    steps: [
      `MCC = (correct×N − Σ actualₖ×predictedₖ) / √((N² − Σ predictedₖ²)(N² − Σ actualₖ²))`,
      b === 0 || c === 0
        ? `= ${a} / √(${b} × ${c}), which is undefined (division by zero)`
        : `= ${a} / √(${b} × ${c}) = ${fmt(a / Math.sqrt(b * c))}`,
    ],
  });

  for (const kind of ["macro", "weighted"] as const)
    for (const metric of PER_CLASS)
      add(`${kind}_${metric}`, `${kind === "macro" ? "Macro" : "Weighted"} ${NAMES[metric]}`, kind, average(kind, metric, classes, N));

  const warnings: string[] = [];
  for (const k of classes) {
    if (k.support === 0) warnings.push(`“${k.label}” never occurs in the test data, so its recall is undefined.`);
    if (k.tp + k.fp === 0) warnings.push(`“${k.label}” is never predicted, so its precision is undefined.`);
  }
  if (warnings.length) warnings.push("Undefined per-class values count as 0 in macro and weighted averages (the scikit-learn default).");

  let aucBounds: Analysis["aucBounds"] = null;
  if (pos !== null && classes[pos].recall.value !== null && classes[pos].specificity.value !== null) {
    const tpr = classes[pos].recall.value!;
    const fpr = 1 - classes[pos].specificity.value!;
    const lo = tpr * (1 - fpr);
    const hi = 1 - fpr * (1 - tpr);
    aucBounds = {
      lo,
      hi,
      steps: [
        `Operating point: TPR = ${fmt(tpr)}, FPR = 1 − specificity = ${fmt(fpr)}`,
        `Lowest AUC of any rising curve through it = TPR × (1 − FPR) = ${fmt(lo)}`,
        `Highest AUC of any rising curve through it = 1 − FPR × (1 − TPR) = ${fmt(hi)}`,
      ],
    };
  }
  return { matrix: m, classes, positiveIndex: pos, metrics, warnings, aucBounds };
}

/* ---------- reported values ---------- */

const ALIASES: [RegExp, string][] = [
  [/^(acc|accuracy|overall accuracy)$/, "accuracy"],
  [/^(balanced acc|balanced accuracy|bacc|uar)$/, "balanced_accuracy"],
  [/^(p|prec|precision|ppv|positive predictive value)$/, "precision"],
  [/^(r|rec|recall|sensitivity|sens|tpr|true positive rate|recall sensitivity)$/, "recall"],
  [/^(spec|specificity|tnr|true negative rate)$/, "specificity"],
  [/^(f|f1|f1 score|f score|f measure|dice)$/, "f1"],
  [/^(npv|negative predictive value)$/, "npv"],
  [/^(mcc|matthews.*|phi)$/, "mcc"],
  [/^(kappa|cohen s? ?kappa|cohens kappa|κ)$/, "kappa"],
  [/^(auc|auroc|roc auc|auc roc|au roc|area under .*)$/, "auc"],
];

export function canonicalMetric(name: string): string | null {
  const s = name
    .toLowerCase()
    .replace(/[_\-–/().*:’']+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const avg = /\b(macro|weighted|micro)\b/.exec(s)?.[1];
  const bare = s.replace(/\b(macro|weighted|micro|avg|average|averaged)\b/g, " ").replace(/\s+/g, " ").trim();
  const id = ALIASES.find(([re]) => re.test(bare))?.[1];
  if (!id) return null;
  if (!avg) return id;
  // In single-label classification every micro average equals accuracy, except specificity.
  if (avg === "micro") return ["precision", "recall", "f1"].includes(id) ? "accuracy" : null;
  return ["precision", "recall", "specificity", "f1"].includes(id) ? `${avg}_${id}` : null;
}

export type Check = {
  name: string;
  raw: string;
  status: "match" | "truncated" | "mismatch" | "alternative" | "unverifiable";
  comparison: Comparison | null;
  recomputed: number | null;
  steps: string[];
  message: string;
};

/** Read "Accuracy: 0.92" lines. Blank lines and # comments are ignored. */
export function parseReportedList(text: string): { name: string; raw: string }[] {
  return text
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const m = /^(.*?)\s*(?:[:=\t|,]|\s)\s*([+\-−–]?(?:\d+(?:\.\d*)?|\.\d+)\s*\\?%?)\s*$/.exec(l);
      return m && m[1].trim() ? { name: m[1].replace(/[:=|,]\s*$/, "").trim(), raw: m[2].trim() } : { name: l, raw: "" };
    });
}

const VERDICT_TEXT = {
  match: "Reconciles: the recomputed value rounds to the reported one.",
  truncated: "The digits were cut off rather than rounded.",
  mismatch: "Does not reconcile with these counts.",
};

export function checkReported(an: Analysis, name: string, raw: string): Check {
  const fail = (message: string, steps: string[] = []): Check => ({
    name,
    raw,
    status: "unverifiable",
    comparison: null,
    recomputed: null,
    steps,
    message,
  });
  const r = parseReported(raw);
  if (!r) return fail(raw ? `“${raw}” is not a number this metric can take.` : "No number was found on this line.");

  // "Recall (Cat)" or "Cat recall" addresses one class.
  const cls = an.classes.findIndex((c) => {
    const l = c.label.toLowerCase();
    const s = name.toLowerCase();
    return s.includes(`(${l})`) || s.startsWith(`${l} `) || s.endsWith(` ${l}`);
  });
  const stripped = cls >= 0 ? name.replace(new RegExp(an.classes[cls].label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ") : name;
  let id = canonicalMetric(name);
  const perClass = cls >= 0 && id === null;
  if (perClass) id = canonicalMetric(stripped);
  if (!id) return fail("This metric is not recognised, so it was not checked.");

  if (id === "auc") {
    if (!an.aucBounds) return fail("AUC needs the model’s scores or its ROC points; a confusion matrix holds only one threshold.");
    const { lo, hi, steps } = an.aucBounds;
    const possible = r.value + r.half >= lo - EPS_AUC && r.value - r.half <= hi + EPS_AUC;
    return possible
      ? fail(`AUC cannot be recomputed from one threshold. The reported value is possible: it lies within ${fmt(lo, 4)} to ${fmt(hi, 4)}.`, steps)
      : {
          name,
          raw,
          status: "mismatch",
          comparison: null,
          recomputed: null,
          steps,
          message: `Impossible for this matrix: any ROC curve through its operating point has an AUC between ${fmt(lo, 4)} and ${fmt(hi, 4)}.`,
        };
  }

  let target: Computed | undefined;
  if (perClass) {
    const c = an.classes[cls];
    target = id in c && typeof c[id as "f1"] === "object" ? c[id as "f1"] : undefined;
  } else {
    target = an.metrics.find((m) => m.id === id);
    // Multi-class papers often print bare "Precision": assume macro, then try the others.
    if (!target && an.positiveIndex === null) {
      if (id === "npv") return fail("Negative predictive value needs one class; name it, for example “NPV (Class 1)”.");
      target = an.metrics.find((m) => m.id === `macro_${id}`);
    }
  }
  if (!target) return fail("This metric cannot be derived for one class.");
  if (target.value === null) return fail("The recomputed value is undefined (division by zero), so no number can be right.", target.steps);

  const comparison = compare(r, target.value);
  const result: Check = {
    name,
    raw,
    status: comparison.verdict,
    comparison,
    recomputed: target.value,
    steps: target.steps,
    message: VERDICT_TEXT[comparison.verdict],
  };
  if (comparison.verdict !== "mismatch" || perClass) return result;

  // Before calling it an error, see whether another common convention explains it.
  const base = id.replace(/^(macro|weighted)_/, "");
  const others: { label: string; value: number | null; steps: string[] }[] = an.metrics
    .filter((m) => m.id !== id && (m.id === base || m.id === `macro_${base}` || m.id === `weighted_${base}`))
    .map((m) => ({ label: m.label, value: m.value, steps: m.steps }));
  if (an.positiveIndex !== null && ["precision", "recall", "specificity", "f1", "npv"].includes(base)) {
    const other = an.classes[1 - an.positiveIndex];
    others.push({ label: `${base === "f1" ? "F1" : base} with “${other.label}” as the positive class`, ...other[base as "f1"] });
  }
  if (base === "f1") {
    const mp = an.metrics.find((m) => m.id === "macro_precision")!.value!;
    const mr = an.metrics.find((m) => m.id === "macro_recall")!.value!;
    if (mp + mr > 0) {
      const v = (2 * mp * mr) / (mp + mr);
      others.push({ label: "F1 computed from macro precision and macro recall", value: v, steps: [`2 × ${fmt(mp)} × ${fmt(mr)} / (${fmt(mp)} + ${fmt(mr)}) = ${fmt(v)}`] });
    }
  }
  const alt = others.find((o) => o.value !== null && compare(r, o.value).verdict === "match");
  if (!alt) return result;
  return {
    ...result,
    status: "alternative",
    steps: [...result.steps, `Alternative: ${alt.steps.join("; ")}`],
    message: `Does not match as named, but it equals ${alt.label}. State which one is reported.`,
  };
}
const EPS_AUC = 1e-9;
