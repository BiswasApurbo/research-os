"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { removeWithUndo, useData } from "@/components/hooks";
import { attempt } from "@/components/toast";
import { Badge, Button, ButtonLink, DemoBadge, Empty, ExternalLink, Meter, Notice, PageHeader, Panel, cx } from "@/components/ui";
import { showNumber } from "@/lib/experiments";
import { CHECKLIST, formatScore, scoreChecklist, unsupportedTicks } from "@/lib/reproducibility";
import { CHECKLIST_KEYS, type CheckState, type Experiment } from "@/lib/schema";
import { update } from "@/lib/store";
import { formatDate } from "@/lib/time";
import { ExperimentForm, RUN_STATUS } from "../_components/form";

const STATES: { value: CheckState; label: string }[] = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, { value: "na", label: "N/A" }];

function Detail({ e }: { e: Experiment }) {
  const data = useData();
  const router = useRouter();
  const [form, setForm] = useState<"edit" | "create" | null>(null);
  const score = scoreChecklist(e.checklist);
  const warnings = unsupportedTicks(e);
  const project = data.projects.find((p) => p.id === e.projectId);
  const claims = data.manuscripts.flatMap((m) => m.claims.filter((c) => c.source.kind === "experiment" && c.source.experimentId === e.id).map((c) => ({ m, c })));

  return (
    <>
      <PageHeader
        title={e.name}
        intro={<span className="flex flex-wrap items-center gap-2"><Badge tone={e.status === "failed" ? "bad" : "neutral"}>{RUN_STATUS[e.status]}</Badge><DemoBadge show={e.demo} />{formatDate(e.date)}{project && ` · ${project.name}`}</span>}
      >
        <Button onClick={() => setForm("edit")}>Edit</Button>
        <Button onClick={() => setForm("create")}>Log a variant</Button>
        <Button variant="danger" onClick={() => { removeWithUndo("experiments", e.id, e.name); router.push("/experiments"); }}>Delete</Button>
      </PageHeader>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Panel title="Metrics" flush>
            {e.metrics.length ? (
              <dl className="divide-y divide-line text-sm">
                {e.metrics.map((m) => <div key={m.id} className="flex justify-between gap-4 px-4 py-2"><dt>{m.name}{m.direction === "lower" && <span className="text-soft"> (lower is better)</span>}</dt><dd className="font-mono tabular-nums" title={String(m.value)}>{showNumber(m.value)}</dd></div>)}
              </dl>
            ) : <p className="p-4 text-sm text-soft">No metrics recorded.</p>}
          </Panel>
          <Panel title="Setup">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {[["Dataset", e.dataset], ["Dataset version", e.datasetVersion], ["Seed", e.seed], ...e.hyperparameters.map((h) => [h.key, h.value])].map(([k, v], i) => (
                <div key={i} className="min-w-0"><dt className="text-soft">{k}</dt><dd className="font-mono break-words">{v || <span className="font-sans text-soft">Not recorded</span>}</dd></div>
              ))}
            </dl>
            {e.config && <><h3 className="mt-4 mb-1 text-sm text-soft">Config</h3><pre tabIndex={0} aria-label="Config" className="max-h-72 overflow-auto rounded border border-line bg-page p-3 font-mono text-xs">{e.config}</pre></>}
          </Panel>
          {e.notes && <Panel title="Notes"><p className="text-sm break-words whitespace-pre-line">{e.notes}</p></Panel>}
        </div>
        <div className="space-y-4">
          <Panel title="Reproducibility checklist">
            <p className="mb-1 text-sm"><span className="text-lg font-semibold">{formatScore(score)}</span> <span className="text-soft">{score.done} of {score.applicable} applicable items</span></p>
            <Meter value={score.value} label="Reproducibility score" />
            {e.status === "planned" && <p className="mt-2 text-sm text-soft">Planned runs are left out of the project score.</p>}
            {warnings.length > 0 && <div className="mt-3"><Notice tone="warn"><ul className="space-y-1">{warnings.map((w) => <li key={w}>{w}</li>)}</ul></Notice></div>}
            <ul className="mt-3 divide-y divide-line">
              {CHECKLIST_KEYS.map((k) => (
                <li key={k}>
                  <fieldset className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 text-sm">
                    <legend className="sr-only">{CHECKLIST[k].label}</legend>
                    <div className="min-w-0 flex-1 basis-48"><p aria-hidden="true">{CHECKLIST[k].label}</p><p className="text-xs text-soft">{CHECKLIST[k].help}</p></div>
                    <div className="flex rounded-md border border-line-strong/50">
                      {STATES.map((s) => (
                        <label key={s.value} className={cx("flex min-h-9 min-w-11 cursor-pointer items-center justify-center rounded-md px-2 has-focus-visible:outline-2 has-focus-visible:outline-accent", e.checklist[k] === s.value ? "bg-accent font-medium text-accent-ink" : "text-soft hover:text-ink")}>
                          <input type="radio" className="sr-only" name={`${e.id}-${k}`} checked={e.checklist[k] === s.value} onChange={() => attempt(() => update("experiments", e.id, (cur) => ({ checklist: { ...cur.checklist, [k]: s.value } })))} />
                          {s.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Artefacts">
            {e.artefacts.length ? <ul className="space-y-1 text-sm">{e.artefacts.map((a) => <li key={a.id}>{a.url ? <ExternalLink url={a.url}>{a.label}</ExternalLink> : a.label}</li>)}</ul> : <p className="text-sm text-soft">No artefacts linked.</p>}
          </Panel>
          {claims.length > 0 && (
            <Panel title="Claims that rest on this run">
              <ul className="space-y-3 text-sm">{claims.map(({ m, c }) => <li key={c.id}><p>{c.text}</p><ButtonLink small variant="quiet" className="-ml-2.5" href={`/manuscripts/${m.id}`}>{m.title}</ButtonLink></li>)}</ul>
            </Panel>
          )}
        </div>
      </div>
      {form && <ExperimentForm source={e} mode={form} onClose={() => setForm(null)} onCreated={(n) => router.push(`/experiments/${n.id}`)} />}
    </>
  );
}

export default function ExperimentPage() {
  const { id } = useParams<{ id: string }>();
  const e = useData().experiments.find((x) => x.id === id);
  if (!e) return <Empty title="This experiment is not here" action={<ButtonLink href="/experiments">See all experiments</ButtonLink>}>It may have been deleted, or it was saved in another browser.</Empty>;
  return <Detail key={e.id} e={e} />;
}
