"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { useData } from "@/components/hooks";
import { Badge, Button, DemoBadge, Empty, Field, PageHeader, Panel, cx } from "@/components/ui";
import { useNewDialog } from "@/components/use-new";
import { showNumber } from "@/lib/experiments";
import { formatScore, scoreChecklist } from "@/lib/reproducibility";
import { formatDate } from "@/lib/time";
import { MetricOverTime } from "./_components/charts";
import { ExperimentForm, RUN_STATUS } from "./_components/form";

const MAX_COMPARE = 4;

function Experiments() {
  const data = useData();
  const router = useRouter();
  const [adding, setAdding] = useNewDialog();
  const [query, setQuery] = useState("");
  const [project, setProject] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const q = query.trim().toLowerCase();
  const rows = data.experiments
    .filter((e) => (!project || (project === "none" ? !e.projectId : e.projectId === project)) && (!q || [e.name, e.dataset, e.notes, e.config, ...e.hyperparameters.map((h) => `${h.key} ${h.value}`)].some((s) => s.toLowerCase().includes(q))))
    .sort((a, b) => b.date.localeCompare(a.date));
  const selected = picked.filter((id) => data.experiments.some((e) => e.id === id));

  return (
    <>
      <PageHeader title="Experiments" intro="What ran, on which data, with which settings, and whether anyone could run it again.">
        <Button variant="primary" onClick={() => setAdding(true)}>Log experiment</Button>
      </PageHeader>
      {data.experiments.length === 0 ? (
        <Empty title="No experiments yet" action={<Button variant="primary" onClick={() => setAdding(true)}>Log experiment</Button>}>Log a run to track its settings, metrics and reproducibility checklist.</Empty>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <Field label="Search">{(p) => <input {...p} type="search" data-page-search value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, dataset, setting or note" />}</Field>
            <Field label="Project">
              {(p) => <select {...p} value={project} onChange={(e) => setProject(e.target.value)}><option value="">All projects</option>{data.projects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="none">No project</option></select>}
            </Field>
          </div>
          <div className="sticky top-14 z-10 flex flex-wrap items-center gap-3 border-b border-line bg-page py-2 md:top-0">
            <Button disabled={selected.length < 2} onClick={() => router.push(`/experiments/compare?ids=${selected.join(",")}`)}>Compare {selected.length > 1 ? `${selected.length} runs` : "runs"}</Button>
            <p className="text-sm text-soft">{selected.length === 0 ? "Tick two to four runs to compare them." : selected.length === 1 ? "Tick at least one more run." : "The first run you ticked is the baseline."}</p>
            {selected.length > 0 && <Button small variant="quiet" onClick={() => setPicked([])}>Clear</Button>}
          </div>
          {rows.length === 0 ? (
            <Empty title="No experiment matches" action={<Button onClick={() => { setQuery(""); setProject(""); }}>Clear filters</Button>} />
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
              {rows.map((e) => {
                const on = selected.includes(e.id);
                return (
                  <li key={e.id} className={cx("flex gap-3 px-4 py-3", on && "bg-raised/60")}>
                    <label className="-m-2 flex size-10 shrink-0 items-center justify-center">
                      <input type="checkbox" className="size-4 accent-accent" aria-label={`Compare ${e.name}`} checked={on} disabled={!on && selected.length >= MAX_COMPARE} onChange={() => setPicked(on ? selected.filter((x) => x !== e.id) : [...selected, e.id])} />
                    </label>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="flex flex-wrap items-center gap-2"><Link href={`/experiments/${e.id}`} className="text-base font-medium break-words hover:underline">{e.name}</Link>{e.status !== "completed" && <Badge tone={e.status === "failed" ? "bad" : "neutral"}>{RUN_STATUS[e.status]}</Badge>}<DemoBadge show={e.demo} /></p>
                      <p className="text-soft">{[formatDate(e.date), e.dataset, data.projects.find((p) => p.id === e.projectId)?.name].filter(Boolean).join(" · ")}</p>
                      {e.metrics.length > 0 && <p className="mt-1 flex flex-wrap gap-x-4">{e.metrics.slice(0, 5).map((m) => <span key={m.id}><span className="text-soft">{m.name}</span> <span className="font-mono">{showNumber(m.value)}</span></span>)}</p>}
                    </div>
                    {e.status !== "planned" && <p className="shrink-0 text-right text-sm"><span className="block font-medium">{formatScore(scoreChecklist(e.checklist))}</span><span className="text-xs text-soft">reproducible</span></p>}
                  </li>
                );
              })}
            </ul>
          )}
          <Panel title="Metric over time"><MetricOverTime experiments={rows.filter((e) => e.status !== "planned")} /></Panel>
        </>
      )}
      {adding && <ExperimentForm mode="create" onClose={() => setAdding(false)} onCreated={(e) => router.push(`/experiments/${e.id}`)} />}
    </>
  );
}

export default function Page() {
  return <Suspense><Experiments /></Suspense>;
}
