"use client";
import { useState } from "react";
import { Field, cx } from "@/components/ui";
import { showNumber, type MetricRow } from "@/lib/experiments";
import type { Experiment } from "@/lib/schema";
import { daysBetween, formatDate } from "@/lib/time";

/** One fixed colour per run slot, in an order checked for colour-blind separation. */
export const RUN_COLOR = ["bg-series-1", "bg-series-2", "bg-series-3", "bg-series-4"];

/** One small chart per metric, because metrics do not share a scale. Bars start at zero. */
export function MetricBars({ rows, names }: { rows: MetricRow[]; names: string[] }) {
  return (
    <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      {rows.map((r) => {
        const values = r.cells.map((c) => c.value);
        const max = Math.max(0, ...values.filter((v) => v !== null));
        const min = Math.min(0, ...values.filter((v) => v !== null));
        const span = max - min || 1;
        const zero = (-min / span) * 100;
        return (
          <figure key={r.name}>
            <figcaption className="mb-2 text-sm font-medium">{r.name} <span className="font-normal text-soft">({r.conflict ? "runs disagree on direction" : `${r.direction} is better`})</span></figcaption>
            <ul className="space-y-1.5">
              {r.cells.map((c, i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-2 text-xs" title={`${names[i]}: ${c.value === null ? "not recorded" : c.value}`}>
                  <div className="relative h-4 border-l border-line-strong/50" style={zero ? { borderLeftColor: "transparent" } : undefined}>
                    {zero > 0 && <span className="absolute inset-y-0 border-l border-line-strong/70" style={{ left: `${zero}%` }} />}
                    {c.value !== null && (
                      <span className={cx("absolute inset-y-0.5", c.value < 0 ? "rounded-l" : "rounded-r", RUN_COLOR[i])} style={{ left: `${c.value < 0 ? zero - (-c.value / span) * 100 : zero}%`, width: `${(Math.abs(c.value) / span) * 100}%` }} />
                    )}
                  </div>
                  <span className={cx("text-right font-mono tabular-nums", c.value === null && "text-soft")}>{c.value === null ? "none" : showNumber(c.value)}</span>
                </li>
              ))}
            </ul>
          </figure>
        );
      })}
    </div>
  );
}

function ticks(lo: number, hi: number): number[] {
  const raw = (hi - lo) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k++) out.push(Number((k * step).toPrecision(10)));
  return out;
}

/** A metric over time. Points only: separate runs are not a continuous series. */
export function MetricOverTime({ experiments }: { experiments: Experiment[] }) {
  const names = new Map<string, { label: string; count: number }>();
  for (const e of experiments)
    for (const m of e.metrics) {
      const k = m.name.trim().toLowerCase();
      names.set(k, { label: names.get(k)?.label ?? m.name, count: (names.get(k)?.count ?? 0) + 1 });
    }
  const options = [...names].filter(([, v]) => v.count > 1);
  const [picked, setPicked] = useState("");
  const [hover, setHover] = useState<string | null>(null);
  const key = options.some(([k]) => k === picked) ? picked : options[0]?.[0];
  if (!key) return <p className="text-sm text-soft">Log the same metric in two or more runs to see how it changes.</p>;

  const pts = experiments
    .flatMap((e) => e.metrics.filter((m) => m.name.trim().toLowerCase() === key).map((m) => ({ id: e.id, name: e.name, date: e.date, value: m.value })))
    .sort((a, b) => a.date.localeCompare(b.date));
  const first = pts[0].date;
  const span = Math.max(1, daysBetween(first, pts[pts.length - 1].date));
  const vs = pts.map((p) => p.value);
  const pad = (Math.max(...vs) - Math.min(...vs)) * 0.15 || Math.abs(vs[0]) * 0.1 || 1;
  const lo = Math.min(...vs) - pad;
  const hi = Math.max(...vs) + pad;
  const [W, H, L, B] = [640, 220, 56, 28];
  const x = (d: string) => L + 12 + (daysBetween(first, d) / span) * (W - L - 32);
  const y = (v: number) => 10 + ((hi - v) / (hi - lo)) * (H - B - 10);
  const active = pts.find((p) => p.id === hover);

  return (
    <div>
      <Field label="Metric" className="max-w-xs">
        {(p) => <select {...p} value={key} onChange={(e) => setPicked(e.target.value)}>{options.map(([k, v]) => <option key={k} value={k}>{v.label} ({v.count} runs)</option>)}</select>}
      </Field>
      <p className="mt-3 min-h-10 text-sm" aria-live="polite">
        {active ? <><span className="font-medium">{active.name}</span> <span className="text-soft">{formatDate(active.date)}</span> <span className="font-mono">{showNumber(active.value)}</span></> : <span className="text-soft">Point at or tab to a run to read it. The axis does not start at zero.</span>}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label={`${names.get(key)!.label} by date, ${pts.length} runs`}>
        {ticks(lo, hi).map((t) => (
          <g key={t}>
            <line x1={L} x2={W - 8} y1={y(t)} y2={y(t)} className="stroke-line" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="fill-soft text-[12px]">{showNumber(t)}</text>
          </g>
        ))}
        <text x={x(first)} y={H - 6} className="fill-soft text-[12px]">{formatDate(first)}</text>
        {pts[pts.length - 1].date !== first && <text x={W - 8} y={H - 6} textAnchor="end" className="fill-soft text-[12px]">{formatDate(pts[pts.length - 1].date)}</text>}
        {pts.map((p) => (
          <g key={p.id} tabIndex={0} role="img" aria-label={`${p.name}, ${formatDate(p.date)}: ${showNumber(p.value)}`} onMouseEnter={() => setHover(p.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.id)} onBlur={() => setHover(null)}>
            <circle cx={x(p.date)} cy={y(p.value)} r={14} fill="transparent" />
            <circle cx={x(p.date)} cy={y(p.value)} r={hover === p.id ? 7 : 5} className="fill-series-1 stroke-surface" strokeWidth={2} />
          </g>
        ))}
      </svg>
    </div>
  );
}
