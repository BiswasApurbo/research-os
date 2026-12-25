/** Experiment entry shorthand and run comparison. Pure. */
import type { Experiment, Metric } from "./schema";
import { safeUrl } from "./text";

export type Lines<T> = { ok: true; items: T[] } | { ok: false; error: string };

const LOWER_IS_BETTER = /loss|error|\b(rmse|mse|mae|mape|wer|cer|fid|eer|fpr|fnr|brier|ece|perplexity|latency|time|memory|params|parameters|flops)\b/i;

export function defaultDirection(name: string): Metric["direction"] {
  return LOWER_IS_BETTER.test(name) ? "lower" : "higher";
}

const rows = (text: string) =>
  text
    .split("\n")
    .map((l, i) => ({ line: l.trim(), n: i + 1 }))
    .filter((l) => l.line);

function firstRepeat(names: string[]): string | null {
  const seen = new Set<string>();
  for (const n of names) {
    const k = n.toLowerCase();
    if (seen.has(k)) return n;
    seen.add(k);
  }
  return null;
}

/** "Accuracy = 0.92", with an optional "(lower)" or "(higher)" at the end. */
export function parseMetricLines(text: string): Lines<Omit<Metric, "id">> {
  const items: Omit<Metric, "id">[] = [];
  for (const { line, n } of rows(text)) {
    const m = /^(.+?)\s*[=:]\s*(\S+)\s*(?:\((lower|higher)(?: is better)?\))?$/i.exec(line);
    if (!m) return { ok: false, error: `Line ${n}: write “name = number”, for example “F1 = 0.918”.` };
    if (m[2].endsWith("%")) return { ok: false, error: `Line ${n}: write ${m[2]} as a fraction, so runs stay comparable.` };
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(m[2]) || !Number.isFinite(Number(m[2]))) return { ok: false, error: `Line ${n}: “${m[2]}” is not a number.` };
    items.push({ name: m[1].trim(), value: Number(m[2]), direction: (m[3]?.toLowerCase() as Metric["direction"]) ?? defaultDirection(m[1]) });
  }
  const twice = firstRepeat(items.map((i) => i.name));
  return twice ? { ok: false, error: `“${twice}” is listed twice. Give each metric its own name.` } : { ok: true, items };
}

export const printMetricLines = (metrics: Omit<Metric, "id">[]) =>
  metrics.map((m) => `${m.name} = ${m.value}${m.direction === defaultDirection(m.name) ? "" : ` (${m.direction})`}`).join("\n");

/** "learning rate = 0.001" */
export function parseParamLines(text: string): Lines<{ key: string; value: string }> {
  const items: { key: string; value: string }[] = [];
  for (const { line, n } of rows(text)) {
    const i = line.search(/[=:]/);
    if (i <= 0) return { ok: false, error: `Line ${n}: write “name = value”.` };
    items.push({ key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
  }
  const twice = firstRepeat(items.map((i) => i.key));
  return twice ? { ok: false, error: `“${twice}” is listed twice.` } : { ok: true, items };
}

export const printParamLines = (p: { key: string; value: string }[]) => p.map((x) => `${x.key} = ${x.value}`).join("\n");

/** "Weights | https://..." or a bare link or description. */
export function parseArtefactLines(text: string): Lines<{ label: string; url: string }> {
  const items: { label: string; url: string }[] = [];
  for (const { line, n } of rows(text)) {
    const i = line.lastIndexOf("|");
    const label = (i < 0 ? line : line.slice(0, i)).trim();
    const url = i < 0 ? (safeUrl(line) ? line : "") : line.slice(i + 1).trim();
    if (!label) return { ok: false, error: `Line ${n}: add a name before the “|”.` };
    if (url && !safeUrl(url)) return { ok: false, error: `Line ${n}: “${url}” is not a web link. Put file paths in the name instead.` };
    items.push({ label, url });
  }
  return { ok: true, items };
}

export const printArtefactLines = (a: { label: string; url: string }[]) => a.map((x) => (x.url && x.url !== x.label ? `${x.label} | ${x.url}` : x.label)).join("\n");

/* ---------- comparison ---------- */

export type MetricCell = {
  value: number | null;
  /** Difference from the baseline run; null for the baseline and for missing values. */
  delta: number | null;
  /** Relative change; null when the baseline is zero. */
  relative: number | null;
  better: boolean | null;
  best: boolean;
};
export type MetricRow = { name: string; direction: Metric["direction"]; conflict: boolean; cells: MetricCell[] };
export type SettingRow = { name: string; values: string[]; differs: boolean };

const norm = (s: string) => s.trim().toLowerCase();

/** Subtracting decimals leaves binary noise (0.92 - 0.87 = 0.050000000000000044). Strip it. */
export function cleanDifference(a: number, b: number): number {
  const d = Number((a - b).toPrecision(12));
  return Math.abs(d) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b)) ? 0 : d;
}

/** The first run is the baseline. Metrics match by name, ignoring case. */
export function compareRuns(runs: Experiment[]): { metrics: MetricRow[]; settings: SettingRow[] } {
  const names = new Map<string, string>();
  for (const r of runs) for (const m of r.metrics) if (!names.has(norm(m.name))) names.set(norm(m.name), m.name);

  const metrics = [...names].map(([key, name]): MetricRow => {
    const found = runs.map((r) => r.metrics.find((m) => norm(m.name) === key));
    const present = found.filter((m) => m !== undefined);
    const direction = present[0].direction;
    // Runs that disagree on which way is better cannot be ranked.
    const conflict = present.some((m) => m.direction !== direction);
    const values = present.map((m) => m.value);
    const top = direction === "higher" ? Math.max(...values) : Math.min(...values);
    const base = found[0]?.value ?? null;
    return {
      name,
      direction,
      conflict,
      cells: found.map((m, i) => {
        const value = m?.value ?? null;
        const delta = i === 0 || value === null || base === null ? null : cleanDifference(value, base);
        return {
          value,
          delta,
          relative: delta === null || base === null || base === 0 ? null : delta / Math.abs(base),
          better: delta === null || delta === 0 || conflict ? null : direction === "higher" ? delta > 0 : delta < 0,
          best: !conflict && present.length > 1 && value === top && values.some((v) => v !== top),
        };
      }),
    };
  });

  const setting = (name: string, get: (e: Experiment) => string): SettingRow => {
    const values = runs.map(get);
    return { name, values, differs: values.some((v) => v !== values[0]) };
  };
  const keys = new Map<string, string>();
  for (const r of runs) for (const h of r.hyperparameters) if (!keys.has(norm(h.key))) keys.set(norm(h.key), h.key);
  const settings = [
    setting("Dataset", (e) => e.dataset),
    setting("Dataset version", (e) => e.datasetVersion),
    setting("Seed", (e) => e.seed),
    ...[...keys].map(([k, name]) => setting(name, (e) => e.hyperparameters.find((h) => norm(h.key) === k)?.value ?? "")),
  ].filter((s) => s.values.some((v) => v !== ""));
  return { metrics, settings };
}

/** Up to six significant digits, no trailing zeros, no exponent for ordinary sizes. */
export function showNumber(v: number): string {
  if (v === 0) return "0";
  const a = Math.abs(v);
  return a >= 1e9 || a < 1e-5 ? v.toExponential(3) : String(Number(v.toPrecision(6)));
}
export const showSigned = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + showNumber(Math.abs(v));
