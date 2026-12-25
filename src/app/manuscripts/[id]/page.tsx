"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { FormDialog, str, type FieldSpec, type FormValues } from "@/components/form";
import { removeWithUndo, useData, useNow } from "@/components/hooks";
import { attempt, toast } from "@/components/toast";
import { Badge, Button, ButtonLink, DemoBadge, Empty, ExternalLink, Field, PageHeader, Panel, cx } from "@/components/ui";
import { traceClaim } from "@/lib/claims";
import { newId } from "@/lib/id";
import { STATUS_LABEL, changeStatus, diffLines, nextStatuses } from "@/lib/manuscripts";
import { MANUSCRIPT_STATUSES, type Claim, type ClaimSource, type Data, type Manuscript, type ManuscriptStatus } from "@/lib/schema";
import { update } from "@/lib/store";
import { plural } from "@/lib/text";
import { countdown, formatDate, formatInstant, formatWall, localDate, localTimeZone, wallToInstant } from "@/lib/time";
import { StatusBadge, VENUE_TYPES, manuscriptFields, manuscriptPatch, manuscriptValues } from "../_components/common";

type ListKey = "coauthors" | "deadlines" | "versions" | "claims";
type Item = { id: string };
type Editing = { list: ListKey; item: Item | null } | null;

const encodeSource = (s: ClaimSource) =>
  s.kind === "experiment" ? JSON.stringify([s.kind, s.experimentId, s.metric]) : s.kind === "verification" ? JSON.stringify([s.kind, s.verificationId]) : s.kind === "citation" ? JSON.stringify([s.kind, s.citationId]) : "";
function decodeSource(v: string): ClaimSource {
  if (!v) return { kind: "none" };
  const [kind, id, metric] = JSON.parse(v) as string[];
  if (kind === "experiment") return { kind, experimentId: id, metric };
  if (kind === "verification") return { kind, verificationId: id };
  return { kind: "citation", citationId: id };
}

function sourceOptions(data: Data, current?: ClaimSource) {
  const out = [
    { value: "", label: "No source yet" },
    ...data.experiments.flatMap((e) => e.metrics.map((m) => ({ value: encodeSource({ kind: "experiment", experimentId: e.id, metric: m.name }), label: `Experiment: ${e.name}, ${m.name}` }))),
    ...data.verifications.map((v) => ({ value: encodeSource({ kind: "verification", verificationId: v.id }), label: `Verification: ${v.title}` })),
    ...data.citations.map((c) => ({ value: encodeSource({ kind: "citation", citationId: c.id }), label: `Citation: ${c.key}` })),
  ];
  const now = current ? encodeSource(current) : "";
  return out.some((o) => o.value === now) ? out : [...out, { value: now, label: "Current source (metric no longer exists)" }];
}

function listForm(list: ListKey, item: Item | null, m: Manuscript, data: Data, today: string): { noun: string; fields: FieldSpec[]; initial: FormValues; read: (v: FormValues) => object } {
  const get = <T,>() => item as T | null;
  switch (list) {
    case "coauthors": {
      const c = get<Manuscript["coauthors"][number]>();
      return {
        noun: "coauthor",
        fields: [
          { name: "name", label: "Name", required: true, half: true },
          { name: "affiliation", label: "Affiliation", half: true },
          { name: "contribution", label: "Contribution" },
          { name: "corresponding", label: "Corresponding author", type: "checkbox" },
        ],
        initial: { name: c?.name ?? "", affiliation: c?.affiliation ?? "", contribution: c?.contribution ?? "", corresponding: c?.corresponding ?? false },
        read: (v) => ({ name: str(v.name), affiliation: str(v.affiliation), contribution: str(v.contribution), corresponding: v.corresponding === true }),
      };
    }
    case "deadlines": {
      const d = get<Manuscript["deadlines"][number]>();
      return {
        noun: "deadline",
        fields: [
          { name: "label", label: "What is due", required: true, placeholder: "Revision due" },
          { name: "local", label: "Date and time", type: "datetime-local", required: true, half: true },
          { name: "timezone", label: "Timezone of that time", type: "timezone", required: true, half: true },
        ],
        initial: { label: d?.label ?? "", local: d?.local ?? "", timezone: d?.timezone ?? localTimeZone() },
        read: (v) => ({ label: str(v.label), local: str(v.local).slice(0, 16), timezone: str(v.timezone), done: d?.done ?? false }),
      };
    }
    case "versions": {
      const x = get<Manuscript["versions"][number]>();
      return {
        noun: "draft",
        fields: [
          { name: "label", label: "Version name", required: true, half: true, placeholder: `v${m.versions.length + 1}` },
          { name: "date", label: "Date", type: "date", required: true, half: true },
          { name: "summary", label: "What changed", type: "textarea", rows: 2 },
          { name: "link", label: "Link to the file", type: "url" },
          { name: "content", label: "Text snapshot", type: "textarea", rows: 8, mono: true, help: "Paste the abstract or full text to compare drafts line by line later." },
        ],
        initial: { label: x?.label ?? "", date: x?.date ?? today, summary: x?.summary ?? "", link: x?.link ?? "", content: x?.content ?? "" },
        read: (v) => ({ label: str(v.label), date: str(v.date), summary: str(v.summary), link: str(v.link), content: v.content }),
      };
    }
    case "claims": {
      const c = get<Claim>();
      return {
        noun: "claim",
        fields: [
          { name: "text", label: "Claim", type: "textarea", rows: 3, required: true, placeholder: "Our model reaches an F1 of 0.918 on the test set." },
          { name: "reported", label: "Number as printed", half: true, help: "Keep the exact decimals; they set the rounding tolerance.", placeholder: "0.918 or 91.8%" },
          { name: "location", label: "Where in the paper", half: true, placeholder: "Abstract" },
          { name: "source", label: "Evidence", type: "select", options: sourceOptions(data, c?.source) },
        ],
        initial: { text: c?.text ?? "", reported: c?.reported ?? "", location: c?.location ?? "", source: c ? encodeSource(c.source) : "" },
        read: (v) => ({ text: str(v.text), reported: str(v.reported), location: str(v.location), source: decodeSource(str(v.source)) }),
      };
    }
  }
}

function Rows<T extends Item>({ items, empty, render, name, onEdit, onRemove }: { items: T[]; empty: string; render: (t: T) => ReactNode; name: (t: T) => string; onEdit: (t: T) => void; onRemove: (t: T) => void }) {
  if (!items.length) return <p className="p-4 text-sm text-soft">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((t) => (
        <li key={t.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-3">
          <div className="min-w-0 flex-1 basis-60 text-sm break-words">{render(t)}</div>
          <div className="flex gap-1">
            <Button small variant="quiet" aria-label={`Edit ${name(t)}`} onClick={() => onEdit(t)}>Edit</Button>
            <Button small variant="quiet" aria-label={`Delete ${name(t)}`} onClick={() => onRemove(t)}>Delete</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function DraftDiff({ versions }: { versions: Manuscript["versions"] }) {
  const withText = versions.filter((v) => v.content.trim());
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  if (withText.length < 2) return <p className="border-t border-line p-4 text-sm text-soft">Add a text snapshot to two drafts to compare them.</p>;
  const from = withText.find((v) => v.id === a) ?? withText[withText.length - 2];
  const to = withText.find((v) => v.id === b) ?? withText[withText.length - 1];
  const diff = diffLines(from.content, to.content);
  const n = (k: string) => diff?.filter((l) => l.kind === k).length ?? 0;
  return (
    <div className="border-t border-line p-4">
      <h3 className="mb-2 font-medium">Compare drafts</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {([["From", from.id, setA], ["To", to.id, setB]] as const).map(([label, value, onChange]) => (
          <Field key={label} label={label}>
            {(p) => <select {...p} value={value} onChange={(e) => onChange(e.target.value)}>{withText.map((v) => <option key={v.id} value={v.id}>{v.label} ({formatDate(v.date)})</option>)}</select>}
          </Field>
        ))}
      </div>
      {diff === null ? (
        <p className="mt-3 text-sm text-warn">These drafts are too long to compare here.</p>
      ) : (
        <>
          <p className="mt-3 text-sm text-soft">{plural(n("added"), "line")} added, {n("removed")} removed.</p>
          <div className="mt-2 max-h-80 overflow-auto rounded border border-line bg-page p-2 font-mono text-xs leading-5" tabIndex={0} role="region" aria-label="Line comparison">
            {diff.map((l, i) => (
              <div key={i} className={cx("whitespace-pre-wrap break-words", l.kind === "added" && "bg-ok/10 text-ok", l.kind === "removed" && "bg-bad/10 text-bad")}>
                <span aria-hidden="true">{l.kind === "added" ? "+ " : l.kind === "removed" ? "− " : "  "}</span>
                {l.kind !== "same" && <span className="sr-only">{l.kind}: </span>}
                {l.text}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Detail({ m }: { m: Manuscript }) {
  const data = useData();
  const now = useNow();
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const [form, setForm] = useState<"details" | "status" | null>(null);

  const saveItem = (list: ListKey, id: string | null, values: object) =>
    update("manuscripts", m.id, (cur) => {
      const items = cur[list] as Item[];
      return { [list]: id ? items.map((x) => (x.id === id ? { ...x, ...values } : x)) : [...items, { ...values, id: newId() }] };
    });
  const removeItem = (list: ListKey, item: Item) => {
    const index = (m[list] as Item[]).findIndex((x) => x.id === item.id);
    if (!attempt(() => update("manuscripts", m.id, (cur) => ({ [list]: (cur[list] as Item[]).filter((x) => x.id !== item.id) })))) return;
    toast("Deleted.", {
      undo: () => update("manuscripts", m.id, (cur) => {
        const items = cur[list] as Item[];
        return items.some((x) => x.id === item.id) ? {} : { [list]: [...items.slice(0, index), item, ...items.slice(index)] };
      }),
    });
  };
  const setStatus = (to: ManuscriptStatus, note = "") => update("manuscripts", m.id, (cur) => changeStatus(cur, to, new Date().toISOString(), newId(), note));

  const project = data.projects.find((p) => p.id === m.projectId);
  const deadlines = [...m.deadlines].sort((a, b) => wallToInstant(a.local, a.timezone) - wallToInstant(b.local, b.timezone));
  const linked = [
    ...data.reviews.filter((r) => r.manuscriptId === m.id).map((r) => ({ id: r.id, kind: "Review round", label: r.title, href: `/reviews/${r.id}` })),
    ...data.verifications.filter((r) => r.manuscriptId === m.id).map((r) => ({ id: r.id, kind: "Verification", label: r.title, href: `/verifier?open=${r.id}` })),
    ...data.figures.filter((r) => r.manuscriptId === m.id).map((r) => ({ id: r.id, kind: "Figure", label: r.name, href: `/figures#${r.id}` })),
    ...data.deadlines.filter((r) => r.manuscriptId === m.id).map((r) => ({ id: r.id, kind: "Venue deadline", label: r.venue, href: `/deadlines#${r.id}` })),
  ];
  const lf = editing && listForm(editing.list, editing.item, m, data, localDate(now));
  const add = (list: ListKey, label: string) => <Button small onClick={() => setEditing({ list, item: null })}>{label}</Button>;
  const edit = (list: ListKey) => (item: Item) => setEditing({ list, item });

  return (
    <>
      <PageHeader
        title={m.title}
        intro={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={m.status} /> <DemoBadge show={m.demo} />
            <span>{m.venue || "No venue chosen"} · {VENUE_TYPES[m.venueType]}</span>
          </span>
        }
      >
        <Button onClick={() => setForm("details")}>Edit details</Button>
        <Button
          variant="danger"
          onClick={() => {
            removeWithUndo("manuscripts", m.id, m.title);
            router.push("/manuscripts");
          }}
        >
          Delete
        </Button>
      </PageHeader>

      <Panel title="Status">
        <ol className="flex flex-wrap gap-x-1 gap-y-2 text-sm">
          {m.statusHistory.map((h, i) => (
            <li key={h.id} className="flex items-center gap-1">
              {i > 0 && <span aria-hidden="true" className="px-1 text-soft">→</span>}
              <span className="rounded bg-raised px-2 py-1">
                {STATUS_LABEL[h.status]} <span className="text-soft">{formatDate(localDate(Date.parse(h.at)))}</span>
                {h.note && <span className="block text-xs text-soft">{h.note}</span>}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {nextStatuses(m.status).map((s) => (
            <Button key={s} onClick={() => attempt(() => setStatus(s), `Marked as ${STATUS_LABEL[s].toLowerCase()}.`)}>
              {s === "draft" ? "Rework as a draft" : `Mark as ${STATUS_LABEL[s].toLowerCase()}`}
            </Button>
          ))}
          <Button variant="quiet" onClick={() => setForm("status")}>Correct status</Button>
        </div>
      </Panel>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Panel title="Claims and evidence" flush actions={add("claims", "Add claim")}>
            <Rows
              items={m.claims}
              empty="List the claims that carry numbers and link each to an experiment, verification or citation. Numbers are re-checked against their source."
              name={(c) => `claim: ${c.text}`}
              onEdit={edit("claims")}
              onRemove={(c) => removeItem("claims", c)}
              render={(c) => {
                const t = traceClaim(c, data);
                return (
                  <>
                    <p>{c.text}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-soft">
                      <Badge tone={t.tone}>{t.label}</Badge>
                      <span>{[c.location, t.detail].filter(Boolean).join(". ")}</span>
                      {c.source.kind === "experiment" && <Link className="text-accent underline" href={`/experiments/${c.source.experimentId}`}>Open experiment</Link>}
                      {c.source.kind === "verification" && <Link className="text-accent underline" href={`/verifier?open=${c.source.verificationId}`}>Open verification</Link>}
                      {c.source.kind === "citation" && <Link className="text-accent underline" href={`/citations#${c.source.citationId}`}>Open citation</Link>}
                    </p>
                  </>
                );
              }}
            />
          </Panel>

          <Panel title="Drafts" flush actions={add("versions", "Add draft")}>
            <Rows
              items={[...m.versions].reverse()}
              empty="Record each version you send or share, with what changed."
              name={(v) => v.label}
              onEdit={edit("versions")}
              onRemove={(v) => removeItem("versions", v)}
              render={(v) => (
                <>
                  <p><span className="font-medium">{v.label}</span> <span className="text-soft">{formatDate(v.date)}</span></p>
                  {v.summary && <p className="whitespace-pre-line">{v.summary}</p>}
                  {v.link && <ExternalLink url={v.link} />}
                </>
              )}
            />
            {m.versions.length > 0 && <DraftDiff versions={m.versions} />}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel title="Deadlines" flush actions={add("deadlines", "Add deadline")}>
            <Rows
              items={deadlines}
              empty="No deadlines for this manuscript."
              name={(d) => d.label}
              onEdit={edit("deadlines")}
              onRemove={(d) => removeItem("deadlines", d)}
              render={(d) => {
                const c = countdown(wallToInstant(d.local, d.timezone), now);
                return (
                  <label className="flex items-start gap-2">
                    <input type="checkbox" className="mt-1 size-4 accent-accent" checked={d.done} onChange={(e) => attempt(() => saveItem("deadlines", d.id, { done: e.target.checked }))} />
                    <span className={d.done ? "text-soft line-through" : ""}>
                      <span className="block font-medium">{d.label}</span>
                      <span className="block text-soft">{formatWall(d.local, d.timezone)}</span>
                      {!d.done && <span className={cx("block", c.past && "text-bad")}>{c.past ? `Overdue, ${c.label}` : `In ${c.label}`}</span>}
                    </span>
                  </label>
                );
              }}
            />
          </Panel>

          <Panel title="Coauthors" flush actions={add("coauthors", "Add coauthor")}>
            <Rows
              items={m.coauthors}
              empty="No coauthors listed."
              name={(c) => c.name}
              onEdit={edit("coauthors")}
              onRemove={(c) => removeItem("coauthors", c)}
              render={(c) => (
                <>
                  <p className="font-medium">{c.name}{c.corresponding && <span className="font-normal text-soft"> (corresponding)</span>}</p>
                  <p className="text-soft">{[c.affiliation, c.contribution].filter(Boolean).join(" · ")}</p>
                </>
              )}
            />
          </Panel>

          <Panel title="Details">
            <dl className="space-y-3 text-sm">
              {[
                ["Submission ID", m.submissionId],
                ["Project", project?.name],
                ["Fallback venues", m.fallbackVenues],
                ["Last edited", formatInstant(Date.parse(m.updatedAt))],
              ].map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd className="break-words">{v || "Not set"}</dd></div>)}
              {m.notes && <div><dt className="text-soft">Notes</dt><dd className="whitespace-pre-line break-words">{m.notes}</dd></div>}
            </dl>
          </Panel>

          <Panel title="Linked records">
            {linked.length ? (
              <ul className="space-y-2 text-sm">
                {linked.map((l) => <li key={l.id}><span className="block text-soft">{l.kind}</span><Link href={l.href} className="text-accent underline underline-offset-2">{l.label}</Link></li>)}
              </ul>
            ) : (
              <p className="text-sm text-soft">Reviews, verifications, figures and venue deadlines linked to this paper appear here.</p>
            )}
          </Panel>
        </div>
      </div>

      {editing && lf && (
        <FormDialog
          title={`${editing.item ? "Edit" : "Add"} ${lf.noun}`}
          fields={lf.fields}
          initial={lf.initial}
          submitLabel={editing.item ? "Save" : `Add ${lf.noun}`}
          onClose={() => setEditing(null)}
          onSave={(v) => saveItem(editing.list, editing.item?.id ?? null, lf.read(v))}
        />
      )}
      {form === "details" && (
        <FormDialog title="Edit details" fields={manuscriptFields(data)} initial={manuscriptValues(m)} onClose={() => setForm(null)} onSave={(v) => update("manuscripts", m.id, manuscriptPatch(v))} />
      )}
      {form === "status" && (
        <FormDialog
          title="Correct status"
          fields={[
            { name: "status", label: "Status", type: "select", options: MANUSCRIPT_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] })), help: "Use this to fix a mistake or skip a step. The history records it as a correction." },
            { name: "note", label: "Reason" },
          ]}
          initial={{ status: m.status, note: "" }}
          onClose={() => setForm(null)}
          onSave={(v) => setStatus(str(v.status) as ManuscriptStatus, str(v.note))}
        />
      )}
    </>
  );
}

export default function ManuscriptPage() {
  const { id } = useParams<{ id: string }>();
  const m = useData().manuscripts.find((x) => x.id === id);
  if (!m) return <Empty title="This manuscript is not here" action={<ButtonLink href="/manuscripts">See all manuscripts</ButtonLink>}>It may have been deleted, or it was saved in another browser.</Empty>;
  return <Detail key={m.id} m={m} />;
}
