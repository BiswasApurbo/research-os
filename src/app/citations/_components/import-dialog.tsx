"use client";
import { useMemo, useState } from "react";
import { useData } from "@/components/hooks";
import { attempt, toast } from "@/components/toast";
import { Badge, Button, Dialog, Field, Notice } from "@/components/ui";
import { parseBibtex } from "@/lib/bibtex";
import { assignKeys, authorLine, reviewImport, titleOf, yearOf } from "@/lib/citations";
import { createMany } from "@/lib/store";
import { plural } from "@/lib/text";

/** Older .bib files are often Latin-1, which would otherwise turn accents into �. */
async function readBib(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Keep this mounted: closing it by accident then loses nothing. */
export function ImportDialog({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<ReturnType<typeof parseBibtex> | null>(null);
  const [choices, setChoices] = useState<Record<number, boolean>>({});
  const { citations } = useData();

  const rows = useMemo(() => (parsed ? reviewImport(parsed.entries, citations) : []), [parsed, citations]);
  const included = rows.map((r, i) => choices[i] ?? !r.duplicate);
  const chosen = rows.flatMap((r, i) => (included[i] ? [i] : []));
  const keys = new Map<number, string>();
  assignKeys(chosen.map((i) => rows[i].entry), citations.map((c) => c.key)).forEach((key, n) => keys.set(chosen[n], key));
  const duplicates = rows.filter((r) => r.duplicate).length;

  const preview = (source: string) => {
    setParsed(parseBibtex(source));
    setChoices({});
  };
  const setAll = (value: (i: number) => boolean) => setChoices(Object.fromEntries(rows.map((_, i) => [i, value(i)])));
  const commit = () => {
    const values = chosen.map((i) => ({ type: rows[i].entry.type, key: keys.get(i)!, fields: rows[i].entry.fields }));
    if (!attempt(() => createMany("citations", values))) return;
    toast(`Imported ${plural(values.length, "citation")}.`);
    setText("");
    setParsed(null);
    setChoices({});
    onImported();
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title="Import BibTeX" wide>
      {!parsed ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            preview(text);
          }}
        >
          <Field label="Choose a .bib file" help="The file is read in this browser and is not uploaded.">
            {(a) => (
              <input
                {...a}
                type="file"
                accept=".bib,.bibtex,.txt,text/plain,application/x-bibtex"
                onChange={(e) => {
                  const input = e.currentTarget;
                  const file = input.files?.[0];
                  if (!file) return;
                  readBib(file).then(
                    (content) => {
                      setText(content);
                      preview(content);
                    },
                    () => toast("That file could not be read.", { tone: "bad" }),
                  );
                  input.value = "";
                }}
              />
            )}
          </Field>
          <Field label="Or paste BibTeX">
            {({ className, ...a }) => <textarea {...a} className={`${className} font-mono`} rows={10} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} />}
          </Field>
          <div className="flex justify-end">
            <Button variant="primary" type="submit" disabled={!text.trim()}>Preview</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <p role="status" className="text-sm">
            Found {plural(rows.length, "entry", "entries")}
            {duplicates > 0 && `, ${duplicates} of which ${duplicates === 1 ? "looks like a duplicate and is" : "look like duplicates and are"} left out unless you tick ${duplicates === 1 ? "it" : "them"}`}. Nothing is saved yet, and existing records are never changed.
          </p>
          {parsed.errors.length > 0 && (
            <Notice tone="warn">
              <p className="font-medium">{plural(parsed.errors.length, "problem")} in the file</p>
              <ul className="mt-1 max-h-40 list-disc space-y-1 overflow-y-auto pl-5 break-words" tabIndex={0} aria-label="Problems in the file">
                {parsed.errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </Notice>
          )}
          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap gap-2">
                <Button small onClick={() => setAll(() => true)}>Tick all</Button>
                <Button small onClick={() => setAll(() => false)}>Untick all</Button>
                {duplicates > 0 && <Button small onClick={() => setAll((i) => !rows[i].duplicate)}>Tick only new ones</Button>}
              </div>
              <ul className="divide-y divide-line rounded-md border border-line">
                {rows.map(({ entry, duplicate }, i) => {
                  const key = keys.get(i);
                  return (
                    <li key={i}>
                      <label className="flex cursor-pointer items-start gap-3 p-3 text-sm hover:bg-raised/50">
                        <input type="checkbox" className="mt-1 size-4 shrink-0 accent-accent" checked={included[i]} onChange={(e) => setChoices((c) => ({ ...c, [i]: e.target.checked }))} />
                        <span className="min-w-0 flex-1 space-y-1 break-words">
                          <span className="block font-medium">{i + 1}. {titleOf(entry.fields) || "No title"}</span>
                          <span className="block text-soft">{[authorLine(entry.fields, 3), yearOf(entry.fields), entry.type].filter(Boolean).join(" · ")}</span>
                          <span className="block font-mono text-xs break-all">{key ?? (entry.key || "No key")}</span>
                          {key !== undefined && key !== entry.key && (
                            <span className="block text-xs text-warn">
                              {entry.key ? `Key changed from ${entry.key}, which is already taken or not usable.` : "The entry had no key, so this one was made for it."}
                            </span>
                          )}
                          {duplicate && (
                            <span className="block space-x-2">
                              <Badge tone="warn">Possible duplicate</Badge>
                              <span className="text-xs text-soft">{duplicate}</span>
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap justify-end gap-2 border-t border-line bg-surface px-5 py-3">
            <Button variant="quiet" onClick={() => setParsed(null)}>Back</Button>
            <Button variant="primary" disabled={!chosen.length} onClick={commit}>Import {plural(chosen.length, "citation")}</Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
