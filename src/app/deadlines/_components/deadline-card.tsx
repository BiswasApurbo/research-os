"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { removeWithUndo } from "@/components/hooks";
import { attempt, toast } from "@/components/toast";
import { Badge, Button, DemoBadge, ExternalLink, cx } from "@/components/ui";
import { NOT_VERIFIED, feeStatus, indexingStatus, type AgendaItem } from "@/lib/agenda";
import type { Deadline, IndexingClaim, Manuscript } from "@/lib/schema";
import { update } from "@/lib/store";
import { plural, safeUrl } from "@/lib/text";
import { countdown, daysBetween, formatDate, formatInstant, formatWall, localDate } from "@/lib/time";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-soft">{label}</dt>
      <dd className="mt-0.5 text-sm break-words">{children}</dd>
    </div>
  );
}

function SafeStart({ item, now }: { item: AgendaItem; now: number }) {
  if (!item.lastSafeStart) return <span className="text-soft">Add days of work to see this</span>;
  const date = formatDate(item.lastSafeStart);
  if (item.at <= now) return date;
  const days = daysBetween(localDate(now, item.timezone), item.lastSafeStart);
  const [tone, badge, words] =
    item.startStatus === "late"
      ? (["bad", "Late", `This was ${plural(-days, "day")} ago.`] as const)
      : item.startStatus === "soon"
        ? (["warn", "Start soon", days === 0 ? "This is today." : `${plural(days, "day")} left to start.`] as const)
        : (["ok", "On track", `${plural(days, "day")} left to start.`] as const);
  return (
    <>
      <span className="mr-2">{date}</span>
      <Badge tone={tone}>{badge}</Badge>
      <span className="mt-0.5 block text-xs text-soft">{words}</span>
    </>
  );
}

function removeClaim(deadlineId: string, claim: IndexingClaim) {
  let index = 0;
  const done = attempt(() =>
    update("deadlines", deadlineId, (d) => {
      index = d.indexing.findIndex((c) => c.id === claim.id);
      return { indexing: d.indexing.filter((c) => c.id !== claim.id) };
    }),
  );
  if (!done) return;
  toast("Indexing claim removed.", {
    undo: () =>
      update("deadlines", deadlineId, (d) =>
        index < 0 || d.indexing.some((c) => c.id === claim.id)
          ? {}
          : { indexing: [...d.indexing.slice(0, index), claim, ...d.indexing.slice(index)] },
      ),
  });
}

export function DeadlineCard({
  deadline: d,
  item,
  manuscript,
  now,
  highlighted,
  onEdit,
  onClaim,
  onCalendar,
}: {
  deadline: Deadline;
  item: AgendaItem;
  manuscript: Manuscript | undefined;
  now: number;
  highlighted: boolean;
  onEdit: () => void;
  onClaim: (claim: IndexingClaim | null) => void;
  onCalendar: () => void;
}) {
  const left = countdown(item.at, now);
  const fee = feeStatus(d);
  return (
    <article
      id={d.id}
      tabIndex={-1}
      aria-labelledby={`${d.id}-title`}
      className={cx("min-w-0 rounded-lg border bg-surface p-4", highlighted ? "border-accent" : "border-line")}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 id={`${d.id}-title`} className="text-base font-semibold break-words">{d.venue}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-soft">
            <span>{item.detail}</span>
            <DemoBadge show={d.demo} />
          </div>
        </div>
        <p className={cx("text-lg font-semibold tabular-nums", left.past && "text-soft")}>
          {left.past ? `Passed ${left.label}` : `${left.label} left`}
        </p>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        <Row label="Deadline">{formatWall(d.local, d.timezone)}</Row>
        <Row label="In your time">{formatInstant(item.at)}</Row>
        <Row label="Last safe start"><SafeStart item={item} now={now} /></Row>
        <Row label="Fee">
          {fee.text}
          {safeUrl(d.feeSourceUrl) && <span className="block text-xs"><ExternalLink url={d.feeSourceUrl}>Fee source</ExternalLink></span>}
        </Row>
        <Row label="Manuscript">
          {manuscript ? (
            <Link href={`/manuscripts/${manuscript.id}`} className="text-accent underline underline-offset-2 hover:text-white">{manuscript.title}</Link>
          ) : (
            <span className="text-soft">None linked</span>
          )}
        </Row>
        <Row label="Venue link">{d.url ? <ExternalLink url={d.url} /> : <span className="text-soft">None added</span>}</Row>
      </dl>

      <section aria-label={`Indexing for ${d.venue}`} className="mt-4 border-t border-line pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium">Indexing</h3>
          <Button small variant="quiet" onClick={() => onClaim(null)}>Add indexing claim</Button>
        </div>
        {d.indexing.length === 0 ? (
          <p className="text-sm text-soft">{NOT_VERIFIED}. No claims recorded.</p>
        ) : (
          <ul className="mt-1 divide-y divide-line">
            {d.indexing.map((c) => {
              const status = indexingStatus(c);
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="min-w-0 break-words">{c.index}</span>
                    <Badge tone={status.verified ? "ok" : "warn"}>{status.text}</Badge>
                    {safeUrl(c.sourceUrl) && <ExternalLink url={c.sourceUrl}>Source</ExternalLink>}
                    {!status.verified && (
                      <span className="text-xs text-soft">
                        {safeUrl(c.sourceUrl) ? "Needs the date it was checked." : c.checkedOn ? "Needs a source link." : "Needs a source link and the date it was checked."}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button small variant="quiet" aria-label={`Edit indexing claim ${c.index}`} onClick={() => onClaim(c)}>Edit</Button>
                    <Button small variant="quiet" aria-label={`Remove indexing claim ${c.index}`} onClick={() => removeClaim(d.id, c)}>Remove</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {d.notes && <p className="mt-3 border-t border-line pt-3 text-sm whitespace-pre-wrap break-words text-soft">{d.notes}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button small onClick={onCalendar} aria-label={`Add ${d.venue} to calendar`}>Add to calendar</Button>
        <Button small onClick={onEdit} aria-label={`Edit ${d.venue}`}>Edit</Button>
        <Button small variant="danger" aria-label={`Delete ${d.venue}`} onClick={() => attempt(() => removeWithUndo("deadlines", d.id, d.venue))}>Delete</Button>
      </div>
    </article>
  );
}
