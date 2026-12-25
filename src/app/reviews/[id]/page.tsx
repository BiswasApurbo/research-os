"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FormDialog, str, toOptions } from "@/components/form";
import { removeWithUndo, useData } from "@/components/hooks";
import { attempt, toast } from "@/components/toast";
import { Badge, Button, ButtonLink, CopyButton, DemoBadge, Dialog, Empty, Field, Meter, Notice, PageHeader, Panel, Tabs, cx, download, type Tone } from "@/components/ui";
import { newId } from "@/lib/id";
import { ITEM_STATUS, SEVERITY, groupByReviewer, letterLatex, letterMarkdown, progress, splitReview } from "@/lib/reviews";
import type { ReviewItem, ReviewRound } from "@/lib/schema";
import { update } from "@/lib/store";
import { plural, slugify } from "@/lib/text";
import { formatDate, formatWall } from "@/lib/time";
import { RoundForm } from "../_components/round-form";

const TONE: Record<ReviewItem["status"], Tone> = { open: "warn", drafted: "accent", done: "ok", declined: "neutral" };

function PasteReviews({ round, onClose }: { round: ReviewRound; onClose: () => void }) {
  const [text, setText] = useState("");
  const [skipped, setSkipped] = useState<number[]>([]);
  const [warned, setWarned] = useState(false);
  const found = splitReview(text);
  const keep = found.filter((_, i) => !skipped.includes(i));
  return (
    <Dialog open wide onClose={() => (text.trim() && !warned ? setWarned(true) : onClose())} title="Paste reviews">
      <Field label="Review text" help="Copied word for word. “Reviewer 2” on its own line starts a new reviewer; numbered points become separate comments.">
        {(p) => <textarea {...p} data-autofocus rows={8} value={text} onChange={(e) => { setText(e.target.value); setSkipped([]); setWarned(false); }} placeholder={"Reviewer 1\n1. First comment…\n2. Second comment…"} />}
      </Field>
      {found.length > 0 && (
        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-medium">{plural(found.length, "comment")} found. Untick anything that needs no answer.</legend>
          <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded border border-line">
            {found.map((c, i) => (
              <li key={i}>
                <label className="flex gap-3 p-3 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-accent" checked={!skipped.includes(i)} onChange={() => setSkipped((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))} />
                  <span className="min-w-0"><span className="text-soft">{c.reviewer}{c.number && `, ${c.number}`}</span><span className="block break-words whitespace-pre-line">{c.comment}</span></span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      {warned && <p role="alert" className="mt-4 text-sm text-warn">The pasted text has not been added.</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {warned ? <Button variant="danger" onClick={onClose}>Discard text</Button> : <Button variant="quiet" onClick={() => (text.trim() ? setWarned(true) : onClose())}>Cancel</Button>}
        <Button
          variant="primary"
          disabled={keep.length === 0}
          onClick={() => {
            const items = keep.map((c) => ({ ...c, id: newId(), severity: "major" as const, response: "", change: "", location: "", status: "open" as const }));
            if (attempt(() => update("reviews", round.id, (cur) => ({ items: [...cur.items, ...items] })), `${plural(items.length, "comment")} added.`)) onClose();
          }}
        >
          Add {plural(keep.length, "comment")}
        </Button>
      </div>
    </Dialog>
  );
}

function Letter({ round, title, submissionId, onClose }: { round: ReviewRound; title: string; submissionId: string; onClose: () => void }) {
  const [format, setFormat] = useState<"md" | "tex">("md");
  const meta = { title, submissionId };
  const text = format === "md" ? letterMarkdown(round, meta) : letterLatex(round, meta);
  const p = progress(round.items);
  return (
    <Dialog open wide onClose={onClose} title="Response letter">
      <div className="space-y-4">
        {p.missingResponse > 0 && <Notice tone="warn">{plural(p.missingResponse, "comment has", "comments have")} no response. Each is marked [RESPONSE MISSING] in the letter.</Notice>}
        {p.missingLocation > 0 && <Notice tone="warn">{plural(p.missingLocation, "change does", "changes do")} not say where in the manuscript it is.</Notice>}
        <Tabs label="Format" value={format} onChange={setFormat} options={[{ value: "md", label: "Markdown" }, { value: "tex", label: "LaTeX" }]} />
        <pre tabIndex={0} aria-label="Letter preview" className="max-h-96 overflow-auto rounded border border-line bg-page p-3 font-mono text-xs whitespace-pre-wrap">{text}</pre>
        <div className="flex flex-wrap justify-end gap-2"><CopyButton text={text} label="Copy letter" /><Button variant="primary" onClick={() => download(`response-${slugify(round.title)}.${format}`, text)}>Download .{format}</Button></div>
      </div>
    </Dialog>
  );
}

function Detail({ round }: { round: ReviewRound }) {
  const data = useData();
  const router = useRouter();
  const [show, setShow] = useState<"" | ReviewItem["status"]>("");
  const [editing, setEditing] = useState<ReviewItem | "new" | null>(null);
  const [dialog, setDialog] = useState<"round" | "paste" | "letter" | null>(null);
  const m = data.manuscripts.find((x) => x.id === round.manuscriptId);
  const p = progress(round.items);
  const visible = round.items.filter((i) => !show || i.status === show);
  const item = editing === "new" ? null : editing;
  const setItems = (fn: (items: ReviewItem[]) => ReviewItem[]) => update("reviews", round.id, (cur) => ({ items: fn(cur.items) }));
  const removeItem = (i: ReviewItem) => {
    const index = round.items.findIndex((x) => x.id === i.id);
    if (attempt(() => setItems((all) => all.filter((x) => x.id !== i.id))))
      toast("Comment deleted.", { undo: () => setItems((all) => (all.some((x) => x.id === i.id) ? all : [...all.slice(0, index), i, ...all.slice(index)])) });
  };

  return (
    <>
      <PageHeader
        title={round.title}
        intro={
          <>
            <span className="flex flex-wrap items-center gap-2">Round {round.round}<DemoBadge show={round.demo} />{m && <Link href={`/manuscripts/${m.id}`} className="text-accent underline underline-offset-2">{m.title}</Link>}</span>
            <span className="block">{[round.received && `Received ${formatDate(round.received)}`, round.due && `Due ${formatWall(round.due.local, round.due.timezone)}`].filter(Boolean).join(" · ")}</span>
          </>
        }
      >
        <Button variant="primary" disabled={!round.items.length} onClick={() => setDialog("letter")}>Export letter</Button>
        <Button onClick={() => setDialog("round")}>Edit round</Button>
        <Button variant="danger" onClick={() => { removeWithUndo("reviews", round.id, round.title); router.push("/reviews"); }}>Delete</Button>
      </PageHeader>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-full max-w-xs text-sm"><p className="mb-1">{p.resolved} of {p.total} comments resolved</p><Meter value={p.total ? p.resolved / p.total : null} label="Comments resolved" /></div>
        <div className="flex flex-wrap gap-2"><Button onClick={() => setDialog("paste")}>Paste reviews</Button><Button onClick={() => setEditing("new")}>Add one comment</Button></div>
      </div>

      {round.items.length === 0 ? (
        <Empty title="No comments yet" action={<Button variant="primary" onClick={() => setDialog("paste")}>Paste reviews</Button>}>Paste the decision letter to split it into comments, or add them one at a time.</Empty>
      ) : (
        <>
          <Tabs label="Filter by status" value={show} onChange={setShow} options={[{ value: "", label: `All (${round.items.length})` }, ...Object.entries(ITEM_STATUS).map(([value, label]) => ({ value: value as ReviewItem["status"], label: `${label} (${round.items.filter((i) => i.status === value).length})` }))]} />
          {visible.length === 0 && <p className="text-sm text-soft">No comment has this status.</p>}
          {groupByReviewer(visible).map((g) => (
            <Panel key={g.reviewer} title={g.reviewer} flush>
              <ul className="divide-y divide-line">
                {g.items.map((i) => (
                  <li key={i.id} className="space-y-3 p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex flex-wrap items-center gap-2"><span className="font-medium">Comment {i.number || round.items.filter((x) => x.reviewer === i.reviewer).indexOf(i) + 1}</span><span className="text-soft">{SEVERITY[i.severity]}</span><Badge tone={TONE[i.status]}>{ITEM_STATUS[i.status]}</Badge></p>
                      <div className="flex flex-wrap gap-1">
                        {i.status === "drafted" && <Button small onClick={() => attempt(() => setItems((all) => all.map((x) => (x.id === i.id ? { ...x, status: "done" } : x))))}>Mark done</Button>}
                        <Button small variant={i.response ? "quiet" : "secondary"} aria-label={`${i.response ? "Edit" : "Respond to"} comment ${i.number}`} onClick={() => setEditing(i)}>{i.response ? "Edit" : "Respond"}</Button>
                        <Button small variant="quiet" aria-label={`Delete comment ${i.number}`} onClick={() => removeItem(i)}>Delete</Button>
                      </div>
                    </div>
                    <blockquote className="border-l-2 border-line-strong pl-3 break-words whitespace-pre-line text-soft">{i.comment}</blockquote>
                    <dl className="grid gap-3 sm:grid-cols-3">
                      {[["Response", i.response], ["Change made", i.change], ["Location in manuscript", i.location]].map(([k, v]) => <div key={k}><dt className="text-soft">{k}</dt><dd className={cx("break-words whitespace-pre-line", !v && "text-soft")}>{v || "Not written yet"}</dd></div>)}
                    </dl>
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
        </>
      )}

      {editing && (
        <FormDialog
          title={item ? "Edit comment and response" : "Add comment"}
          submitLabel={item ? "Save" : "Add comment"}
          onClose={() => setEditing(null)}
          fields={[
            { name: "reviewer", label: "Reviewer", required: true, half: true, suggestions: [...new Set(round.items.map((i) => i.reviewer))] },
            { name: "number", label: "Number", half: true, placeholder: "1.2" },
            { name: "comment", label: "Comment, word for word", type: "textarea", rows: 4, required: true },
            { name: "response", label: "Response", type: "textarea", rows: 4 },
            { name: "change", label: "Change made", type: "textarea", rows: 2 },
            { name: "location", label: "Location in manuscript", placeholder: "Section 4.2, page 7" },
            { name: "severity", label: "Severity", type: "select", half: true, options: toOptions(SEVERITY) },
            { name: "status", label: "Status", type: "select", half: true, options: toOptions(ITEM_STATUS) },
          ]}
          initial={{ reviewer: item?.reviewer ?? "", number: item?.number ?? "", comment: item?.comment ?? "", response: item?.response ?? "", change: item?.change ?? "", location: item?.location ?? "", severity: item?.severity ?? "major", status: item?.status ?? "open" }}
          validate={(v): Record<string, string> => ((v.status === "done" || v.status === "declined") && !str(v.response) ? { response: "Write a response before closing this comment." } : {})}
          onSave={(v) => {
            const response = str(v.response);
            const status = str(v.status) as ReviewItem["status"];
            const values = { reviewer: str(v.reviewer), number: str(v.number), comment: str(v.comment), response, change: str(v.change), location: str(v.location), severity: str(v.severity) as ReviewItem["severity"], status: status === "open" && response ? ("drafted" as const) : status };
            setItems((all) => (item ? all.map((x) => (x.id === item.id ? { ...x, ...values } : x)) : [...all, { id: newId(), ...values }]));
          }}
        />
      )}
      {dialog === "round" && <RoundForm round={round} onClose={() => setDialog(null)} />}
      {dialog === "paste" && <PasteReviews round={round} onClose={() => setDialog(null)} />}
      {dialog === "letter" && <Letter round={round} title={m?.title ?? ""} submissionId={m?.submissionId ?? ""} onClose={() => setDialog(null)} />}
    </>
  );
}

export default function ReviewPage() {
  const { id } = useParams<{ id: string }>();
  const round = useData().reviews.find((x) => x.id === id);
  if (!round) return <Empty title="This review round is not here" action={<ButtonLink href="/reviews">See all rounds</ButtonLink>}>It may have been deleted, or it was saved in another browser.</Empty>;
  return <Detail key={round.id} round={round} />;
}
