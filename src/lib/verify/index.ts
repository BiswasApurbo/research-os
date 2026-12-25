import type { Verification } from "../schema";
import { aucFromRoc, aucFromScores, type AucResult } from "./auc";
import { analyseMatrix, checkReported, parseMatrix, parseReportedList, type Analysis, type Check } from "./matrix";
import { compare, parseReported } from "./reported";
import { checkTable, parseTable, type Finding, type MetricsTable } from "./table";

export type Input = Verification["input"];
export type Tally = { ok: number; attention: number; failed: number; unchecked: number };
export type Outcome =
  | { kind: "error"; error: string }
  | { kind: "matrix"; analysis: Analysis; checks: Check[]; tally: Tally }
  | { kind: "table"; table: MetricsTable; findings: Finding[]; tally: Tally }
  | { kind: "auc"; result: AucResult; check: Check | null; tally: Tally };

function tallyChecks(checks: Check[]): Tally {
  const n = (...s: Check["status"][]) => checks.filter((c) => s.includes(c.status)).length;
  return { ok: n("match"), attention: n("truncated", "alternative"), failed: n("mismatch"), unchecked: n("unverifiable") };
}

/** Recompute a verification from its raw input. Verdicts are never stored, so they can never go stale. */
export function evaluate(input: Input): Outcome {
  if (input.mode === "matrix") {
    const m = parseMatrix(input.text, input.orientation);
    if (!m.ok) return { kind: "error", error: m.error };
    const analysis = analyseMatrix(m.value, input.positiveIndex);
    const checks = parseReportedList(input.reported).map((r) => checkReported(analysis, r.name, r.raw));
    return { kind: "matrix", analysis, checks, tally: tallyChecks(checks) };
  }
  if (input.mode === "table") {
    const t = parseTable(input.text);
    if (!t.ok) return { kind: "error", error: t.error };
    const size = input.sampleSize.trim();
    if (size && !/^[1-9]\d{0,8}$/.test(size)) return { kind: "error", error: "Test-set size must be a whole number above zero." };
    const findings = checkTable(t.value, input.identity, size ? Number(size) : null);
    const n = (s: Finding["status"]) => findings.filter((f) => f.status === s).length;
    return {
      kind: "table",
      table: t.value,
      findings,
      tally: { ok: n("consistent"), attention: 0, failed: n("inconsistent"), unchecked: n("not-checkable") },
    };
  }
  const r = input.kind === "roc" ? aucFromRoc(input.text) : aucFromScores(input.text);
  if (!r.ok) return { kind: "error", error: r.error };
  let check: Check | null = null;
  if (input.reported.trim()) {
    const rep = parseReported(input.reported);
    const c = rep && compare(rep, r.value.value);
    check = {
      name: "AUC",
      raw: input.reported.trim(),
      status: c ? c.verdict : "unverifiable",
      comparison: c,
      recomputed: r.value.value,
      steps: r.value.steps,
      message: !c
        ? `“${input.reported.trim()}” is not a number AUC can take.`
        : c.verdict === "match"
          ? "Reconciles: the recomputed value rounds to the reported one."
          : c.verdict === "truncated"
            ? "The digits were cut off rather than rounded."
            : "Does not reconcile with this input.",
    };
  }
  return { kind: "auc", result: r.value, check, tally: tallyChecks(check ? [check] : []) };
}

export type Overall = { tone: "ok" | "warn" | "bad" | "neutral"; label: string };

export function overall(o: Outcome): Overall {
  if (o.kind === "error") return { tone: "bad", label: "Cannot be read" };
  const { ok, attention, failed } = o.tally;
  if (failed) return { tone: "bad", label: `${failed} ${failed === 1 ? "value does" : "values do"} not reconcile` };
  if (attention) return { tone: "warn", label: `${attention} to clarify` };
  if (ok) return { tone: "ok", label: "All checked values reconcile" };
  return { tone: "neutral", label: "Nothing reported to check" };
}
