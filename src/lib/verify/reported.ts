/**
 * Reading reported numbers.
 *
 * A printed "0.92" does not mean 0.92 exactly; it means "something that rounds
 * to 0.92", i.e. 0.915 to 0.925. So a reported value is kept as an interval
 * whose half-width comes from the number of decimals printed.
 */
export type Reported = {
  raw: string;
  /** On the metric's natural scale: 92.4% is 0.924. */
  value: number;
  /** Half of the last printed digit, on the same scale. */
  half: number;
  decimals: number;
  percent: boolean;
};

/** Absorbs binary floating-point noise only; far below any printable digit. */
export const EPS = 1e-9;

/**
 * `unit` metrics live in [-1, 1], so a bare "92.4" can only be a percentage.
 * `free` numbers (loss, runtime) are taken as written.
 */
export function parseReported(input: string, scale: "unit" | "free" = "unit"): Reported | null {
  const raw = input.trim();
  const m = /^([+\-−–]?)(\d+(?:\.\d*)?|\.\d+)\s*(\\?%)?$/.exec(raw);
  if (!m) return null;
  const digits = m[2];
  const decimals = digits.includes(".") ? digits.length - digits.indexOf(".") - 1 : 0;
  const n = Number(digits) * (m[1] && m[1] !== "+" ? -1 : 1);
  if (!Number.isFinite(n)) return null;
  const percent = Boolean(m[3]) || (scale === "unit" && Math.abs(n) > 1);
  if (scale === "unit" && Math.abs(n) > 100) return null;
  const k = percent ? 100 : 1;
  return { raw, value: n / k, half: (0.5 * 10 ** -decimals) / k, decimals, percent };
}

export type Verdict = "match" | "truncated" | "mismatch";

export type Comparison = {
  verdict: Verdict;
  /** reported minus recomputed */
  difference: number;
  tolerance: number;
  /** The recomputed value printed the way the reported one was. */
  expected: string;
};

/** Format a value with the same scale and decimals as a reported number. */
export function printLike(value: number, r: Reported): string {
  const v = roundHalfUp(value * (r.percent ? 100 : 1), r.decimals);
  return `${v.toFixed(r.decimals)}${/%$/.test(r.raw) ? "%" : ""}`;
}

function roundHalfUp(v: number, decimals: number): number {
  const f = 10 ** decimals;
  const out = (Math.sign(v) * Math.floor(Math.abs(v) * f + 0.5 + EPS)) / f;
  return out === 0 ? 0 : out;
}

/**
 * Compare a reported number with a recomputed one.
 *
 * match:     the recomputed value rounds to what was printed. An exact tie
 *            (0.925 printed as 0.92 or 0.93) matches either way.
 * truncated: extra digits were cut off instead of rounded. Not an error in the
 *            result, but worth fixing.
 * mismatch:  no rounding convention connects the two.
 */
export function compare(r: Reported, recomputed: number): Comparison {
  const tolerance = r.half;
  const difference = r.value - recomputed;
  const cut = Math.abs(recomputed) - Math.abs(r.value);
  const sameSide = Math.sign(recomputed) === Math.sign(r.value) || r.value === 0;
  const verdict: Verdict =
    Math.abs(difference) <= tolerance + EPS
      ? "match"
      : sameSide && cut >= 0 && cut < 2 * r.half - EPS
        ? "truncated"
        : "mismatch";
  return { verdict, difference, tolerance, expected: printLike(recomputed, r) };
}

export type Interval = { lo: number; hi: number };
export const toInterval = (r: Reported): Interval => ({ lo: r.value - r.half, hi: r.value + r.half });
export const overlaps = (a: Interval, b: Interval) => a.lo <= b.hi + EPS && b.lo <= a.hi + EPS;

export function fmt(v: number | null, digits = 6): string {
  return v === null ? "undefined" : (Object.is(v, -0) ? 0 : v).toFixed(digits);
}
