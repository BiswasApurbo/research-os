"use client";
import Link from "next/link";
import { useData, useNow, useSettings } from "@/components/hooks";
import { Badge, ButtonLink, DemoBadge, Meter, PageHeader, Panel, cx } from "@/components/ui";
import { buildAgenda } from "@/lib/agenda";
import { buildAttention, buildGuide } from "@/lib/attention";
import { STATUS_LABEL } from "@/lib/manuscripts";
import { formatScore, scoreExperiments } from "@/lib/reproducibility";
import { MANUSCRIPT_STATUSES } from "@/lib/schema";
import { updateSettings } from "@/lib/store";
import { countdown, formatDate, formatWall, isInWeek, localDate, localTimeZone } from "@/lib/time";

const link = "text-accent underline underline-offset-2 hover:text-white";
const EXPERIMENT_STATUS = { planned: "Planned", running: "Running", completed: "Completed", failed: "Failed" };

export default function Dashboard() {
  const data = useData();
  const { modules, showGuide } = useSettings();
  const now = useNow();
  const today = localDate(now);
  const agenda = buildAgenda(data, now).filter((a) => modules[a.kind === "venue" ? "deadlines" : a.kind === "review" ? "reviews" : "manuscripts"]);
  const upcoming = agenda.filter((a) => a.at > now);
  const attention = buildAttention(data, agenda, modules, now);
  const guide = buildGuide(data).filter((s) => modules[s.module]);
  const nextStep = guide.find((s) => !s.done);
  const week = data.experiments.filter((e) => isInWeek(e.date, today)).sort((a, b) => a.date.localeCompare(b.date));
  const most = Math.max(1, ...MANUSCRIPT_STATUSES.map((s) => data.manuscripts.filter((m) => m.status === s).length));

  return (
    <>
      <PageHeader title="Dashboard" intro={`${formatDate(today)}, times in ${localTimeZone().replaceAll("_", " ")}`} />

      {showGuide && nextStep && (
        <section aria-label="Guided path" className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-accent/40 bg-surface p-4">
          <div className="min-w-0 flex-1 basis-72">
            <p className="text-sm text-soft">Guided path, {guide.filter((s) => s.done).length} of {guide.length} done with your own data</p>
            <h2 className="mt-1 font-semibold">Next: {nextStep.title.toLowerCase()}</h2>
            <p className="text-sm text-soft">{nextStep.why}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={nextStep.href} variant="primary">{nextStep.action}</ButtonLink>
            <ButtonLink href="/guide">See the path</ButtonLink>
            <button type="button" className="min-h-10 px-2 text-sm text-soft hover:text-ink" onClick={() => updateSettings({ showGuide: false })}>Hide</button>
          </div>
        </section>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Upcoming deadlines" flush>
          {upcoming.length === 0 ? (
            <p className="p-4 text-sm text-soft">Nothing is due. Deadlines from manuscripts, reviews and the radar appear here.</p>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.slice(0, 6).map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <Link href={a.href} className="font-medium break-words hover:underline">{a.title}</Link>
                    <p className="text-soft">{a.detail}</p>
                    <p className="text-soft">{formatWall(a.local, a.timezone)}</p>
                    {a.lastSafeStart && <p className={a.startStatus === "ok" ? "text-soft" : "text-warn"}>Start by {formatDate(a.lastSafeStart)}{a.startStatus === "late" ? ", already passed" : ""}</p>}
                  </div>
                  <p className="shrink-0 font-mono text-base tabular-nums">{countdown(a.at, now).label}</p>
                </li>
              ))}
            </ul>
          )}
          {upcoming.length > 6 && <p className="border-t border-line px-4 py-2 text-sm text-soft">{upcoming.length - 6} more later</p>}
        </Panel>

        <Panel title="Needs attention" flush>
          {attention.length === 0 ? (
            <p className="p-4 text-sm text-soft">Nothing is overdue, unanswered or unsupported.</p>
          ) : (
            <ul className="divide-y divide-line">
              {attention.slice(0, 7).map((a) => (
                <li key={a.id} className="flex items-start gap-3 px-4 py-3 text-sm">
                  <Badge tone={a.tone}>{a.tone === "bad" ? "Problem" : "Check"}</Badge>
                  <div className="min-w-0"><Link href={a.href} className="font-medium break-words hover:underline">{a.title}</Link><p className="text-soft">{a.detail}</p></div>
                </li>
              ))}
            </ul>
          )}
          {attention.length > 7 && <p className="border-t border-line px-4 py-2 text-sm text-soft">{attention.length - 7} more</p>}
        </Panel>

        {modules.manuscripts && (
          <Panel title="Manuscripts by status" actions={<Link href="/manuscripts" className={cx(link, "text-sm")}>All manuscripts</Link>}>
            {data.manuscripts.length === 0 ? (
              <p className="text-sm text-soft">No manuscripts yet.</p>
            ) : (
              <dl className="space-y-2 text-sm">
                {MANUSCRIPT_STATUSES.map((s) => {
                  const n = data.manuscripts.filter((m) => m.status === s).length;
                  return (
                    <div key={s} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3">
                      <dt>{STATUS_LABEL[s]}</dt>
                      <dd aria-hidden="true" className="h-3">{n > 0 && <div className="h-full rounded-r bg-series-1" style={{ width: `${(n / most) * 100}%` }} />}</dd>
                      <dd className="text-right tabular-nums">{n}</dd>
                    </div>
                  );
                })}
              </dl>
            )}
          </Panel>
        )}

        {modules.experiments && (
          <Panel title="Experiments this week" flush actions={<Link href="/experiments" className={cx(link, "text-sm")}>All experiments</Link>}>
            {week.length === 0 ? (
              <p className="p-4 text-sm text-soft">No experiment is dated this week (Monday to Sunday).</p>
            ) : (
              <ul className="divide-y divide-line">
                {week.map((e) => (
                  <li key={e.id} className="px-4 py-3 text-sm">
                    <p className="flex flex-wrap items-center gap-2"><Link href={`/experiments/${e.id}`} className="font-medium hover:underline">{e.name}</Link><DemoBadge show={e.demo} /></p>
                    <p className="text-soft">{formatDate(e.date)} · {EXPERIMENT_STATUS[e.status]}{e.metrics[0] ? ` · ${e.metrics[0].name} ${Number(e.metrics[0].value.toPrecision(4))}` : ""}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}

        {modules.experiments && (
          <Panel title="Reproducibility by project" className="lg:col-span-2" actions={<Link href="/projects" className={cx(link, "text-sm")}>All projects</Link>}>
            {data.projects.length === 0 ? (
              <p className="text-sm text-soft">Create a project and assign experiments to it to see a score.</p>
            ) : (
              <>
                <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                  {data.projects.map((p) => {
                    const s = scoreExperiments(data.experiments.filter((e) => e.projectId === p.id));
                    return (
                      <li key={p.id} className="text-sm">
                        <p className="mb-1 flex justify-between gap-3"><Link href={`/projects#${p.id}`} className="min-w-0 break-words hover:underline">{p.name}</Link><span className="shrink-0 font-medium">{formatScore(s)}</span></p>
                        <Meter value={s.value} label={`Reproducibility of ${p.name}`} />
                        <p className="mt-1 text-soft">{s.value === null ? "No completed runs to score" : `${s.done} of ${s.applicable} checklist items`}</p>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-4 text-xs text-soft">Ticked items divided by applicable items, over every run that is not only planned.</p>
              </>
            )}
          </Panel>
        )}
      </div>
    </>
  );
}
