"use client";
import { FormDialog, str, toOptions, type FieldSpec, type FormValues } from "@/components/form";
import { toast } from "@/components/toast";
import { keyProblem, makeCiteKey, normalizeDoi } from "@/lib/citations";
import type { Citation } from "@/lib/schema";
import { create, update } from "@/lib/store";
import { safeUrl } from "@/lib/text";
import { otherKeys, STATUS_LABELS } from "./shared";

const TYPES = ["article", "inproceedings", "book", "incollection", "phdthesis", "mastersthesis", "techreport", "unpublished", "misc", "online"];
const FIELDS = ["title", "author", "year", "journal", "booktitle", "doi", "url"] as const;

/** The form's edits applied to the raw fields. Fields it does not show, and ones left alone, stay as they were. */
function applyEdits(fields: Record<string, string>, initial: FormValues, v: FormValues): Record<string, string> {
  const out = { ...fields };
  for (const name of FIELDS) {
    if (v[name] === initial[name]) continue;
    if (str(v[name])) out[name] = str(v[name]);
    else delete out[name];
  }
  return out;
}

export function CitationForm({ citation, onClose, onSaved }: { citation: Citation | null; onClose: () => void; onSaved?: (id: string) => void }) {
  const f = citation?.fields ?? {};
  const type = citation?.type ?? "article";
  const initial: FormValues = {
    ...Object.fromEntries(FIELDS.map((name) => [name, f[name] ?? ""])),
    type,
    tags: citation?.tags.join(", ") ?? "",
    status: citation?.status ?? "to_read",
    notes: citation?.notes ?? "",
    key: citation?.key ?? "",
  };
  const specs: FieldSpec[] = [
    { name: "title", label: "Title", required: !citation || !!f.title, help: "Stored as BibTeX, so write \\& for an ampersand and {DNA} to protect capitals." },
    { name: "author", label: "Authors", help: "Separate names with “and”, for example: Last, First and Last, First. Put an organisation in {braces}." },
    { name: "type", label: "Entry type", type: "select", half: true, options: [...new Set([type, ...TYPES])].map((t) => ({ value: t, label: t })) },
    { name: "year", label: "Year", half: true },
    { name: "journal", label: "Journal", half: true },
    { name: "booktitle", label: "Book or proceedings title", half: true },
    { name: "doi", label: "DOI", half: true, placeholder: "10.xxxx/xxxxx" },
    { name: "url", label: "URL", half: true, placeholder: "https://" },
    { name: "tags", label: "Tags", half: true, help: "Separate with commas." },
    { name: "status", label: "Reading status", type: "select", half: true, options: toOptions(STATUS_LABELS) },
    { name: "notes", label: "Notes", type: "textarea" },
    { name: "key", label: "Citation key", mono: true, help: "Leave blank to build one from the author, year and title." },
  ];

  const keyIssue = (v: FormValues) => {
    const key = str(v.key);
    return key && key !== citation?.key ? keyProblem(key, otherKeys(citation?.id ?? null)) : null;
  };
  const validate = (v: FormValues) => {
    const errors: Record<string, string> = {};
    // Imported values may be unusual; only what was typed here is checked.
    if (v.doi !== initial.doi && str(v.doi) && !normalizeDoi(str(v.doi))) errors.doi = "A DOI starts with 10. and contains a slash.";
    if (v.url !== initial.url && str(v.url) && !safeUrl(str(v.url))) errors.url = "Enter a full link starting with https://";
    const issue = keyIssue(v);
    if (issue) errors.key = issue;
    return errors;
  };
  const save = (v: FormValues) => {
    const fields = applyEdits(f, initial, v);
    const tags = str(v.tags).split(",").map((t) => t.trim()).filter((t, i, all) => t && all.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i);
    const values = {
      type: str(v.type),
      key: str(v.key) || makeCiteKey(fields, otherKeys(citation?.id ?? null)),
      tags,
      status: v.status as Citation["status"],
      notes: str(v.notes),
    };
    if (citation) {
      update("citations", citation.id, (latest) => ({ ...values, fields: applyEdits(latest.fields, initial, v) }));
      toast("Citation saved.");
    } else {
      const made = create("citations", { ...values, fields });
      toast(`Added as ${made.key}.`);
      onSaved?.(made.id);
    }
  };

  return <FormDialog title={citation ? "Edit citation" : "Add citation"} submitLabel={citation ? "Save" : "Add citation"} fields={specs} initial={initial} validate={validate} onSave={save} onClose={onClose} />;
}
