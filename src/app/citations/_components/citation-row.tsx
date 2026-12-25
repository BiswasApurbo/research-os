"use client";
import { memo } from "react";
import { removeWithUndo } from "@/components/hooks";
import { attempt, toast } from "@/components/toast";
import { Badge, Button, CopyButton, DemoBadge, ExternalLink } from "@/components/ui";
import { plainIdentifier } from "@/lib/bibtex";
import { authorLine, doiOf, doiUrl, keyProblem, makeCiteKey, venueOf, yearOf } from "@/lib/citations";
import type { Citation } from "@/lib/schema";
import { getState, update } from "@/lib/store";
import { nameOf, otherKeys, STATUS_LABELS, toBibtex } from "./shared";

function regenerateKey(id: string) {
  attempt(() => {
    const c = getState().data.citations.find((x) => x.id === id);
    if (!c) throw new Error("This record no longer exists.");
    const key = makeCiteKey(c.fields, otherKeys(id));
    if (key === c.key) return toast("The key already matches the author, year and title.");
    update("citations", id, { key });
    toast(`Key changed from ${c.key} to ${key}. Update any \\cite commands that use it.`, {
      undo: () => {
        if (keyProblem(c.key, otherKeys(id))?.includes("in use")) throw new Error(`The key ${c.key} has been taken since.`);
        update("citations", id, { key: c.key });
      },
    });
  });
}

type Props = {
  citation: Citation;
  open: boolean;
  duplicate: boolean;
  /** Manuscripts whose claims rest on this record, joined for display. */
  citedBy: string;
  onToggle: (id: string) => void;
  onEdit: (id: string) => void;
};

export const CitationRow = memo(function CitationRow({ citation: c, open, duplicate, citedBy, onToggle, onEdit }: Props) {
  const doi = doiOf(c.fields);
  const url = plainIdentifier(c.fields.url ?? "");
  const name = nameOf(c);
  const where = [venueOf(c.fields), yearOf(c.fields)].filter(Boolean).join(", ");
  const authors = authorLine(c.fields);
  return (
    <li id={c.id} className="scroll-mt-20 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <h2>
            <button type="button" aria-expanded={open} aria-controls={`${c.id}-more`} onClick={() => onToggle(c.id)} className="flex w-full items-start gap-2 text-left text-base font-medium hover:text-accent">
              <span aria-hidden="true" className="w-3 shrink-0 text-soft">{open ? "−" : "+"}</span>
              <span className="min-w-0 break-words">{name}</span>
            </button>
          </h2>
          <div className="space-y-1 pl-5">
            <p className="break-words text-soft">{authors || "No authors recorded"}</p>
            {where && <p className="break-words text-soft">{where}</p>}
            <p className="font-mono text-xs break-all">{c.key}</p>
            {doi ? (
              <p><ExternalLink url={doiUrl(doi)}>doi.org/{doi}</ExternalLink></p>
            ) : (
              url && <p><ExternalLink url={url} /></p>
            )}
            {(c.tags.length > 0 || c.demo || duplicate) && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <DemoBadge show={c.demo} />
                {duplicate && <Badge tone="warn">Possible duplicate</Badge>}
                {c.tags.map((t) => <span key={t} className="max-w-full rounded bg-raised px-1.5 py-0.5 text-xs break-words text-soft">{t}</span>)}
              </div>
            )}
          </div>
        </div>
        <select
          aria-label={`Reading status of ${name}`}
          value={c.status}
          onChange={(e) => attempt(() => update("citations", c.id, { status: e.target.value as Citation["status"] }))}
          className="ml-5 min-h-10 w-32 shrink-0 rounded-md border border-line-strong/70 bg-page px-2 text-base sm:ml-0 sm:text-sm"
        >
          {Object.entries(STATUS_LABELS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </div>
      <div id={`${c.id}-more`} hidden={!open} className="mt-4 space-y-4 sm:pl-5">
        {open && (
          <>
            <div className="flex flex-wrap gap-2">
              <Button small onClick={() => onEdit(c.id)}>Edit</Button>
              <CopyButton text={toBibtex([c])} label="Copy BibTeX" />
              <Button small onClick={() => regenerateKey(c.id)}>Regenerate key</Button>
              <Button small variant="danger" onClick={() => attempt(() => removeWithUndo("citations", c.id, name))}>Delete</Button>
            </div>
            {citedBy && <p className="text-sm break-words text-soft">Supports claims in: {citedBy}. Deleting this record leaves those claims without a source.</p>}
            <div className="text-sm">
              <h3 className="font-medium">Notes</h3>
              <p className="break-words whitespace-pre-wrap text-soft">{c.notes || "No notes yet."}</p>
            </div>
            <div className="text-sm">
              <h3 className="font-medium">BibTeX fields</h3>
              <dl className="mt-1 divide-y divide-line rounded-md border border-line font-mono text-xs">
                {[["entry type", c.type], ...Object.entries(c.fields)].map(([field, value]) => (
                  <div key={field} className="gap-3 px-3 py-2 sm:grid sm:grid-cols-[8rem_minmax(0,1fr)]">
                    <dt className="break-words text-soft">{field}</dt>
                    <dd className="min-w-0 break-words">{value || "(empty)"}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </>
        )}
      </div>
    </li>
  );
});
