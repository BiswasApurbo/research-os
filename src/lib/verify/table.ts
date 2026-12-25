/**
 * Metrics tables without the underlying counts.
 *
 * Little can be recomputed exactly, but much can be ruled out. Every printed
 * number is an interval, so each identity is tested as "do the intervals
 * overlap?". A failure means no unrounded values could produce the table.
 */
import { canonicalMetric, classMetrics, splitRow, type Parsed } from "./matrix";
import { compare, fmt, overlaps, parseReported, toInterval, type Interval, type Reported } from "./reported";

type Column = "precision" | "recall" | "f1" | "accuracy" | "specificity" | "support" | "tp" | "fp" | "fn" | "tn" | "auc" | "npv" | "mcc" | "kappa" | "balanced_accuracy";
export type TableRow = { label: string; kind: "class" | "macro" | "weighted" | "micro" | "accuracy"; cells: Partial<Record<Column, string>> };
export type MetricsTable = { rows: TableRow[]; columns: Column[]; ignored: string[]; perClass: boolean };

export type Finding = {
  row: string;
  check: string;
  reported: string;
  status: "consistent" | "inconsistent" | "not-checkable";
  derived: string;
  steps: string[];
};

const COUNT_COLUMNS: Record<string, Column> = {
  support: "support", n: "support", count: "support", samples: "support",
  tp: "tp", fp: "fp", fn: "fn", tn: "tn",
};

function splitTableLine(line: string): string[] {
  if (/[|&\t;,]/.test(line)) return splitRow(line);
  const wide = line.trim().split(/\s{2,}/);
  if (wide.length > 1) return wide;
  return line.trim().split(/\s+/);
}

export function parseTable(text: string): Parsed<MetricsTable> {
  const lines = text
    .split("\n")
    .filter((l) => l.trim() && !/^[\s|:+=\-]*$/.test(l) && !/^\s*\\(hline|toprule|midrule|bottomrule|begin|end)\b/.test(l));
  if (lines.length < 2) return { ok: false, error: "Paste a header row and at least one row of values." };
  const header = splitTableLine(lines[0]);
  const mapped = header.map((h): Column | null => COUNT_COLUMNS[h.toLowerCase().replace(/[^a-z]/g, "")] ?? (canonicalMetric(h) as Column | null));
  const first = mapped.findIndex((c) => c !== null);
  if (first < 0) return { ok: false, error: "No known metric in the header. Use names such as Precision, Recall, F1, Accuracy, Support, TP." };
  const columns = mapped.slice(first).filter((c): c is Column => c !== null);
  if (new Set(columns).size !== columns.length) return { ok: false, error: "The same metric appears in two columns. Paste one set of metrics at a time." };
  const width = header.length - first;
  const rows: TableRow[] = [];
  for (const [i, l] of lines.slice(1).entries()) {
    const cells = splitTableLine(l);
    // scikit-learn prints the accuracy row with one value and the total: "accuracy 0.92 100".
    if (/^accuracy$/i.test(cells[0]) && cells.length <= width) {
      const value = cells.slice(1).find((c) => parseReported(c) !== null);
      rows.push({ label: cells[0], kind: "accuracy", cells: value === undefined ? {} : { accuracy: value } });
      continue;
    }
    const lead = cells.length - width;
    if (lead < 0) return { ok: false, error: `Row ${i + 1} (“${l.trim()}”) has ${cells.length} cells but the header needs ${width}. Mark empty cells with a dash.` };
    const label = cells.slice(0, lead).join(" ").trim() || `Row ${i + 1}`;
    const values = cells.slice(lead);
    const out: TableRow["cells"] = {};
    mapped.slice(first).forEach((c, j) => {
      const v = values[j]?.replace(/\\textbf\{([^}]*)\}|\*\*(.*?)\*\*/g, "$1$2").trim();
      if (c && v && !/^(-|–|—|n\/?a|nan)$/i.test(v)) out[c] = v;
    });
    const s = label.toLowerCase();
    const kind = /\bmacro\b/.test(s) ? "macro" : /\bweighted\b/.test(s) ? "weighted" : /\bmicro\b/.test(s) ? "micro" : /^(overall )?accuracy$/.test(s) ? "accuracy" : "class";
    rows.push({ label, kind, cells: out });
  }
  return {
    ok: true,
    value: {
      rows,
      columns,
      ignored: header.filter((_, i) => i >= first && mapped[i] === null),
      perClass: columns.includes("support") || rows.some((r) => r.kind !== "class"),
    },
  };
}

const harmonic = (p: number, r: number) => (p + r <= 0 ? 0 : (2 * p * r) / (p + r));
const showInterval = (i: Interval) => `${fmt(i.lo, 5)} to ${fmt(i.hi, 5)}`;
const wholeNumber = (s: string | undefined) => {
  const t = s?.replace(/,/g, "");
  return t !== undefined && /^\d+$/.test(t) ? Number(t) : null;
};

/** Which whole counts k make k / n print as the reported value? */
export function possibleCounts(r: Reported, n: number): number[] {
  const { lo, hi } = toInterval(r);
  const out: number[] = [];
  for (let k = Math.max(0, Math.floor(lo * n) - 1); k <= Math.min(n, Math.ceil(hi * n) + 1); k++) {
    if (compare(r, k / n).verdict === "match") out.push(k);
  }
  return out;
}

function granularity(row: string, name: string, r: Reported, n: number): Finding {
  const ks = possibleCounts(r, n);
  const near = Math.max(0, Math.min(n, Math.round(r.value * n)));
  return {
    row,
    check: `${name} is reachable with ${n} examples`,
    reported: r.raw,
    status: ks.length ? "consistent" : "inconsistent",
    derived: ks.length ? (ks.length === 1 ? `exactly ${ks[0]} / ${n}` : `${ks[0]} to ${ks[ks.length - 1]} of ${n}`) : `nearest is ${near} / ${n} = ${fmt(near / n)}`,
    steps: [
      `${name} must equal a whole number of examples divided by ${n}`,
      ks.length ? `${ks[0]} / ${n} = ${fmt(ks[0] / n)}, which rounds to ${r.raw}` : `No whole number k from 0 to ${n} makes k / ${n} round to ${r.raw}`,
    ],
  };
}

export function checkTable(t: MetricsTable, identity: "single" | "averaged", sampleSize: number | null): Finding[] {
  const out: Finding[] = [];
  const classRows = t.rows.filter((r) => r.kind === "class");
  const num = (row: TableRow, c: Column) => (row.cells[c] === undefined ? null : parseReported(row.cells[c]));

  for (const row of t.rows) {
    for (const c of t.columns) {
      const raw = row.cells[c];
      if (raw === undefined) continue;
      const isCountCol = ["support", "tp", "fp", "fn", "tn"].includes(c);
      if (isCountCol ? wholeNumber(raw) === null : parseReported(raw) === null)
        out.push({ row: row.label, check: `${c} is readable`, reported: raw, status: "not-checkable", derived: "not a plain number", steps: ["Remove ± ranges and footnote marks to have this cell checked."] });
    }
  }

  for (const row of t.rows) {
    const [tp, fp, fn] = (["tp", "fp", "fn"] as const).map((c) => wholeNumber(row.cells[c]));
    const tn = wholeNumber(row.cells.tn);
    const haveCounts = tp !== null && fp !== null && fn !== null;
    if (haveCounts) {
      const m = { labels: ["neg", "pos"], counts: [[tn ?? 0, fp], [fn, tp]], total: tp + fp + fn + (tn ?? 0) };
      const k = classMetrics(m, 1);
      for (const c of ["precision", "recall", "f1", "specificity", "accuracy"] as const) {
        const r = num(row, c);
        if (!r) continue;
        if (tn === null && (c === "specificity" || c === "accuracy")) continue;
        const got = c === "accuracy" ? { value: (tp + tn!) / m.total, steps: [`Accuracy = (TP + TN) / N = (${tp} + ${tn}) / ${m.total} = ${fmt((tp + tn!) / m.total)}`] } : k[c];
        const cmp = got.value === null ? null : compare(r, got.value);
        out.push({
          row: row.label,
          check: `${c === "f1" ? "F1" : c[0].toUpperCase() + c.slice(1)} from the row’s counts`,
          reported: r.raw,
          status: cmp && cmp.verdict !== "mismatch" ? "consistent" : "inconsistent",
          derived: cmp ? `${fmt(got.value)}${cmp.verdict === "truncated" ? " (cut off, not rounded)" : ""}` : "undefined",
          steps: got.steps,
        });
      }
    }

    const p = num(row, "precision");
    const r = num(row, "recall");
    const f = num(row, "f1");
    // The harmonic identity holds for one class or a micro average, never for a macro/weighted mean.
    const holds = row.kind === "micro" || (row.kind === "class" && (t.perClass || identity === "single"));
    if (p && r && f && !haveCounts) {
      if (holds) {
        const pi = toInterval(p);
        const ri = toInterval(r);
        const iv = { lo: harmonic(Math.max(0, pi.lo), Math.max(0, ri.lo)), hi: harmonic(Math.min(1, pi.hi), Math.min(1, ri.hi)) };
        const ok = overlaps(iv, toInterval(f));
        out.push({
          row: row.label,
          check: "F1 follows from precision and recall",
          reported: f.raw,
          status: ok ? "consistent" : "inconsistent",
          derived: showInterval(iv),
          steps: [
            `F1 = 2PR / (P + R) = 2 × ${fmt(p.value, 4)} × ${fmt(r.value, 4)} / (${fmt(p.value, 4)} + ${fmt(r.value, 4)}) = ${fmt(harmonic(p.value, r.value))}`,
            `Allowing for rounding of P and R, F1 lies in ${showInterval(iv)}`,
            `Reported ${f.raw} covers ${showInterval(toInterval(f))}: ${ok ? "the ranges overlap" : "the ranges do not overlap"}`,
          ],
        });
      } else if (row.kind === "class")
        out.push({
          row: row.label,
          check: "F1 follows from precision and recall",
          reported: f.raw,
          status: "not-checkable",
          derived: "needs per-class values",
          steps: ["An averaged F1 is the mean of per-class F1 scores. It need not equal 2PR / (P + R) of the averaged P and R."],
        });
    }

    const support = wholeNumber(row.cells.support);
    if (row.kind === "class" && t.perClass && r && support && !haveCounts) out.push(granularity(row.label, "Recall", r, support));
    if (!t.perClass && sampleSize) {
      const acc = num(row, "accuracy");
      if (acc) out.push(granularity(row.label, "Accuracy", acc, sampleSize));
    }
  }

  if (!t.perClass || classRows.length < 2) return out;

  const supports = classRows.map((r) => wholeNumber(r.cells.support));
  const N = supports.every((s) => s !== null) ? supports.reduce<number>((a, b) => a + b!, 0) : null;

  for (const row of t.rows.filter((r) => r.kind === "macro" || r.kind === "weighted")) {
    for (const c of ["precision", "recall", "f1", "specificity"] as const) {
      const rep = num(row, c);
      if (!rep) continue;
      const parts = classRows.map((r) => num(r, c));
      const name = `${row.kind === "macro" ? "Macro" : "Weighted"} ${c === "f1" ? "F1" : c}`;
      if (parts.some((x) => x === null) || (row.kind === "weighted" && !N)) {
        out.push({ row: row.label, check: `${name} from the class rows`, reported: rep.raw, status: "not-checkable", derived: "a class value or support is missing", steps: [] });
        continue;
      }
      const w = row.kind === "macro" ? parts.map(() => 1 / parts.length) : supports.map((s) => s! / N!);
      const sum = (g: (x: Reported) => number) => parts.reduce((a, x, i) => a + w[i] * g(x!), 0);
      const iv = { lo: sum((x) => x.value - x.half), hi: sum((x) => x.value + x.half) };
      const ok = overlaps(iv, toInterval(rep));
      out.push({
        row: row.label,
        check: `${name} from the class rows`,
        reported: rep.raw,
        status: ok ? "consistent" : "inconsistent",
        derived: showInterval(iv),
        steps: [
          row.kind === "macro"
            ? `(${parts.map((x) => fmt(x!.value, 4)).join(" + ")}) / ${parts.length} = ${fmt(sum((x) => x.value))}`
            : `(${parts.map((x, i) => `${supports[i]}×${fmt(x!.value, 4)}`).join(" + ")}) / ${N} = ${fmt(sum((x) => x.value))}`,
          `Allowing for rounding of the class values: ${showInterval(iv)}`,
        ],
      });
    }
  }

  // In single-label classification, accuracy is the support-weighted mean of recall.
  const accRow = t.rows.find((r) => r.kind === "accuracy");
  const accRaw = accRow && (accRow.cells.accuracy ?? accRow.cells.f1 ?? accRow.cells.recall ?? accRow.cells.precision);
  const acc = accRaw ? parseReported(accRaw) : null;
  const recalls = classRows.map((r) => num(r, "recall"));
  if (accRow && acc && N && recalls.every((r) => r !== null)) {
    // Correct predictions are whole numbers, so narrow each class to its possible counts first.
    const ks = recalls.map((r, i) => possibleCounts(r!, supports[i]!));
    const exact = ks.every((k) => k.length > 0);
    const lo = exact ? ks.reduce((a, k) => a + k[0], 0) / N : recalls.reduce((a, r, i) => a + supports[i]! * toInterval(r!).lo, 0) / N;
    const hi = exact ? ks.reduce((a, k) => a + k[k.length - 1], 0) / N : recalls.reduce((a, r, i) => a + supports[i]! * toInterval(r!).hi, 0) / N;
    const ok = overlaps({ lo, hi }, toInterval(acc));
    out.push({
      row: accRow.label,
      check: "Accuracy equals support-weighted recall",
      reported: acc.raw,
      status: ok ? "consistent" : "inconsistent",
      derived: showInterval({ lo, hi }),
      steps: [
        `Correct predictions = Σ recall × support = ${recalls.map((r, i) => `${fmt(r!.value, 4)}×${supports[i]}`).join(" + ")}`,
        `Divided by ${N}, allowing for rounding: ${showInterval({ lo, hi })}`,
      ],
    });
  }
  return out;
}
