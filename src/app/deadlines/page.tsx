"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useData, useNow } from "@/components/hooks";
import { toast } from "@/components/toast";
import { Button, DemoBadge, Empty, PageHeader, Panel, Tabs, download, inputClass } from "@/components/ui";
import { agendaEvents, buildAgenda, type AgendaItem } from "@/lib/agenda";
import { buildIcs } from "@/lib/ics";
import type { IndexingClaim } from "@/lib/schema";
import { plural, slugify } from "@/lib/text";
import { countdown, formatInstant, formatWall, wallToInstant } from "@/lib/time";
import { DeadlineCard } from "./_components/deadline-card";
import { DeadlineForm, IndexingForm } from "./_components/deadline-forms";
import { useUrlTarget } from "./_components/use-url-target";

type View = "upcoming" | "past" | "all";
type Open = { kind: "add" } | { kind: "edit"; id: string } | { kind: "claim"; id: string; claim: IndexingClaim | null };

function saveCalendar(items: AgendaItem[], name: string) {
  download(`${name}.ics`, buildIcs(agendaEvents(items), Date.now()), "text/calendar;charset=utf-8");
  toast(`Calendar file with ${plural(items.length, "deadline")} downloaded.`);
}

function Radar() {
  const data = useData();
  const now = useNow();
  const router = useRouter();
  const { hash, wantsNew } = useUrlTarget();
  const [view, setView] = useState<View>("upcoming");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Open | null>(null);
  const [shownHash, setShownHash] = useState("");

  const byId = new Map(data.deadlines.map((d) => [d.id, d]));
  const target = byId.get(hash);

  // A link to one deadline must reveal it even when the current filter hides it.
  if (hash !== shownHash) {
    setShownHash(hash);
    if (target) {
      setQuery("");
      setView(wallToInstant(target.local, target.timezone) > now ? "upcoming" : "past");
    }
  }
  useEffect(() => {
    const card = shownHash ? document.getElementById(shownHash) : null;
    card?.scrollIntoView({ block: "start" });
    card?.focus({ preventScroll: true });
  }, [shownHash]);

  const agenda = buildAgenda(data, now);
  const upcoming = agenda.filter((i) => i.at > now);
  const manuscripts = new Map(data.manuscripts.map((m) => [m.id, m]));
  const needle = query.trim().toLowerCase();
  const byItem = new Map(data.deadlines.map((d) => [`venue-${d.id}`, d]));
  const rows = agenda.map((item) => ({ item, deadline: byItem.get(item.id) }));
  const inView = (i: AgendaItem, v: View) => v === "all" || (v === "upcoming") === i.at > now;
  const matches = ({ item, deadline: d }: (typeof rows)[number]) =>
    !needle ||
    [item.title, item.detail, d?.notes, d?.fee, d?.manuscriptId && manuscripts.get(d.manuscriptId)?.title, ...(d?.indexing.map((c) => c.index) ?? [])]
      .filter(Boolean)
      .join("\n")
      .toLowerCase()
      .includes(needle);
  const visible = rows.filter((r) => inView(r.item, view) && matches(r));
  const cards = visible.flatMap((r) => (r.deadline ? [{ item: r.item, deadline: r.deadline }] : []));
  const others = visible.filter((r) => r.item.kind !== "venue").map((r) => r.item);
  const count = (v: View) => rows.filter((r) => r.deadline && inView(r.item, v)).length;

  const adding = wantsNew || open?.kind === "add";
  const editing = open?.kind === "edit" ? byId.get(open.id) : undefined;
  const claiming = open?.kind === "claim" ? byId.get(open.id) : undefined;
  const close = () => {
    setOpen(null);
    if (wantsNew) router.replace("/deadlines", { scroll: false });
  };

  return (
    <>
      <PageHeader title="Deadline radar" intro="Submission deadlines in their own timezone and yours, with the last day you can safely start.">
        <Button onClick={() => saveCalendar(upcoming, "research-os-deadlines")} disabled={upcoming.length === 0}>Export calendar</Button>
        <Button variant="primary" onClick={() => setOpen({ kind: "add" })}>Add deadline</Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs<View>
          label="Show"
          value={view}
          onChange={setView}
          options={[
            { value: "upcoming", label: `Upcoming (${count("upcoming")})` },
            { value: "past", label: `Past (${count("past")})` },
            { value: "all", label: `All (${count("all")})` },
          ]}
        />
        <input
          type="search"
          data-page-search
          aria-label="Search deadlines"
          placeholder="Search deadlines"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={`${inputClass} sm:max-w-xs`}
        />
      </div>

      {cards.length > 0 ? (
        <div className="space-y-4">
          {cards.map(({ item, deadline }) => (
            <DeadlineCard
              key={deadline.id}
              deadline={deadline}
              item={item}
              manuscript={deadline.manuscriptId ? manuscripts.get(deadline.manuscriptId) : undefined}
              now={now}
              highlighted={deadline.id === hash}
              onEdit={() => setOpen({ kind: "edit", id: deadline.id })}
              onClaim={(claim) => setOpen({ kind: "claim", id: deadline.id, claim })}
              onCalendar={() => saveCalendar([item], slugify(`${item.title} ${item.detail}`, "deadline"))}
            />
          ))}
        </div>
      ) : needle ? (
        <Empty title="No venue deadlines match" action={<Button onClick={() => setQuery("")}>Clear search</Button>}>
          Nothing in this view matches “{query.trim()}”.
        </Empty>
      ) : data.deadlines.length === 0 ? (
        <Empty title="No venue deadlines yet" action={<Button variant="primary" onClick={() => setOpen({ kind: "add" })}>Add deadline</Button>}>
          Add a deadline from a call for papers to see a countdown and the last day you can safely start.
        </Empty>
      ) : (
        <Empty title={view === "past" ? "No past deadlines" : "No upcoming deadlines"} action={<Button onClick={() => setView("all")}>Show all</Button>} />
      )}

      {others.length > 0 && (
        <Panel title="From manuscripts and reviews" flush>
          <ul className="divide-y divide-line">
            {others.map((i) => {
              const left = countdown(i.at, now);
              return (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
                  <div className="min-w-0 text-sm">
                    <Link href={i.href} className="font-medium break-words text-accent underline underline-offset-2 hover:text-white">{i.title}</Link>
                    <p className="break-words text-soft">{i.detail}</p>
                    <p className="text-soft">{formatWall(i.local, i.timezone)}. Your time: {formatInstant(i.at)}</p>
                    {i.demo && <div className="mt-1"><DemoBadge show /></div>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`text-sm font-medium tabular-nums ${left.past ? "text-bad" : ""}`}>{left.past ? `Overdue, ${left.label}` : `${left.label} left`}</span>
                    <Button small aria-label={`Add ${i.title} to calendar`} onClick={() => saveCalendar([i], slugify(`${i.title} ${i.detail}`, "deadline"))}>Add to calendar</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      <p className="text-xs text-soft">Export calendar saves every upcoming deadline, including those from manuscripts and reviews, whatever the search shows.</p>

      {adding && (
        <DeadlineForm
          deadline={null}
          onClose={close}
          onSaved={(d) => {
            setQuery("");
            setView(wallToInstant(d.local, d.timezone) > now ? "upcoming" : "past");
            toast("Deadline added.");
          }}
        />
      )}
      {editing && <DeadlineForm key={editing.id} deadline={editing} onClose={close} />}
      {claiming && open?.kind === "claim" && <IndexingForm deadline={claiming} claim={open.claim} onClose={close} />}
    </>
  );
}

export default function DeadlinesPage() {
  return (
    <Suspense fallback={null}>
      <Radar />
    </Suspense>
  );
}
