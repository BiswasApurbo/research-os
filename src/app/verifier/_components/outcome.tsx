import type { ReactNode } from "react";
import { Badge, Notice, Panel, cx, type Tone } from "@/components/ui";
import { overall, type Outcome } from "@/lib/verify";
import type { Check, Computed } from "@/lib/verify/matrix";
import { fmt } from "@/lib/verify/reported";

const STATUS: Record<Check["status"], { tone: Tone; label: string }> = {
  match: { tone: "ok", label: "Reconciles" },
  truncated: { tone: "warn", label: "Truncated" },
  mismatch: { tone: "bad", label: "Does not reconcile" },
  alternative: { tone: "warn", label: "Other convention" },
  unverifiable: { tone: "neutral", label: "Not checked" },
};
const FINDING = {
  consistent: { tone: "ok", label: "Consistent" },
  inconsistent: { tone: "bad", label: "Inconsistent" },
  "not-checkable": { tone: "neutral", label: "Not checkable" },
} as const;

function Steps({ steps, label = "Show arithmetic", open }: { steps: string[]; label?: string; open?: boolean }) {
  if (!steps.length) return null;
  return (
    <details open={open} className="mt-1">
      <summary className="inline-block py-1 text-sm text-accent">{label}</summary>
      <ol className="mt-1 space-y-1 border-l border-line-strong/50 pl-3 font-mono text-xs leading-5 break-words">
        {steps.map((s, i) => <li key={i}>{s}</li>)}
      </ol>
    </details>
  );
}

function Row({ badge, title, reported, right, children }: { badge: ReactNode; title: string; reported: string; right: [string, string]; children?: ReactNode }) {
  return (
    <li className="px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="font-medium break-words">{title}</h3>
        {badge}
      </div>
      <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
        <div className="flex gap-2"><dt className="text-soft">Reported</dt><dd className="font-mono">{reported || "none"}</dd></div>
        <div className="flex gap-2"><dt className="text-soft">{right[0]}</dt><dd className="font-mono break-words">{right[1]}</dd></div>
      </dl>
      {children}
    </li>
  );
}

function Checks({ checks }: { checks: Check[] }) {
  return (
    <Panel title="Reported against recomputed" flush>
      <ul className="divide-y divide-line">
        {checks.map((c, i) => (
          <Row key={i} title={c.name} reported={c.raw} badge={<Badge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Badge>} right={["Recomputed", c.recomputed === null ? "not derivable" : fmt(c.recomputed)]}>
            <p className="mt-1 text-soft">
              {c.message}
              {c.comparison && c.status !== "match" && ` At this precision it should read ${c.comparison.expected}.`}
            </p>
            <Steps steps={c.steps} open={c.status === "mismatch"} />
          </Row>
        ))}
      </ul>
    </Panel>
  );
}

function RocCurve({ points, auc }: { points: { fpr: number; tpr: number }[]; auc: number }) {
  const S = 220;
  const x = (v: number) => 34 + v * S;
  const y = (v: number) => 10 + (1 - v) * S;
  return (
    <svg viewBox={`0 0 ${S + 48} ${S + 44}`} className="w-full max-w-sm" role="img" aria-label={`ROC curve with ${points.length} points and an area of ${auc.toFixed(3)}`}>
      {[0, 0.5, 1].map((t) => (
        <g key={t} className="fill-soft text-[10px]">
          <line x1={x(0)} x2={x(1)} y1={y(t)} y2={y(t)} className="stroke-line" />
          <text x={x(0) - 6} y={y(t) + 3} textAnchor="end">{t}</text>
          <text x={x(t)} y={y(0) + 14} textAnchor="middle">{t}</text>
        </g>
      ))}
      <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} className="stroke-line-strong" strokeDasharray="3 4" />
      <polyline points={points.map((p) => `${x(p.fpr)},${y(p.tpr)}`).join(" ")} fill="none" className="stroke-series-1" strokeWidth={2} strokeLinejoin="round" />
      {points.length <= 25 && points.map((p, i) => (
        <circle key={i} cx={x(p.fpr)} cy={y(p.tpr)} r={4} className="fill-series-1 stroke-surface" strokeWidth={2}><title>{`FPR ${fmt(p.fpr, 3)}, TPR ${fmt(p.tpr, 3)}`}</title></circle>
      ))}
      <text x={x(0.5)} y={S + 40} textAnchor="middle" className="fill-soft text-[11px]">False positive rate</text>
      <text transform={`translate(9 ${y(0.5)}) rotate(-90)`} textAnchor="middle" className="fill-soft text-[11px]">True positive rate</text>
    </svg>
  );
}

const cell = "px-3 py-2 text-right font-mono tabular-nums";
const head = "px-3 py-2 text-right font-medium";
const value = (c: Computed) => (c.value === null ? <span className="text-soft">undefined</span> : fmt(c.value, 4));

export function OutcomeView({ outcome: o }: { outcome: Outcome }) {
  if (o.kind === "error") return <Notice tone="bad" live>{o.error}</Notice>;
  const verdict = overall(o);
  const banner = (
    <div className={cx("rounded-lg border p-4", { ok: "border-ok/50", warn: "border-warn/50", bad: "border-bad/60", neutral: "border-line" }[verdict.tone])} aria-live="polite">
      <p className="text-lg font-semibold">{verdict.label}</p>
      <p className="text-sm text-soft">{o.tally.ok} reconcile, {o.tally.attention} to clarify, {o.tally.failed} do not reconcile, {o.tally.unchecked} not checked</p>
    </div>
  );

  if (o.kind === "table")
    return (
      <div className="space-y-4">
        {banner}
        {o.table.ignored.length > 0 && <Notice tone="warn">Not recognised, so not checked: {o.table.ignored.join(", ")}.</Notice>}
        <Panel title="Consistency checks" flush>
          {o.findings.length === 0 && <p className="p-4 text-sm text-soft">No check applies to these columns. Precision, recall and F1 together, or a support column, make checks possible.</p>}
          <ul className="divide-y divide-line">
            {o.findings.map((f, i) => (
              <Row key={i} title={`${f.row}: ${f.check}`} reported={f.reported} right={["Derived", f.derived]} badge={<Badge tone={FINDING[f.status].tone}>{FINDING[f.status].label}</Badge>}>
                <Steps steps={f.steps} open={f.status === "inconsistent"} />
              </Row>
            ))}
          </ul>
        </Panel>
        <p className="text-sm text-soft">Consistent means the printed numbers can all be true together. It does not prove that they are.</p>
      </div>
    );

  if (o.kind === "auc")
    return (
      <div className="space-y-4">
        {o.check && banner}
        {o.check && <Checks checks={[o.check]} />}
        <Panel title={`AUC = ${fmt(o.result.value)}`}>
          <RocCurve points={o.result.points} auc={o.result.value} />
          <p className="mt-2 text-sm text-soft">{o.result.note}</p>
          <Steps steps={o.result.steps} open />
        </Panel>
      </div>
    );

  const a = o.analysis;
  const max = Math.max(...a.matrix.counts.flat());
  return (
    <div className="space-y-4">
      {o.checks.length > 0 && banner}
      {a.warnings.length > 0 && <Notice tone="warn"><ul className="space-y-1">{a.warnings.map((w) => <li key={w}>{w}</li>)}</ul></Notice>}
      {o.checks.length > 0 && <Checks checks={o.checks} />}

      <Panel title="Matrix as read" flush>
        <div className="overflow-x-auto p-4" tabIndex={0} role="region" aria-label="Confusion matrix">
          <table className="text-sm">
            <caption className="mb-2 text-left text-soft">Rows are actual classes, columns are predicted classes. {a.matrix.total} examples.{a.positiveIndex !== null && ` Positive class: ${a.matrix.labels[a.positiveIndex]}.`}</caption>
            <thead><tr><td />{a.matrix.labels.map((l) => <th key={l} scope="col" className={head}>{l}</th>)}<th scope="col" className={cx(head, "text-soft")}>Total</th></tr></thead>
            <tbody>
              {a.matrix.counts.map((r, i) => (
                <tr key={i}>
                  <th scope="row" className="px-3 py-2 text-left font-medium">{a.matrix.labels[i]}</th>
                  {r.map((v, j) => (
                    <td key={j} className={cx(cell, "border border-surface")} style={{ background: `color-mix(in oklab, var(--color-series-1) ${Math.round((v / max) * 55)}%, var(--color-raised))` }}>{v}</td>
                  ))}
                  <td className={cx(cell, "text-soft")}>{a.classes[i].support}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Every metric, with its arithmetic" flush>
        <ul className="divide-y divide-line">
          {a.metrics.map((m) => (
            <li key={m.id} className="px-4 py-2 text-sm">
              <p className="flex justify-between gap-4"><span>{m.label}</span><span className="font-mono tabular-nums">{fmt(m.value)}</span></p>
              <Steps steps={m.steps} />
            </li>
          ))}
          <li className="px-4 py-2 text-sm">
            <p className="flex justify-between gap-4"><span>AUC</span><span className="text-right">{a.aucBounds ? <>between <span className="font-mono">{fmt(a.aucBounds.lo, 4)}</span> and <span className="font-mono">{fmt(a.aucBounds.hi, 4)}</span></> : "not derivable"}</span></p>
            <p className="text-soft">A confusion matrix holds one threshold, so AUC itself needs the scores or ROC points.</p>
            {a.aucBounds && <Steps steps={a.aucBounds.steps} />}
          </li>
        </ul>
      </Panel>

      <Panel title="Per class" flush>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Metrics per class">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line"><th scope="col" className="px-3 py-2 text-left font-medium">Class</th>{["TP", "FP", "FN", "TN", "Precision", "Recall", "Specificity", "F1"].map((h) => <th key={h} scope="col" className={head}>{h}</th>)}</tr></thead>
            <tbody>
              {a.classes.map((c) => (
                <tr key={c.label} className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-medium">{c.label}</th>
                  {[c.tp, c.fp, c.fn, c.tn].map((v, i) => <td key={i} className={cell}>{v}</td>)}
                  {[c.precision, c.recall, c.specificity, c.f1].map((v, i) => <td key={i} className={cell}>{value(v)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
