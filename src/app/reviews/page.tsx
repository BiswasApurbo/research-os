"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense } from "react";
import { useData, useNow } from "@/components/hooks";
import { Button, DemoBadge, Empty, Meter, PageHeader, cx } from "@/components/ui";
import { useNewDialog } from "@/components/use-new";
import { progress } from "@/lib/reviews";
import { countdown, wallToInstant } from "@/lib/time";
import { RoundForm } from "./_components/round-form";

function Reviews() {
  const data = useData();
  const now = useNow();
  const router = useRouter();
  const [adding, setAdding] = useNewDialog();
  return (
    <>
      <PageHeader title="Reviewer responses" intro="Every comment, the answer to it, what changed, and where.">
        <Button variant="primary" onClick={() => setAdding(true)}>Add review round</Button>
      </PageHeader>
      {data.reviews.length === 0 ? (
        <Empty title="No review rounds yet" action={<Button variant="primary" onClick={() => setAdding(true)}>Add review round</Button>}>When reviews arrive, add a round and paste them in. They are split into comments for you to answer.</Empty>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {data.reviews.map((r) => {
            const p = progress(r.items);
            const c = r.due && countdown(wallToInstant(r.due.local, r.due.timezone), now);
            const finished = p.total > 0 && p.resolved === p.total;
            return (
              <li key={r.id} className="relative grid gap-3 px-4 py-3 text-sm hover:bg-raised/50 sm:grid-cols-[minmax(0,1fr)_14rem]">
                <div>
                  <p className="flex flex-wrap items-center gap-2"><Link href={`/reviews/${r.id}`} className="text-base font-medium break-words after:absolute after:inset-0">{r.title}</Link><DemoBadge show={r.demo} /></p>
                  <p className="text-soft">{[`Round ${r.round}`, data.manuscripts.find((m) => m.id === r.manuscriptId)?.title].filter(Boolean).join(" · ")}</p>
                  {c && !finished && <p className={cx(c.past && "text-bad")}>{c.past ? `Response overdue, ${c.label}` : `Response due in ${c.label}`}</p>}
                </div>
                <div><p className="mb-1">{p.resolved} of {p.total} resolved</p><Meter value={p.total ? p.resolved / p.total : null} label={`Progress of ${r.title}`} /></div>
              </li>
            );
          })}
        </ul>
      )}
      {adding && <RoundForm onClose={() => setAdding(false)} onCreated={(r) => router.push(`/reviews/${r.id}`)} />}
    </>
  );
}

export default function Page() {
  return <Suspense><Reviews /></Suspense>;
}
