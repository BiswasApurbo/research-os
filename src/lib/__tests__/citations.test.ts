import { describe, expect, it, vi } from "vitest";
import { mergeRecords } from "@/app/citations/_components/shared";
import { balanceBraces, formatAuthor, latexToText, parseAuthors, parseBibtex, plainIdentifier, serializeBibtex, type BibEntry } from "@/lib/bibtex";
import {
  assignKeys, authorLine, doiUrl, findDuplicates, keyProblem, makeCiteKey, mergeCitations, mergeConflicts,
  normalizeDoi, reviewImport, searchCitations, similarity,
} from "@/lib/citations";
import { citationSchema, type Citation } from "@/lib/schema";
import { buildSeed } from "@/lib/seed";
import { create, getState } from "@/lib/store";

const undo = vi.hoisted(() => ({ last: () => {} }));
vi.mock("@/components/toast", () => ({ toast: (_: string, o?: { undo?: () => void }) => void (o?.undo && (undo.last = o.undo)) }));

// Every entry below is fictional.
const one = (text: string): BibEntry => {
  const r = parseBibtex(text);
  expect(r.errors).toEqual([]);
  expect(r.entries).toHaveLength(1);
  return r.entries[0];
};
const cite = (id: string, fields: Record<string, string>, more: Partial<Citation> = {}): Citation =>
  citationSchema.parse({ id, key: id, fields, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z", ...more });
const keysOf = (text: string) => parseBibtex(text).entries.map((e) => e.key);

describe("parseBibtex", () => {
  it("reads braces, quotes, numbers and trailing commas", () => {
    expect(one('@Article{demo2020,\n  Title = {A {Nested {Deep}} title},\n  author = "Demo, Ada",\n YEAR = 2020,\n}')).toEqual({
      type: "article", key: "demo2020", fields: { title: "A {Nested {Deep}} title", author: "Demo, Ada", year: "2020" },
    });
  });
  it("normalises whitespace and nothing else", () =>
    expect(one("@misc{k, title = {  Two\n\t lines \\& {\\'e} -- x }}").fields.title).toBe("Two lines \\& {\\'e} -- x"));
  it("keeps quotes inside braces, and braced quotes inside quotes", () => {
    expect(one('@misc{k, title = {A "quoted" word}}').fields.title).toBe('A "quoted" word');
    expect(one('@misc{k, title = "A {"}quoted{"} word"}').fields.title).toBe('A {"}quoted{"} word');
  });
  it("joins with # and expands macros, keeping inner spaces", () => {
    const e = one('@string{JIA = "Journal of Imaginary " # {Agriculture}}\n@article{k, journal = jia # " (B)", month = 3 # "~" # mar}');
    expect(e.fields).toEqual({ journal: "Journal of Imaginary Agriculture (B)", month: "3~March" });
  });
  it("reports an undefined macro and keeps its text", () => {
    const r = parseBibtex("@article{k,\n journal = nosuch,\n year = 2020}");
    expect(r.entries[0].fields).toEqual({ journal: "nosuch", year: "2020" });
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^Line 2: .*nosuch/);
  });
  it("skips comments, preambles and text outside entries", () => {
    const text = 'Notes from me@example.com and @someone.\n@preamble{"\\newcommand{\\x}{y}"}\n@comment{ @misc{hidden, title={No}} }\n@comment loose words\n@misc{seen, title={Yes}}\ntrailing';
    expect(parseBibtex(text)).toEqual({ entries: [{ type: "misc", key: "seen", fields: { title: "Yes" } }], errors: [] });
  });
  it("reads parenthesis-delimited entries", () =>
    expect(one("@book(k, title = {On (round) things}, year = 2021)").fields).toEqual({ title: "On (round) things", year: "2021" }));
  it("reads several entries on one line, and entries without fields", () => {
    expect(keysOf("@misc{a, title={A}} @misc{b, title={B}}@misc{c}")).toEqual(["a", "b", "c"]);
    expect(one("@misc{k,}").fields).toEqual({});
  });
  it("handles CRLF files", () => expect(one("@misc{k,\r\n title={A\r\n B},\r\n}\r\n").fields.title).toBe("A B"));
  it("returns nothing for empty text", () => expect(parseBibtex("")).toEqual({ entries: [], errors: [] }));

  it.each(["@misc{, title={X}}", "@misc{title={X}}", "@misc{ title = {X}}"])("keeps an entry without a key: %s", (text) => {
    const r = parseBibtex(text);
    expect(r.entries).toEqual([{ type: "misc", key: "", fields: { title: "X" } }]);
    expect(r.errors).toEqual(["Line 1: @misc has no citation key."]);
  });
  it("removes spaces from a key and says so", () => {
    const r = parseBibtex("@misc{demo 2020, title={X}}");
    expect(r.entries[0].key).toBe("demo2020");
    expect(r.errors[0]).toMatch(/spaces/);
  });
  it("recovers from missing commas", () => {
    const r = parseBibtex("@misc{k\n title={X}\n year=2020\n}");
    expect(r.entries).toEqual([{ type: "misc", key: "k", fields: { title: "X", year: "2020" } }]);
    expect(r.errors).toHaveLength(2);
  });
  it("reports repeated and empty fields", () => {
    const r = parseBibtex("@misc{k,\n title={First},\n title={Second},\n year=,\n note={n}}");
    expect(r.entries[0].fields).toEqual({ title: "First", note: "n" });
    expect(r.errors.map((e) => e.slice(0, 7))).toEqual(["Line 3:", "Line 4:"]);
  });

  const good = "@misc{good, title={Good}}";
  it.each([
    ["unclosed value", "@article{bad,\n title={Never closed,\n year={2020}\n}"],
    ["doubly unclosed value", "@article{bad,\n title={Never {closed,\n year={2020}\n}"],
    ["missing final brace", "@article{bad,\n title={Fine}"],
    ["unclosed quote", '@article{bad,\n title="Never closed,\n year=2020\n}'],
    ["quote inside quotes", '@article{bad,\n title="A "bad" one",\n}'],
    ["field without =", "@article{bad,\n title {X}\n}"],
    ["cut off after the key", "@article{bad"],
  ])("reports a malformed entry and still reads its neighbours: %s", (_, bad) => {
    const r = parseBibtex(`@misc{before, title={B}}\n\n${bad}\n\n${good}\n`);
    expect(r.entries.map((e) => e.key)).toEqual(["before", "good"]);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^Line 3: This @article could not be read/);
  });
  it("recovers on one line and at the end of the file", () => {
    expect(keysOf(`@article{bad, title={Open ${good}`)).toEqual(["good"]);
    expect(parseBibtex(`${good}\n@article{bad, title={Open`).errors).toEqual([expect.stringMatching(/^Line 2:/)]);
  });
  it("reports an entry with no opening brace", () => {
    const r = parseBibtex(`@article bad, title={X}\n${good}`);
    expect(r.entries.map((e) => e.key)).toEqual(["good"]);
    expect(r.errors[0]).toMatch(/^Line 1: .*opening brace/);
  });
  it("is not confused by field names that exist on every object", () =>
    expect(one("@misc{k, constructor={X}, tostring={Y}}").fields).toEqual({ constructor: "X", tostring: "Y" }));
});

describe("serializeBibtex", () => {
  const entries: BibEntry[] = [
    { type: "article", key: "demo2020", fields: { title: "{Demo}: 100\\% of \\& \"quotes\" # @misc{x, y=1}", author: "D{\\'e}mo, Ada and {Imaginary Group}", year: "2020", note: "" } },
    { type: "misc", key: "", fields: {} },
    { type: "online", key: "a:b/c+d.e", fields: { url: "https://example.org/a--b?c=d~e%20f", abstract: "Text, with } no { trouble".replace("} no {", "{} no {}") } },
  ];
  it("round-trips", () => expect(parseBibtex(serializeBibtex(entries)).entries).toEqual(entries));
  it("round-trips whatever the parser produced", () => {
    const first = parseBibtex('@string{x="Ex"}\n@book(b1, title = x # " {A}" # 7, month = jan)\n@misc{two words, title={T}}').entries;
    expect(parseBibtex(serializeBibtex(first))).toEqual({ entries: first, errors: [] });
  });
  it("round-trips the demo library", () => {
    const seed = buildSeed(Date.parse("2027-01-06T00:00:00Z")).citations.map(({ type, key, fields }) => ({ type, key, fields }));
    expect(parseBibtex(serializeBibtex(seed))).toEqual({ entries: seed, errors: [] });
  });
  it.each(["open { only", "close } only", "} wrong { order", "a \\{ b", "\\\\{ x", "{{ok} x"])("writes unmatched braces safely: %s", (title) => {
    const text = serializeBibtex([{ type: "misc", key: "a", fields: { title } }, { type: "misc", key: "b", fields: { title: "B" } }]);
    const r = parseBibtex(text);
    expect(r.errors).toEqual([]);
    expect(r.entries.map((e) => e.key)).toEqual(["a", "b"]);
    expect(serializeBibtex(r.entries)).toBe(text);
  });
  it("prints an unmatched brace as the same character", () => {
    expect(latexToText(balanceBraces("open { only"))).toBe("open { only");
    expect(latexToText(balanceBraces("a \\} b"))).toBe("a } b");
    expect(balanceBraces("{fine} {}")).toBe("{fine} {}");
  });
  it("cannot be broken out of by a hand-typed key, type or field name", () => {
    const r = parseBibtex(serializeBibtex([{ type: "mi{sc", key: "a,}b c", fields: { "no te=": "x" } }]));
    expect(r).toEqual({ entries: [{ type: "misc", key: "abc", fields: { note: "x" } }], errors: [] });
  });
});

describe("latexToText", () => {
  it.each([
    ["Caf\\'e Caf{\\'e} Caf\\'{e} Caf{\\'{e}}", "Café Café Café Café"],
    ['M{\\"u}ller \\"{O}', "Müller Ö"],
    ["Espa\\~na \\c{c} \\c c \\v{S} \\H{o} \\k{a} \\^o \\`a \\=a \\.z \\u{g} \\r{u}", "España ç ç Š ő ą ô à ā ż ğ ů"],
    ["\\'{\\i} \\'\\i{} \\ss \\ x", "í í ß x"],
    ["Stra{\\ss}e S{\\o}ren \\AA{}ngstr\\\"om \\L{}\\'od\\'z \\ae \\OE", "Straße Søren Ångström Łódź æŒ"],
    ["pages 1--9 --- end", "pages 1–9 — end"],
    ["A \\& B 5\\% \\$3 \\#1 a\\_b \\{x\\}", "A & B 5% $3 #1 a_b {x}"],
    ["{The {DEMO} Model}~two", "The DEMO Model two"],
    ["\\emph{Very} {\\em new} $\\alpha$-things ``so''", "Very new α-things “so”"],
    ["\\unknown stays, trailing \\", "\\unknown stays, trailing \\"],
    ["", ""],
  ])("%s", (raw, shown) => expect(latexToText(raw)).toBe(shown));
  it("leaves dashes in links alone", () => expect(plainIdentifier("\\url{https://example.org/a--b\\_c}")).toBe("https://example.org/a--b_c"));
});

describe("parseAuthors", () => {
  const p = (first: string, von: string, last: string, suffix = "") => ({ kind: "person", first, von, last, suffix });
  it.each([
    ["Demo, Ada and Sam Q. Placeholder", [p("Ada", "", "Demo"), p("Sam Q.", "", "Placeholder")]],
    ["Ludo van der Demo", [p("Ludo", "van der", "Demo")]],
    ["van der Demo, Ludo", [p("Ludo", "van der", "Demo")]],
    ["de la Demo Placeholder, Ana", [p("Ana", "de la", "Demo Placeholder")]],
    ["Demo, Jr., Ada", [p("Ada", "", "Demo", "Jr.")]],
    ["Mu\\~noz, In{\\'e}s", [p("Inés", "", "Muñoz")]],
    ["Mononym", [p("", "", "Mononym")]],
    ["{\\'E}mile {Two Words}", [p("Émile", "", "Two Words")]],
    ["Anderson, Brandy AND\n Sandor, Andy", [p("Brandy", "", "Anderson"), p("Andy", "", "Sandor")]],
    ["", []],
    ["A Demo and and B Demo", [p("A", "", "Demo"), p("B", "", "Demo")]],
  ])("%s", (raw, want) => expect(parseAuthors(raw)).toEqual(want));
  it("keeps corporate names whole and recognises others", () => {
    const a = parseAuthors("{Institute of Pretend and Imagined Things, Inc.} and Demo, Ada and others");
    expect(a.map((x) => x.kind)).toEqual(["group", "person", "others"]);
    expect(a.map(formatAuthor)).toEqual(["Institute of Pretend and Imagined Things, Inc.", "Ada Demo", "et al."]);
  });
  it("shortens long lists for display", () => {
    const f = { author: Array.from({ length: 8 }, (_, i) => `Demo${i}, A`).join(" and ") };
    expect(authorLine(f, 2)).toBe("A Demo0, A Demo1 and 6 more");
    expect(authorLine({ author: "Demo, Ada and others" })).toBe("Ada Demo et al.");
    expect(authorLine({})).toBe("");
  });
});

describe("citation keys", () => {
  it("uses last name, year and the first telling title word", () => {
    expect(makeCiteKey({ author: "M{\\\"u}ller-Demo, Ada and X, Y", year: "2020", title: "On the {Nature} of things" }, [])).toBe("mullerdemo2020nature");
    expect(makeCiteKey({ author: "Ludo van der S{\\o}rdemo", year: "2020", title: "A Study" }, [])).toBe("sordemo2020study");
    expect(makeCiteKey({ author: "{The Pretend Institute}", date: "2021-04-01", title: "The of" }, [])).toBe("pretend2021the");
  });
  it.each([
    [{}, "untitled"],
    [{ title: "Leaves" }, "leaves"],
    [{ author: "Demo, A" }, "demo"],
    [{ year: "in press", author: "Demo, A", title: "Leaves" }, "demoleaves"],
    [{ editor: "Editor, E", year: "2019" }, "editor2019"],
    [{ author: "王, 小", year: "2020", title: "測試" }, "2020"],
    [{ author: "others" }, "untitled"],
  ])("falls back cleanly: %o", (fields, key) => expect(makeCiteKey(fields as Record<string, string>, [])).toBe(key));
  it("adds a, b, ... z, aa on collision, ignoring case", () => {
    const f = { author: "Demo, A", year: "2020", title: "Leaves" };
    const base = "demo2020leaves";
    expect(makeCiteKey(f, ["Demo2020Leaves"])).toBe(`${base}a`);
    expect(makeCiteKey(f, [base, `${base}a`])).toBe(`${base}b`);
    const letters = [..."abcdefghijklmnopqrstuvwxyz"].map((c) => base + c);
    expect(makeCiteKey(f, [base, ...letters])).toBe(`${base}aa`);
    expect(makeCiteKey(f, [base, ...letters, `${base}aa`])).toBe(`${base}ab`);
  });
  it("rejects unusable keys", () => {
    for (const k of ["a b", "a,b", "a{b", "a}b", "a%b", "a#b", "a~b", "a\\b", ""]) expect(keyProblem(k, [])).toBeTruthy();
    expect(keyProblem("Taken", ["taken"])).toMatch(/already in use/);
    expect(keyProblem("demo:2020-a/b", ["taken"])).toBeNull();
  });
});

describe("duplicates", () => {
  const T = "Imaginary leaves and how to count them";
  const base = { title: T, author: "Demo, Ada", year: "2020" };
  const groups = (...f: Record<string, string>[]) => findDuplicates(f.map((fields, i) => ({ id: String(i), fields })));

  it("normalises DOIs", () => {
    for (const d of ["10.5555/Demo.1", "https://doi.org/10.5555/demo.1", "http://dx.doi.org/10.5555/DEMO.1", "doi:10.5555/demo.1", "DOI: 10.5555/demo.1", "10.5555%2Fdemo.1"])
      expect(normalizeDoi(d)).toBe("10.5555/demo.1");
    expect(normalizeDoi("10.5555/a\\_b")).toBe("10.5555/a_b");
    for (const d of ["", "n/a", "unknown", undefined]) expect(normalizeDoi(d)).toBeNull();
    expect(doiUrl("10.5555/a#b?c")).toBe("https://doi.org/10.5555/a%23b%3Fc");
  });
  it("is certain about a shared DOI, whatever the titles say", () => {
    const g = groups({ title: "One", doi: "10.5555/X" }, { title: "Other" }, { title: "Two", doi: "https://doi.org/10.5555/x" });
    expect(g).toEqual([{ ids: ["0", "2"], certain: true, reason: "Same DOI (10.5555/x)." }]);
  });
  it("does not match on placeholder DOIs or empty titles", () => {
    expect(groups({ title: "One", doi: "n/a" }, { title: "Two", doi: "n/a" })).toEqual([]);
    expect(groups({}, {}, { title: "" })).toEqual([]);
  });
  it("treats similar titles as probable", () => {
    const [g] = groups(base, { ...base, title: "{Imaginary} Leaves, and How to Count Them." });
    expect(g).toMatchObject({ ids: ["0", "1"], certain: false });
  });
  it("allows a year apart or missing, not two", () => {
    expect(groups(base, { ...base, year: "2021" })).toHaveLength(1);
    expect(groups(base, { title: T, author: "Demo, Ada" })).toHaveLength(1);
    expect(groups(base, { ...base, year: "2022" })).toEqual([]);
  });
  it("needs the same first author when both have one", () => {
    expect(groups(base, { ...base, author: "A. Demo and B. Extra" })).toHaveLength(1);
    expect(groups(base, { ...base, author: "Other, Ada" })).toEqual([]);
    expect(groups(base, { title: T, year: "2020" })).toHaveLength(1);
  });
  it("keeps different works apart", () => expect(groups(base, { ...base, title: "Imaginary roots and how to draw them" })).toEqual([]));
  it("mentions differing DOIs without vetoing", () => {
    const [g] = groups({ ...base, doi: "10.5555/pre" }, { ...base, doi: "10.5555/journal" });
    expect(g.certain).toBe(false);
    expect(g.reason).toMatch(/10\.5555\/pre.*10\.5555\/journal/);
  });
  it("groups transitively, and a mixed group is not certain", () => {
    const g = groups({ ...base, doi: "10.5555/a" }, { title: "Renamed entirely", doi: "10.5555/a" }, base);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ ids: ["0", "1", "2"], certain: false });
    expect(groups(base, { ...base, year: "2021" }, { ...base, year: "2022" })[0].ids).toHaveLength(3);
  });
  it("finds the deliberate duplicate in the demo data", () =>
    expect(findDuplicates(buildSeed(Date.parse("2027-01-06T00:00:00Z")).citations).map((g) => g.ids.length)).toEqual([2]));
  it("scores similarity by hand-checked bigrams", () => {
    // night: ni ig gh ht; nacht: na ac ch ht. One of 4 + 4 shared.
    expect(similarity("night", "nacht")).toBe(0.25);
    expect(similarity("aaaa", "aa")).toBe(0.5);
    expect(similarity("a", "a")).toBe(1);
    expect(similarity("", "")).toBe(0);
  });
});

describe("mergeCitations", () => {
  const keep = cite("k", { title: "Keep", year: "", volume: "1" }, { tags: ["Leaves"], notes: "Mine.", status: "reading" });
  const other = cite("o", { title: "Other", year: "2020", doi: "10.5555/x" }, { tags: ["leaves", "roots"], notes: "Theirs.", status: "read" });
  it("fills gaps only, unions tags and keeps the furthest status", () => {
    const m = mergeCitations(keep, [other, cite("p", { year: "1999", pages: "1--2" }, { notes: "Mine." })]);
    expect(m).toMatchObject({ id: "k", key: "k", tags: ["Leaves", "roots"], notes: "Mine.\n\nTheirs.", status: "read" });
    expect(m.fields).toEqual({ title: "Keep", year: "2020", volume: "1", doi: "10.5555/x", pages: "1--2" });
    expect(keep.fields.year).toBe("");
  });
  it("never moves the status backwards", () => expect(mergeCitations(other, [keep]).status).toBe("read"));
  it("lists the values that would be dropped", () => {
    expect(mergeConflicts(keep, [other])).toEqual([{ field: "title", dropped: ["Other"] }]);
    expect(mergeConflicts(keep, [cite("q", { title: "{Keep}" })])).toEqual([]);
  });
});

describe("searchCitations", () => {
  const list = [
    cite("muller2020", { title: "Imaginary {L}eaves 1--2", author: 'M{\\"u}ller, Ada', journal: "Journal of Pretend Botany", year: "2020", doi: "10.5555/AbC" }, { tags: ["plants"], notes: "Check section four" }),
    cite("demo2021", { title: "Pretend pumps", author: "Demo, Sam", year: "2021" }),
  ];
  const ids = (q: string) => searchCitations(list, q).map((c) => c.id);
  it.each(["muller", "MÜLLER leaves", "botany 2020", "abc", "plants four", "1-2", "ada muller"])("finds by %s", (q) => expect(ids(q)).toEqual(["muller2020"]));
  it("needs every word, and returns all for a blank query", () => {
    expect(ids("muller pumps")).toEqual([]);
    expect(ids("pretend")).toHaveLength(2);
    expect(ids("  ")).toHaveLength(2);
  });
});

describe("import planning", () => {
  const entry = (key: string, title: string): BibEntry => ({ type: "misc", key, fields: { title, year: "2020" } });
  it("flags copies of the library and later copies within the import", () => {
    const library = [cite("new:0", { title: "Known pretend work", year: "2020" }, { key: "known" })];
    const rows = reviewImport([entry("a", "Known pretend work"), entry("b", "Fresh invented work"), entry("c", "Fresh invented work")], library);
    expect(rows[0].duplicate).toMatch(/Looks like known in your library/);
    expect(rows[1].duplicate).toBeNull();
    expect(rows[2].duplicate).toMatch(/entry 2 in this import/);
  });
  it("renames colliding, unusable and missing keys", () => {
    const entries = [entry("Taken", "A"), entry("x", "B"), entry("X", "C"), entry("a%b~c", "D"), entry("", "Leaves")];
    expect(assignKeys(entries, ["taken"])).toEqual(["Takena", "x", "Xa", "abc", "2020leaves"]);
  });
});

describe("merging stored records", () => {
  it("moves claims to the kept record before deleting, and undo restores everything", () => {
    const make = (key: string, fields: Record<string, string>) => create("citations", { key, fields }).id;
    const [a, b, c] = [make("a", { title: "T" }), make("b", { title: "T", year: "2020" }), make("c", { title: "T", note: "n" })];
    const claim = (id: string, citationId: string) => ({ id, text: id, reported: "", location: "", source: { kind: "citation" as const, citationId } });
    const m = create("manuscripts", { title: "Fictional", claims: [claim("1", a), claim("2", b), claim("3", c)] }).id;
    const sources = () => getState().data.manuscripts.find((x) => x.id === m)!.claims.map((x) => (x.source.kind === "citation" ? x.source.citationId : null));
    const find = (id: string) => getState().data.citations.find((x) => x.id === id);

    mergeRecords(a, [b, c]);
    expect(sources()).toEqual([a, a, a]);
    expect([find(b), find(c)]).toEqual([undefined, undefined]);
    expect(find(a)!.fields).toEqual({ title: "T", year: "2020", note: "n" });

    undo.last();
    expect(sources()).toEqual([a, b, c]);
    expect(find(a)!.fields).toEqual({ title: "T" });
    expect(find(b)!.fields.year).toBe("2020");

    expect(() => mergeRecords(a, ["gone"])).toThrow(/Nothing was merged/);
  });
});
