"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useData } from "@/components/hooks";
import { Button, ButtonLink, Empty, PageHeader, Panel, cx } from "@/components/ui";
import { compareRuns, showNumber, showSigned } from "@/lib/experiments";
import { CHECKLIST, formatScore, scoreChecklist } from "@/lib/reproducibility";
import { CHECKLIST_KEYS, type Experiment } from "@/lib/schema";
import { formatDate } from "@/lib/time";
import { MetricBars, RUN_COLOR } from "../_components/charts";

const th = "px-3 py-2 text-left align-top font-medium";
const td = "px-3 py-2 align-top";
const CHECK = { yes: "Yes", no: "No", na: "N/A" };

function Compare() {
  const data = useData();
  const router = useRouter();
  const ids = [...new Set((useSearchParams().get("ids") ?? "").split(",").filter(Boolean))];
  const runs = ids.map((id) => data.experiments.find((e) => e.id === id)).filter((e): e is Experiment => e !== undefined).slice(0, 4);
  if (runs.length < 2) return <Empty title="Choose at least two runs" action={<ButtonLink href="/experiments">Choose runs</ButtonLink>}>Tick the runs you want on the experiments page.</Empty>;
  const { metrics, settings } = compareRuns(runs);
  const rebase = (id: string) => router.replace(`/experiments/compare?ids=${[id, ...runs.map((r) => r.id).filter((x) => x !== id)].join(",")}`, { scroll: false });

  const headRow = (
    <tr className="border-b border-line">
      <td className={td} />
      {runs.map((r, i) => (
        <th key={r.id} scope="col" className={cx(th, "min-w-36")}>
          <span className="flex items-baseline gap-2"><span aria-hidden="true" className={cx("size-2.5 shrink-0 rounded-sm", RUN_COLOR[i])} /><Link href={`/experiments/${r.id}`} className="break-words hover:underline">{r.name}</Link></span>
          <span className="block text-xs font-normal text-soft">{i === 0 ? "Baseline" : formatDate(r.date)}</span>
        </th>
      ))}
    </tr>
  );

  return (
    <>
      <PageHeader title="Compare runs" intro={`Differences are measured from the baseline, ${runs[0].name}.`}><ButtonLink href="/experiments">Choose other runs</ButtonLink></PageHeader>
      <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-soft">Use as baseline:</span>{runs.map((r, i) => <Button key={r.id} small aria-pressed={i === 0} disabled={i === 0} onClick={() => rebase(r.id)}>{r.name}</Button>)}</div>
      <Panel title="Metrics" flush>
        {metrics.length === 0 ? <p className="p-4 text-sm text-soft">None of these runs has metrics.</p> : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Metric comparison">
            <table className="w-full text-sm">
              <thead>{headRow}</thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.name} className="border-b border-line last:border-0">
                    <th scope="row" className={th}>{m.name}<span className="block text-xs font-normal text-soft">{m.conflict ? "Runs disagree on direction" : `${m.direction} is better`}</span></th>
                    {m.cells.map((c, i) => (
                      <td key={i} className={td}>
                        {c.value === null ? <span className="text-soft">Not recorded</span> : (
                          <>
                            <span className={cx("font-mono tabular-nums", c.best && "font-medium")}>{showNumber(c.value)}</span>{c.best && <span className="text-xs text-soft"> best</span>}
                            {c.delta !== null && (
                              <span className={cx("block font-mono text-xs", c.better === true && "text-ok", c.better === false && "text-bad", c.better === null && "text-soft")}>
                                {c.delta === 0 ? "no change" : showSigned(c.delta)}{c.relative !== null && c.delta !== 0 && ` (${showSigned(Number((c.relative * 100).toFixed(2)))}%)`}
                                {c.better !== null && <span className="font-sans">{c.better ? " better" : " worse"}</span>}
                              </span>
                            )}
                          </>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {metrics.length > 0 && (
        <Panel title="Side by side">
          <ul className="mb-5 flex flex-wrap gap-x-5 gap-y-1 text-sm">{runs.map((r, i) => <li key={r.id} className="flex items-center gap-2"><span aria-hidden="true" className={cx("size-2.5 rounded-sm", RUN_COLOR[i])} />{r.name}</li>)}</ul>
          <MetricBars rows={metrics} names={runs.map((r) => r.name)} />
          <p className="mt-4 text-xs text-soft">Each metric has its own scale, starting at zero. Bars follow the order of the runs above.</p>
        </Panel>
      )}
      <Panel title="Settings" flush>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Settings comparison">
          <table className="w-full text-sm">
            <thead>{headRow}</thead>
            <tbody>
              {settings.map((s) => (
                <tr key={s.name} className="border-b border-line last:border-0">
                  <th scope="row" className={th}>{s.name}{s.differs && <span className="block text-xs font-normal text-warn">Differs</span>}</th>
                  {s.values.map((v, i) => <td key={i} className={cx(td, "font-mono break-words", !s.differs && "text-soft")}>{v || <span className="font-sans text-soft">Not recorded</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Reproducibility" flush>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Reproducibility comparison">
          <table className="w-full text-sm">
            <thead>{headRow}</thead>
            <tbody>
              <tr className="border-b border-line"><th scope="row" className={th}>Score</th>{runs.map((r) => <td key={r.id} className={cx(td, "font-medium")}>{formatScore(scoreChecklist(r.checklist))}</td>)}</tr>
              {CHECKLIST_KEYS.map((k) => <tr key={k} className="border-b border-line last:border-0"><th scope="row" className={cx(th, "font-normal")}>{CHECKLIST[k].label}</th>{runs.map((r) => <td key={r.id} className={cx(td, r.checklist[k] !== "yes" && "text-soft")}>{CHECK[r.checklist[k]]}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

export default function Page() {
  return <Suspense><Compare /></Suspense>;
}
