/** Search across every module. Pure. */
import { latexToText } from "./bibtex";
import { STATUS_LABEL } from "./manuscripts";
import type { Data, ModuleKey, Settings } from "./schema";

export type SearchHit = { id: string; kind: string; title: string; detail: string; href: string; score: number };
type Doc = Omit<SearchHit, "score"> & { module?: ModuleKey; body: string[] };

export const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function documents(data: Data): Doc[] {
  const title = (id: string | null) => data.manuscripts.find((m) => m.id === id)?.title ?? "";
  return [
    ...data.manuscripts.map((m): Doc => ({
      id: m.id, kind: "Manuscript", module: "manuscripts", title: m.title, href: `/manuscripts/${m.id}`,
      detail: [STATUS_LABEL[m.status], m.venue].filter(Boolean).join(" · "),
      body: [m.submissionId, m.notes, m.fallbackVenues, ...m.coauthors.map((c) => `${c.name} ${c.affiliation}`), ...m.claims.map((c) => c.text), ...m.versions.map((v) => `${v.label} ${v.summary}`)],
    })),
    ...data.experiments.map((e): Doc => ({
      id: e.id, kind: "Experiment", module: "experiments", title: e.name, href: `/experiments/${e.id}`,
      detail: [e.date, e.dataset].filter(Boolean).join(" · "),
      body: [e.datasetVersion, e.seed && `seed ${e.seed}`, e.config, e.notes, ...e.hyperparameters.map((h) => `${h.key} ${h.value}`), ...e.metrics.map((m) => m.name), ...e.artefacts.map((a) => a.label)],
    })),
    ...data.citations.map((c): Doc => {
      const f = (k: string) => latexToText(c.fields[k] ?? "");
      return {
        id: c.id, kind: "Citation", module: "citations", title: f("title") || c.key, href: `/citations#${c.id}`,
        detail: [f("author"), f("year")].filter(Boolean).join(" · "),
        body: [c.key, f("journal"), f("booktitle"), f("doi"), c.notes, ...c.tags],
      };
    }),
    ...data.verifications.map((v): Doc => ({ id: v.id, kind: "Verification", module: "verifier", title: v.title, detail: title(v.manuscriptId), href: `/verifier?open=${v.id}`, body: [v.notes] })),
    ...data.reviews.map((r): Doc => ({ id: r.id, kind: "Review round", module: "reviews", title: r.title, detail: title(r.manuscriptId), href: `/reviews/${r.id}`, body: r.items.flatMap((i) => [i.reviewer, i.comment, i.response, i.change, i.location]) })),
    ...data.deadlines.map((d): Doc => ({ id: d.id, kind: "Deadline", module: "deadlines", title: d.venue, detail: d.local.slice(0, 10), href: `/deadlines#${d.id}`, body: [title(d.manuscriptId), d.notes, ...d.indexing.map((i) => i.index)] })),
    ...data.figures.map((g): Doc => ({ id: g.id, kind: "Figure", module: "figures", title: g.name, detail: g.chartType, href: `/figures#${g.id}`, body: [g.what, g.dataset, g.metric, g.takeaway, g.altText, g.label] })),
    ...data.projects.map((p): Doc => ({ id: p.id, kind: "Project", title: p.name, detail: "", href: `/projects#${p.id}`, body: [p.description] })),
  ];
}

/** Every word must appear somewhere in a record. Title matches rank above the rest. */
export function searchAll(data: Data, query: string, modules: Settings["modules"], limit = 20): SearchHit[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits: SearchHit[] = [];
  for (const { module, body, ...doc } of documents(data)) {
    if (module && !modules[module]) continue;
    const title = fold(doc.title);
    const detail = fold(doc.detail);
    const rest = fold(body.join("\n"));
    let score = 0;
    for (const w of words) {
      const s = title.startsWith(w) ? 5 : new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(title) ? 4 : title.includes(w) ? 3 : detail.includes(w) ? 2 : rest.includes(w) ? 1 : 0;
      if (!s) {
        score = 0;
        break;
      }
      score += s;
    }
    if (score) hits.push({ ...doc, score });
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
