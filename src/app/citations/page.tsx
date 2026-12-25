"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useData } from "@/components/hooks";
import { Button, Empty, Field, PageHeader, download } from "@/components/ui";
import { findDuplicates, searchCitations } from "@/lib/citations";
import { plural } from "@/lib/text";
import { CitationForm } from "./_components/citation-form";
import { CitationRow } from "./_components/citation-row";
import { DuplicatesPanel } from "./_components/duplicates";
import { ImportDialog } from "./_components/import-dialog";
import { STATUS_LABELS, toBibtex } from "./_components/shared";
import { clearHash, useHash } from "./_components/use-hash";

const NO_FILTERS = { query: "", tag: "", status: "", duplicates: false };

function Library() {
  const { citations, manuscripts } = useData();
  const router = useRouter();
  const params = useSearchParams();
  const hash = useHash();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [showGroups, setShowGroups] = useState(false);

  // A link to one record opens it, and drops filters that would hide it.
  const [seenHash, setSeenHash] = useState("");
  if (hash !== seenHash) {
    setSeenHash(hash);
    if (citations.some((c) => c.id === hash)) {
      setOpened(new Set([...opened, hash]));
      setFilters(NO_FILTERS);
    }
  }
  useEffect(() => {
    if (hash) document.getElementById(hash)?.scrollIntoView({ block: "start" });
  }, [hash]);

  const groups = useMemo(() => findDuplicates(citations), [citations]);
  const duplicateIds = useMemo(() => new Set(groups.flatMap((g) => g.ids)), [groups]);
  const tags = useMemo(() => [...new Set(citations.flatMap((c) => c.tags))].sort((a, b) => a.localeCompare(b)), [citations]);
  const citedBy = useMemo(() => {
    const out = new Map<string, Set<string>>();
    for (const m of manuscripts)
      for (const { source } of m.claims)
        if (source.kind === "citation") out.set(source.citationId, (out.get(source.citationId) ?? new Set()).add(m.title));
    return out;
  }, [manuscripts]);

  // A filter whose last match has gone stops applying, so it can never hide everything unseen.
  const tag = tags.includes(filters.tag) ? filters.tag : "";
  const onlyDuplicates = filters.duplicates && groups.length > 0;
  const filtered = filters.query.trim() !== "" || tag !== "" || filters.status !== "" || onlyDuplicates;
  const shown = searchCitations(citations, filters.query).filter(
    (c) => (!tag || c.tags.includes(tag)) && (!filters.status || c.status === filters.status) && (!onlyDuplicates || duplicateIds.has(c.id)),
  );
  const editedRecord = citations.find((c) => c.id === editing);
  const wantsNew = params.get("new") === "1";

  const toggle = useCallback((id: string) => {
    setOpened((was) => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    // Forget the link once its record is closed or reopened by hand, so the same link works again.
    if (window.location.hash === `#${id}`) clearHash();
  }, []);
  const closeAdd = () => {
    setAdding(false);
    if (wantsNew) router.replace("/citations", { scroll: false });
  };
  const reveal = (id: string) => {
    setFilters(NO_FILTERS);
    setOpened((was) => new Set([...was, id]));
  };

  return (
    <>
      <PageHeader title="Citations" intro="Your reference library. Import and export BibTeX, keep notes, and find duplicates.">
        <Button onClick={() => setImporting(true)}>Import .bib</Button>
        <Button variant="primary" onClick={() => setAdding(true)}>Add citation</Button>
      </PageHeader>

      {citations.length === 0 ? (
        <Empty title="No citations yet" action={<Button onClick={() => setImporting(true)}>Import a .bib file</Button>}>
          Add one by hand, or import a file from Zotero, Mendeley or any BibTeX source.
        </Empty>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_11rem]">
            <Field label="Search">
              {(a) => (
                <input {...a} data-page-search type="search" placeholder="Title, author, venue, year, DOI, tag or note" value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
              )}
            </Field>
            <Field label="Tag">
              {(a) => (
                <select {...a} value={tag} onChange={(e) => setFilters({ ...filters, tag: e.target.value })}>
                  <option value="">All tags</option>
                  {tags.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              )}
            </Field>
            <Field label="Reading status">
              {(a) => (
                <select {...a} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                  <option value="">Any status</option>
                  {Object.entries(STATUS_LABELS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              )}
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <p role="status" className="text-soft">{filtered ? `${shown.length} of ${plural(citations.length, "citation")}` : plural(citations.length, "citation")}</p>
              {groups.length > 0 && (
                <label className="flex min-h-8 cursor-pointer items-center gap-2">
                  <input type="checkbox" className="size-4 accent-accent" checked={onlyDuplicates} onChange={(e) => setFilters({ ...filters, duplicates: e.target.checked })} />
                  Possible duplicates only
                </label>
              )}
              {filtered && <Button small variant="quiet" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>}
            </div>
            <div className="flex flex-wrap gap-2">
              {groups.length > 0 && (
                <Button small aria-expanded={showGroups} onClick={() => setShowGroups(!showGroups)}>
                  {showGroups ? "Hide duplicates" : `Review ${plural(groups.length, "duplicate group")}`}
                </Button>
              )}
              {filtered && (
                <Button small disabled={!shown.length} onClick={() => download("citations-filtered.bib", toBibtex(shown), "application/x-bibtex;charset=utf-8")}>
                  Export {shown.length} shown
                </Button>
              )}
              <Button small onClick={() => download("citations.bib", toBibtex(citations), "application/x-bibtex;charset=utf-8")}>Export all</Button>
            </div>
          </div>

          {showGroups && groups.length > 0 && <DuplicatesPanel groups={groups} citations={citations} onClose={() => setShowGroups(false)} />}

          {shown.length === 0 ? (
            <Empty title="Nothing matches" action={<Button onClick={() => setFilters(NO_FILTERS)}>Clear filters</Button>}>
              Try fewer words or another filter.
            </Empty>
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
              {shown.map((c) => (
                <CitationRow
                  key={c.id}
                  citation={c}
                  open={opened.has(c.id)}
                  duplicate={duplicateIds.has(c.id)}
                  citedBy={[...(citedBy.get(c.id) ?? [])].join("; ")}
                  onToggle={toggle}
                  onEdit={setEditing}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {(adding || wantsNew) && <CitationForm citation={null} onClose={closeAdd} onSaved={reveal} />}
      {editedRecord && <CitationForm key={editedRecord.id} citation={editedRecord} onClose={() => setEditing(null)} />}
      <ImportDialog open={importing} onClose={() => setImporting(false)} onImported={() => setFilters(NO_FILTERS)} />
    </>
  );
}

export default function CitationsPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-soft">Loading citations</p>}>
      <Library />
    </Suspense>
  );
}
