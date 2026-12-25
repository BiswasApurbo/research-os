/** Trace a claim in a manuscript to the record that supports it, and re-check its number. */
import type { Claim, Data } from "./schema";
import { evaluate, overall } from "./verify";
import { compare, parseReported } from "./verify/reported";
import { canonicalMetric } from "./verify/matrix";

export type ClaimStatus = {
  tone: "ok" | "warn" | "bad" | "neutral";
  label: string;
  detail: string;
};

export function traceClaim(claim: Claim, data: Data): ClaimStatus {
  const s = claim.source;
  if (s.kind === "none") return { tone: "bad", label: "No source", detail: "Nothing in this workspace supports the claim yet." };
  if (s.kind === "citation") {
    const c = data.citations.find((x) => x.id === s.citationId);
    if (!c) return { tone: "bad", label: "No source", detail: "The cited record is missing." };
    return { tone: "neutral", label: "Cited", detail: `Rests on ${c.key}. The number itself is not checked here.` };
  }
  if (s.kind === "verification") {
    const v = data.verifications.find((x) => x.id === s.verificationId);
    if (!v) return { tone: "bad", label: "No source", detail: "The verification is missing." };
    const o = overall(evaluate(v.input));
    return {
      tone: o.tone === "neutral" ? "warn" : o.tone,
      label: o.tone === "ok" ? "Verified" : o.tone === "bad" ? "Verification fails" : "Verification incomplete",
      detail: `${v.title}: ${o.label}.`,
    };
  }
  const e = data.experiments.find((x) => x.id === s.experimentId);
  const m = e?.metrics.find((x) => x.name === s.metric);
  if (!e) return { tone: "bad", label: "No source", detail: "The experiment is missing." };
  if (!m) return { tone: "bad", label: "Metric missing", detail: `${e.name} has no metric called “${s.metric}”.` };
  const shown = Number(m.value.toPrecision(8));
  if (!claim.reported.trim()) return { tone: "warn", label: "No number to check", detail: `Linked to ${m.name} = ${shown} in ${e.name}.` };
  // Percent-style reading only makes sense for metrics logged on the 0-1 scale.
  const unit = Math.abs(m.value) <= 1 && canonicalMetric(m.name) !== null;
  const r = parseReported(claim.reported, unit ? "unit" : "free");
  if (!r) return { tone: "warn", label: "Unreadable number", detail: `“${claim.reported}” is not a plain number.` };
  const value = !unit && r.percent ? m.value / 100 : m.value;
  const c = compare(r, value);
  if (c.verdict === "match") return { tone: "ok", label: "Traced", detail: `${m.name} = ${shown} in ${e.name}, which rounds to ${r.raw}.` };
  if (c.verdict === "truncated")
    return { tone: "warn", label: "Truncated", detail: `${e.name} logged ${shown}; rounded, that is ${c.expected}, not ${r.raw}.` };
  return { tone: "bad", label: "Does not match source", detail: `${e.name} logged ${m.name} = ${shown}; the manuscript says ${r.raw}.` };
}
