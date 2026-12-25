/** Rules for the citation library: keys, duplicates, merging, searching and import planning. */
import { formatAuthor, latexToText, parseAuthors, plainIdentifier, type Author, type BibEntry } from "./bibtex";
import type { Citation } from "./schema";

type Fields = Record<string, string>;
type WithFields = Pick<Citation, "id" | "fields">;

const SPECIAL: Record<string, string> = { ß: "ss", ø: "o", ł: "l", æ: "ae", œ: "oe", đ: "d", ð: "d", þ: "th", ı: "i", "–": "-", "—": "-", "’": "'" };

/** Lowercase without accents, so "Müller" and "muller" compare equal. */
export function fold(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[ßøłæœđðþı–—’]/g, (c) => SPECIAL[c]);
}
const asciiWord = (s: string) => fold(s).replace(/[^a-z0-9]/g, "");

/* ---------- reading fields ---------- */

export const titleOf = (f: Fields) => latexToText(f.title ?? "");
export const venueOf = (f: Fields) =>
  latexToText(
    [f.journal, f.journaltitle, f.booktitle, f.publisher, f.school, f.institution, f.howpublished].find((v) => v?.trim()) ?? "",
  );
export const yearOf = (f: Fields) => latexToText(f.year ?? "") || (/^\s*(\d{4})/.exec(f.date ?? "")?.[1] ?? "");
export const authorsOf = (f: Fields): Author[] => parseAuthors(f.author?.trim() ? f.author : (f.editor ?? ""));

/** Names for one line of a list; the full field is shown with the record. */
export function authorLine(f: Fields, max = 6): string {
  const all = authorsOf(f);
  const names = all.filter((a) => a.kind !== "others").map(formatAuthor);
  const shown = names.slice(0, max).join(", ");
  if (names.length > max) return `${shown} and ${names.length - max} more`;
  return names.length < all.length ? `${shown} et al.`.trim() : shown;
}

/** A DOI in one comparable form, or null if the text is not a DOI. */
export function normalizeDoi(value: string | undefined): string | null {
  let s = plainIdentifier(value ?? "");
  if (/%2f/i.test(s)) {
    try {
      s = decodeURIComponent(s);
    } catch {
      // Not URL-encoded after all.
    }
  }
  s = s
    .toLowerCase()
    .replace(/^doi:/, "")
    .replace(/^(https?:\/\/)?(dx\.|www\.)?doi\.org\//, "")
    .replace(/^doi:/, "")
    .replace(/[.,;]+$/, "");
  return /^10\.\d[\d.]*\/\S+$/.test(s) ? s : null;
}
/** The DOI field, or a doi.org link kept in the URL field. */
export const doiOf = (f: Fields) =>
  normalizeDoi(f.doi) ?? (/doi\.org\//i.test(f.url ?? "") ? normalizeDoi(f.url) : null);
export const doiUrl = (doi: string) => `https://doi.org/${encodeURI(doi).replace(/#/g, "%23").replace(/\?/g, "%3F")}`;

/* ---------- keys ---------- */

const STOP_WORDS = new Set(
  "a an the of on in for to and or from with by at as is are be into over under via using towards toward about how what why when do does can not no its our".split(" "),
);

const firstWord = (text: string) => {
  const words = text.split(/[\s–—/:]+/).map(asciiWord).filter(Boolean);
  return words.find((w) => !STOP_WORDS.has(w)) ?? words[0] ?? "";
};

/** 0 → a, 25 → z, 26 → aa. */
function suffix(n: number): string {
  let s = "";
  for (let i = n; i >= 0; i = Math.floor(i / 26) - 1) s = String.fromCharCode(97 + (i % 26)) + s;
  return s;
}

/** BibTeX treats keys that differ only in case as the same key. */
function freeKey(wanted: string, taken: Set<string>): string {
  if (!taken.has(wanted.toLowerCase())) return wanted;
  for (let n = 0; ; n++) if (!taken.has((wanted + suffix(n)).toLowerCase())) return wanted + suffix(n);
}
const lowerSet = (keys: Iterable<string>) => new Set([...keys].map((k) => k.toLowerCase()));

/** Last name, year and first telling title word. Missing parts are left out. */
export function makeCiteKey(fields: Fields, takenKeys: Iterable<string>): string {
  const first = authorsOf(fields).find((a) => a.kind !== "others");
  const name = !first ? "" : first.kind === "group" ? firstWord(first.last) : asciiWord(first.last);
  const year = /\d{4}/.exec(yearOf(fields))?.[0] ?? "";
  return freeKey(name + year + firstWord(titleOf(fields)) || "untitled", lowerSet(takenKeys));
}

const BAD_KEY = /[\s,{}%#~\\"=]/;

/** Why a key cannot be used, or null if it can. */
export function keyProblem(key: string, takenKeys: Iterable<string>): string | null {
  if (!key) return "Enter a key.";
  if (BAD_KEY.test(key)) return 'A key cannot contain spaces, commas, braces, quotes or any of % # ~ \\ =';
  if (lowerSet(takenKeys).has(key.toLowerCase())) return `The key “${key}” is already in use.`;
  return null;
}

/* ---------- duplicates ---------- */

const normalTitle = (f: Fields) =>
  fold(titleOf(f))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function bigrams(s: string): Map<string, number> {
  const out = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) out.set(s.slice(i, i + 2), (out.get(s.slice(i, i + 2)) ?? 0) + 1);
  return out;
}

/** Sørensen–Dice similarity of letter pairs, from 0 to 1. */
export function similarity(a: string, b: string, pairs: (s: string) => Map<string, number> = bigrams): number {
  if (a === b) return a ? 1 : 0;
  const total = a.length + b.length - 2;
  if (a.length < 2 || b.length < 2) return 0;
  const other = pairs(b);
  let shared = 0;
  for (const [pair, n] of pairs(a)) shared += Math.min(n, other.get(pair) ?? 0);
  return (2 * shared) / total;
}
const TITLE_THRESHOLD = 0.9;

export type DuplicateGroup = { ids: string[]; reason: string; certain: boolean };

/**
 * Records that look like the same work. The same DOI is certain; a near-identical
 * title with compatible year and first author is only probable. Links are
 * transitive, so three copies make one group.
 */
export function findDuplicates(citations: WithFields[]): DuplicateGroup[] {
  const rows = citations.map((c) => {
    const author = authorsOf(c.fields).find((a) => a.kind !== "others");
    const year = /\d{4}/.exec(yearOf(c.fields))?.[0];
    return {
      id: c.id,
      doi: doiOf(c.fields),
      title: normalTitle(c.fields),
      year: year ? Number(year) : null,
      author: author ? fold(author.last).replace(/[^\p{L}\p{N}]/gu, "") : "",
    };
  });
  const parent = rows.map((_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const link = (a: number, b: number) => {
    const [x, y] = [root(a), root(b)];
    parent[Math.max(x, y)] = Math.min(x, y);
  };

  const byDoi = new Map<string, number>();
  rows.forEach((r, i) => {
    if (!r.doi) return;
    const seen = byDoi.get(r.doi);
    if (seen === undefined) byDoi.set(r.doi, i);
    else link(seen, i);
  });
  const cache = new Map<string, Map<string, number>>();
  const pairs = (s: string) => {
    let p = cache.get(s);
    if (!p) cache.set(s, (p = bigrams(s)));
    return p;
  };
  for (let i = 0; i < rows.length; i++) {
    const a = rows[i];
    if (!a.title) continue;
    for (let j = i + 1; j < rows.length; j++) {
      const b = rows[j];
      if (!b.title) continue;
      if (a.year !== null && b.year !== null && Math.abs(a.year - b.year) > 1) continue;
      if (a.author && b.author && a.author !== b.author) continue;
      // Titles of very different length cannot reach the threshold.
      if (a.title !== b.title && (2 * Math.min(a.title.length, b.title.length)) / (a.title.length + b.title.length) < TITLE_THRESHOLD - 0.05) continue;
      if (similarity(a.title, b.title, pairs) >= TITLE_THRESHOLD) link(i, j);
    }
  }

  const groups = new Map<number, typeof rows>();
  rows.forEach((r, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), r]));
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .map((g) => {
      const dois = [...new Set(g.flatMap((r) => r.doi ?? []))];
      const certain = dois.length === 1 && g.every((r) => r.doi);
      if (certain) return { ids: g.map((r) => r.id), certain, reason: `Same DOI (${dois[0]}).` };
      const sharesDoi = dois.some((d) => g.filter((r) => r.doi === d).length > 1);
      const why = [
        new Set(g.map((r) => r.title)).size === 1
          ? "Same title"
          : sharesDoi
            ? "Some share a DOI and the others have very similar titles"
            : "Very similar titles",
        g[0].author && g.every((r) => r.author === g[0].author) ? ", same first author" : "",
        g.every((r) => r.year !== null) ? (new Set(g.map((r) => r.year)).size === 1 ? ", same year" : ", years close together") : "",
      ].join("");
      return {
        ids: g.map((r) => r.id),
        certain,
        reason:
          `${why}.` +
          (dois.length > 1 ? ` The DOIs differ (${dois.join(", ")}), so these may be a preprint and its published version.` : ""),
      };
    });
}

/* ---------- merging ---------- */

const STATUS_ORDER = ["to_read", "reading", "read"] as const;

/** `keep` with the gaps filled from `others`. Nothing `keep` already says is changed. */
export function mergeCitations(keep: Citation, others: Citation[]): Citation {
  const fields = { ...keep.fields };
  const tags = [...keep.tags];
  let notes = keep.notes.trim();
  let status = keep.status;
  for (const o of others) {
    for (const [name, value] of Object.entries(o.fields)) if (value.trim() && !fields[name]?.trim()) fields[name] = value;
    for (const t of o.tags) if (!tags.some((x) => x.toLowerCase() === t.toLowerCase())) tags.push(t);
    const more = o.notes.trim();
    if (more && !notes.includes(more)) notes = notes ? `${notes}\n\n${more}` : more;
    if (STATUS_ORDER.indexOf(o.status) > STATUS_ORDER.indexOf(status)) status = o.status;
  }
  return { ...keep, fields, tags, notes, status };
}

/** Field values a merge would drop because `keep` says something else. */
export function mergeConflicts(keep: Citation, others: Citation[]): { field: string; dropped: string[] }[] {
  const out = new Map<string, Set<string>>();
  for (const o of others)
    for (const [name, value] of Object.entries(o.fields)) {
      const kept = keep.fields[name];
      if (!kept?.trim() || !value.trim() || latexToText(kept) === latexToText(value)) continue;
      out.set(name, (out.get(name) ?? new Set()).add(latexToText(value)));
    }
  return [...out].map(([field, dropped]) => ({ field, dropped: [...dropped] }));
}

/* ---------- searching ---------- */

// Records are replaced, never mutated, so the text can be remembered per object.
const haystacks = new WeakMap<Citation, string>();
function haystack(c: Citation): string {
  let text = haystacks.get(c);
  if (text === undefined) {
    const f = c.fields;
    const names = authorsOf(f).map(formatAuthor).join(" ");
    const venues = [f.journal, f.journaltitle, f.booktitle].map((v) => latexToText(v ?? "")).join(" ");
    text = fold([c.key, titleOf(f), names, venues, venueOf(f), yearOf(f), plainIdentifier(f.doi ?? ""), doiOf(f) ?? "", ...c.tags, c.notes].join("\n"));
    haystacks.set(c, text);
  }
  return text;
}

/** Records that contain every word of the query, in any order. */
export function searchCitations(citations: Citation[], query: string): Citation[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return words.length ? citations.filter((c) => words.every((w) => haystack(c).includes(w))) : citations;
}

/* ---------- importing ---------- */

export type ImportRow = {
  entry: BibEntry;
  /** Why this looks like something already there, or null. */
  duplicate: string | null;
};

/** Compare parsed entries with the library and with each other. The first of several new copies is not flagged. */
export function reviewImport(entries: BibEntry[], library: Citation[]): ImportRow[] {
  const rows: ImportRow[] = entries.map((entry) => ({ entry, duplicate: null }));
  // Library ids get a prefix so they can never be mistaken for a row number.
  const pool = [...library.map((c) => ({ id: `library:${c.id}`, fields: c.fields })), ...entries.map((e, i) => ({ id: `new:${i}`, fields: e.fields }))];
  const keys = new Map(library.map((c) => [`library:${c.id}`, c.key]));
  for (const g of findDuplicates(pool)) {
    const existing = g.ids.flatMap((id) => keys.get(id) ?? []);
    const incoming = g.ids.filter((id) => id.startsWith("new:")).map((id) => Number(id.slice(4)));
    if (existing.length) for (const i of incoming) rows[i].duplicate = `Looks like ${existing.join(", ")} in your library. ${g.reason}`;
    else for (const i of incoming.slice(1)) rows[i].duplicate = `Looks like entry ${incoming[0] + 1} in this import. ${g.reason}`;
  }
  return rows;
}

/** Final keys for the entries being imported, in order. Existing keys always win. */
export function assignKeys(entries: BibEntry[], libraryKeys: Iterable<string>): string[] {
  const taken = lowerSet(libraryKeys);
  return entries.map((e) => {
    const wanted = e.key.replace(new RegExp(BAD_KEY.source, "g"), "");
    const key = wanted ? freeKey(wanted, taken) : makeCiteKey(e.fields, taken);
    taken.add(key.toLowerCase());
    return key;
  });
}
