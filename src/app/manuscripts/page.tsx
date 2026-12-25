"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { FormDialog } from "@/components/form";
import { useData, useNow } from "@/components/hooks";
import { Button, DemoBadge, Empty, PageHeader, cx, inputClass } from "@/components/ui";
import { useNewDialog } from "@/components/use-new";
import { newId } from "@/lib/id";
import { STATUS_LABEL } from "@/lib/manuscripts";
import { MANUSCRIPT_STATUSES, type ManuscriptStatus } from "@/lib/schema";
import { create } from "@/lib/store";
import { countdown, wallToInstant } from "@/lib/time";
import { StatusBadge, manuscriptFields, manuscriptPatch, manuscriptValues } from "./_components/common";

function Manuscripts() {
  const data = useData();
  const now = useNow();
  const router = useRouter();
  const [adding, setAdding] = useNewDialog();
  const [status, setStatus] = useState<ManuscriptStatus | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = data.manuscripts.filter(
    (m) =>
      (!status || m.status === status) &&
      (!q || [m.title, m.venue, m.submissionId, ...m.coauthors.map((c) => c.name)].some((s) => s.toLowerCase().includes(q))),
  );

  return (
    <>
      <PageHeader title="Manuscripts" intro="Every paper, where it is in the pipeline, and what it is waiting for.">
        <Button variant="primary" onClick={() => setAdding(true)}>Add manuscript</Button>
      </PageHeader>

      <div role="group" aria-label="Filter by status" className="grid grid-cols-2 overflow-hidden rounded-lg border border-line sm:grid-cols-3 lg:grid-cols-6">
        {MANUSCRIPT_STATUSES.map((s) => {
          const n = data.manuscripts.filter((m) => m.status === s).length;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => setStatus(status === s ? null : s)}
              className={cx("-mb-px -mr-px border-b border-r border-line px-4 py-3 text-left focus-visible:-outline-offset-2", status === s ? "bg-raised" : "bg-surface hover:bg-raised/60")}
            >
              <span className={cx("block text-2xl font-medium tabular-nums", n === 0 && "text-soft")}>{n}</span>
              <span className="text-sm text-soft">{STATUS_LABEL[s]}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input type="search" data-page-search aria-label="Search manuscripts" placeholder="Search title, venue, ID or coauthor" value={query} onChange={(e) => setQuery(e.target.value)} className={cx(inputClass, "sm:max-w-sm")} />
        {status && <Button variant="quiet" small onClick={() => setStatus(null)}>Show all statuses</Button>}
      </div>

      {rows.length === 0 ? (
        <Empty
          title={data.manuscripts.length ? "No manuscript matches" : "No manuscripts yet"}
          action={data.manuscripts.length ? <Button onClick={() => { setQuery(""); setStatus(null); }}>Clear filters</Button> : <Button variant="primary" onClick={() => setAdding(true)}>Add manuscript</Button>}
        >
          {data.manuscripts.length ? "Try another word or status." : "Add a paper to track its status, deadlines, drafts and claims."}
        </Empty>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {rows.map((m) => {
            const next = m.deadlines.filter((d) => !d.done).map((d) => ({ ...d, at: wallToInstant(d.local, d.timezone) })).sort((a, b) => a.at - b.at)[0];
            const c = next && countdown(next.at, now);
            return (
              <li key={m.id} className="relative px-4 py-3 hover:bg-raised/50">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/manuscripts/${m.id}`} className="font-medium break-words after:absolute after:inset-0">{m.title}</Link>
                  <StatusBadge status={m.status} />
                  <DemoBadge show={m.demo} />
                </div>
                <p className="mt-0.5 text-sm text-soft">
                  {[m.venue || "No venue chosen", m.submissionId, m.coauthors.length ? `${m.coauthors.length} ${m.coauthors.length === 1 ? "author" : "authors"}` : ""].filter(Boolean).join(" · ")}
                </p>
                {next && c && <p className={cx("mt-0.5 text-sm", c.past ? "text-bad" : "text-ink")}>{next.label}: {c.past ? `overdue, ${c.label}` : `in ${c.label}`}</p>}
              </li>
            );
          })}
        </ul>
      )}

      {adding && (
        <FormDialog
          title="Add manuscript"
          submitLabel="Add manuscript"
          fields={manuscriptFields(data)}
          initial={manuscriptValues()}
          onClose={() => setAdding(false)}
          onSave={(v) => {
            const m = create("manuscripts", { ...manuscriptPatch(v), statusHistory: [{ id: newId(), status: "draft", at: new Date().toISOString(), note: "" }] });
            return () => router.push(`/manuscripts/${m.id}`);
          }}
        />
      )}
    </>
  );
}

export default function Page() {
  return <Suspense><Manuscripts /></Suspense>;
}
