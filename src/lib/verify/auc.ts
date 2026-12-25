/** AUC from the two inputs that actually determine it. */
import type { Parsed } from "./matrix";
import { splitRow } from "./matrix";
import { fmt } from "./reported";

export type AucResult = { value: number; steps: string[]; points: { fpr: number; tpr: number }[]; note: string };

function numericRows(text: string): Parsed<{ rows: [number, number][]; header: string[] | null }> {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  let header: string[] | null = null;
  const rows: [number, number][] = [];
  for (const [i, l] of lines.entries()) {
    const cells = splitRow(l);
    const nums = cells.map((c) => (c === "" ? NaN : Number(c)));
    if (cells.length !== 2) return { ok: false, error: `Line ${i + 1} needs exactly two values: “${l}”.` };
    if (nums.some((v) => !Number.isFinite(v))) {
      if (i === 0) {
        header = cells.map((c) => c.toLowerCase());
        continue;
      }
      return { ok: false, error: `Line ${i + 1} is not two numbers: “${l}”.` };
    }
    rows.push([nums[0], nums[1]]);
  }
  return { ok: true, value: { rows, header } };
}

/** Trapezoidal area under (FPR, TPR) points. */
export function aucFromRoc(text: string): Parsed<AucResult> {
  const p = numericRows(text);
  if (!p.ok) return p;
  const swap = p.value.header !== null && /tpr|true|sens|recall/.test(p.value.header[0]);
  const pts = p.value.rows.map(([a, b]) => (swap ? { fpr: b, tpr: a } : { fpr: a, tpr: b }));
  if (pts.length === 0) return { ok: false, error: "Paste one “FPR, TPR” pair per line." };
  if (pts.some((q) => q.fpr < 0 || q.fpr > 1 || q.tpr < 0 || q.tpr > 1))
    return { ok: false, error: "Every FPR and TPR must be between 0 and 1." };
  pts.sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);
  if (pts.some((q, i) => i > 0 && q.tpr < pts[i - 1].tpr))
    return { ok: false, error: "TPR falls while FPR rises. A ROC curve never does that; check the pairs." };
  const added: string[] = [];
  if (pts[0].fpr !== 0 || pts[0].tpr !== 0) {
    pts.unshift({ fpr: 0, tpr: 0 });
    added.push("(0, 0)");
  }
  const last = pts[pts.length - 1];
  if (last.fpr !== 1 || last.tpr !== 1) {
    pts.push({ fpr: 1, tpr: 1 });
    added.push("(1, 1)");
  }
  let area = 0;
  const steps = ["Trapezoid rule: each strip = (FPR₂ − FPR₁) × (TPR₁ + TPR₂) / 2"];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const strip = ((b.fpr - a.fpr) * (a.tpr + b.tpr)) / 2;
    area += strip;
    if (pts.length <= 25) steps.push(`(${b.fpr} − ${a.fpr}) × (${a.tpr} + ${b.tpr}) / 2 = ${fmt(strip)}`);
  }
  if (pts.length > 25) steps.push(`${pts.length - 1} strips summed`);
  steps.push(`AUC = ${fmt(area)}`);
  return {
    ok: true,
    value: {
      value: area,
      steps,
      points: pts,
      note: `${added.length ? `Added the end point${added.length > 1 ? "s" : ""} ${added.join(" and ")}. ` : ""}If the points were thinned out for plotting, the true AUC can differ from this area.`,
    },
  };
}

/** Exact AUC from scores: the chance a random positive outranks a random negative, ties counting half. */
export function aucFromScores(text: string): Parsed<AucResult> {
  const p = numericRows(text);
  if (!p.ok) return p;
  const swap = p.value.header !== null && /score|prob|pred/.test(p.value.header[0]);
  const rows = p.value.rows.map(([a, b]) => (swap ? { label: b, score: a } : { label: a, score: b }));
  if (rows.some((r) => r.label !== 0 && r.label !== 1))
    return { ok: false, error: "The label must be 0 or 1, written first: “1, 0.87”. If the score comes first, add the header “score, label”." };
  const P = rows.filter((r) => r.label === 1).length;
  const N = rows.length - P;
  if (P === 0 || N === 0) return { ok: false, error: "AUC needs at least one positive and one negative example." };
  rows.sort((a, b) => a.score - b.score);
  // Rank sum with average ranks for ties, doubled so it stays a whole number.
  let doubledRankSum = 0;
  let tied = 0;
  const groups: { p: number; n: number }[] = [];
  for (let i = 0; i < rows.length; ) {
    let j = i;
    while (j < rows.length && rows[j].score === rows[i].score) j++;
    const pos = rows.slice(i, j).filter((r) => r.label === 1).length;
    doubledRankSum += pos * (i + 1 + j);
    tied += pos * (j - i - pos);
    groups.push({ p: pos, n: j - i - pos });
    i = j;
  }
  const doubledU = doubledRankSum - P * (P + 1);
  const value = doubledU / (2 * P * N);
  const points = [{ fpr: 0, tpr: 0 }];
  let tp = 0;
  let fp = 0;
  for (const g of groups.reverse()) {
    tp += g.p;
    fp += g.n;
    points.push({ fpr: fp / N, tpr: tp / P });
  }
  return {
    ok: true,
    value: {
      value,
      points,
      steps: [
        `Positives P = ${P}, negatives N = ${N}, so P × N = ${P * N} pairs`,
        `Rank sum of positives (average ranks for ties) R = ${doubledRankSum / 2}`,
        `U = R − P(P + 1)/2 = ${doubledRankSum / 2} − ${(P * (P + 1)) / 2} = ${doubledU / 2}`,
        `AUC = U / (P × N) = ${doubledU / 2} / ${P * N} = ${fmt(value)}`,
      ],
      note: tied ? `${tied} positive–negative pair${tied === 1 ? "" : "s"} share a score and count one half.` : "No positive and negative share a score.",
    },
  };
}
