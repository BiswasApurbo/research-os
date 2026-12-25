import { escapeMarkdownCell as cell } from "../text";
import { evaluate, overall, type Input } from "./index";
import type { Check } from "./matrix";
import { fmt } from "./reported";

const STATUS: Record<Check["status"], string> = {
  match: "Reconciles",
  truncated: "Truncated, not rounded",
  mismatch: "DOES NOT RECONCILE",
  alternative: "Matches another convention",
  unverifiable: "Not checked",
};
const FINDING = { consistent: "Consistent", inconsistent: "INCONSISTENT", "not-checkable": "Not checkable" };

const table = (head: string[], rows: string[][]) =>
  [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.map(cell).join(" | ")} |`)].join("\n");
const steps = (s: string[]) => s.map((x) => `- ${x}`).join("\n");

/** A Markdown report containing the input, every verdict, and the arithmetic behind it. */
export function verificationReport(title: string, input: Input, now: number, notes = ""): string {
  const o = evaluate(input);
  const out: string[] = [`# Verification report: ${title.replace(/\s+/g, " ").trim() || "Untitled"}`, `Generated ${new Date(now).toISOString().slice(0, 16).replace("T", " ")} UTC by Research OS.`];
  if (o.kind === "error") return [...out, `**The input could not be read.** ${o.error}`, "## Input", "```", input.text, "```"].join("\n\n") + "\n";
  out.push(`**Verdict: ${overall(o).label}.** Reconciled ${o.tally.ok}, to clarify ${o.tally.attention}, not reconciled ${o.tally.failed}, not checked ${o.tally.unchecked}.`);
  if (notes.trim()) out.push("## Notes", notes.trim());

  if (o.kind === "matrix") {
    const a = o.analysis;
    out.push(
      "## Confusion matrix",
      "Rows are actual classes, columns are predicted classes.",
      table(["", ...a.matrix.labels, "Total"], a.matrix.counts.map((r, i) => [a.matrix.labels[i], ...r.map(String), String(a.classes[i].support)])),
      `Total examples: ${a.matrix.total}.${a.positiveIndex !== null ? ` Positive class: ${a.matrix.labels[a.positiveIndex]}.` : ""}`,
    );
    if (o.checks.length)
      out.push(
        "## Reported against recomputed",
        table(["Metric", "Reported", "Recomputed", "Verdict", "Detail"], o.checks.map((c) => [c.name, c.raw || "-", c.recomputed === null ? "not derivable" : fmt(c.recomputed), STATUS[c.status], c.message])),
      );
    if (a.warnings.length) out.push("## Warnings", steps(a.warnings));
    out.push("## Recomputed metrics", ...a.metrics.flatMap((m) => [`### ${m.label}: ${fmt(m.value)}`, steps(m.steps)]));
    out.push(
      "## Per class",
      table(
        ["Class", "TP", "FP", "FN", "TN", "Precision", "Recall", "Specificity", "F1"],
        a.classes.map((c) => [c.label, c.tp, c.fp, c.fn, c.tn, ...[c.precision, c.recall, c.specificity, c.f1].map((x) => fmt(x.value))].map(String)),
      ),
    );
    if (a.aucBounds) out.push("## AUC", "A confusion matrix holds one threshold, so AUC cannot be recomputed from it. It can only be bounded:", steps(a.aucBounds.steps));
  } else if (o.kind === "table") {
    const cols = o.table.columns;
    out.push("## Table as read", table(["Row", ...cols], o.table.rows.map((r) => [r.label, ...cols.map((c) => r.cells[c] ?? "-")])));
    if (o.table.ignored.length) out.push(`Columns not recognised and not checked: ${o.table.ignored.join(", ")}.`);
    out.push(
      "## Consistency checks",
      ...(o.findings.length
        ? o.findings.flatMap((f) => [`### ${f.row}: ${f.check}`, `${FINDING[f.status]}. Reported ${f.reported}; derived ${f.derived}.`, ...(f.steps.length ? [steps(f.steps)] : [])])
        : ["No check applies to these columns."]),
      "Consistent means the printed numbers can all be true together. It does not prove they are.",
    );
  } else {
    if (o.check) out.push("## Reported against recomputed", table(["Metric", "Reported", "Recomputed", "Verdict"], [["AUC", o.check.raw, fmt(o.result.value), STATUS[o.check.status]]]));
    out.push("## Arithmetic", steps(o.result.steps), o.result.note, "## Input", "```", input.text.trim(), "```");
  }
  out.push(
    "## Method",
    "A reported value reconciles when the recomputed value rounds to it at the decimals printed, so the tolerance is half of the last printed digit. An exact tie is accepted in either direction.",
  );
  return out.join("\n\n") + "\n";
}
