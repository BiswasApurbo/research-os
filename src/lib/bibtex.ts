/**
 * BibTeX reading, writing and display.
 *
 * Braces are counted the way BibTeX itself counts them: a backslash does not
 * hide a brace. Values are kept raw apart from whitespace, so a file that is
 * imported and exported again says the same thing.
 */

export type BibEntry = { type: string; key: string; fields: Record<string, string> };

const MONTHS: Record<string, string> = {
  jan: "January", feb: "February", mar: "March", apr: "April", may: "May", jun: "June",
  jul: "July", aug: "August", sep: "September", oct: "October", nov: "November", dec: "December",
};

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const isSpace = (c: string | undefined) => c !== undefined && /\s/.test(c);

/** Index just past the brace that closes the one at `open`, or -1. */
function closeBrace(text: string, open: number, limit: number): number {
  let depth = 0;
  for (let i = open; i < limit; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i + 1;
  }
  return -1;
}

class Malformed extends Error {}

/** Reads one `@type{...}` body. It never looks past `limit`, where the next entry starts. */
class Reader {
  constructor(
    readonly text: string,
    public pos: number,
    readonly limit: number,
    readonly closer: string,
    readonly macros: Map<string, string>,
    readonly report: (pos: number, message: string) => void,
  ) {}

  peek(): string | undefined {
    return this.pos < this.limit ? this.text[this.pos] : undefined;
  }

  space() {
    while (isSpace(this.peek())) this.pos++;
  }

  fail(): never {
    const c = this.peek();
    throw new Malformed(
      c === undefined ? `the closing ${this.closer} is missing` : `unexpected “${c}” on line ${lineAt(this.text, this.pos)}`,
    );
  }

  take(pattern: RegExp): string {
    pattern.lastIndex = this.pos;
    const found = pattern.exec(this.text)?.[0] ?? "";
    const word = found.slice(0, this.limit - this.pos);
    this.pos += word.length;
    return word;
  }

  name(): string {
    return this.take(/[^\s"#%'(),={}]+/y).toLowerCase();
  }

  /** A value: pieces joined by #. Null when nothing is there. */
  value(): string | null {
    let out = "";
    for (let first = true; ; first = false) {
      this.space();
      const c = this.peek();
      if (c === "{") {
        const end = closeBrace(this.text, this.pos, this.limit);
        if (end < 0) throw new Malformed("a value is missing its closing }");
        out += this.text.slice(this.pos + 1, end - 1);
        this.pos = end;
      } else if (c === '"') {
        out += this.quoted();
      } else {
        const start = this.pos;
        const word = this.take(/[^\s"#(),={}]+/y);
        if (!word) {
          if (first && (c === "," || c === this.closer)) return null;
          this.fail();
        }
        const macro = this.macros.get(word.toLowerCase());
        if (macro === undefined && !/^\d+$/.test(word))
          this.report(start, `“${word}” is not in quotes or braces and is not a defined @string. It was kept as text.`);
        out += macro ?? word;
      }
      this.space();
      if (this.peek() !== "#") return squash(out);
      this.pos++;
    }
  }

  quoted(): string {
    const start = ++this.pos;
    let depth = 0;
    for (; this.pos < this.limit; this.pos++) {
      const c = this.text[this.pos];
      if (c === "{") depth++;
      else if (c === "}" && --depth < 0) break;
      else if (c === '"' && depth === 0) return this.text.slice(start, this.pos++);
    }
    throw new Malformed("a quoted value is not closed, or its braces do not match");
  }

  key(entryPos: number, type: string): string {
    const missing = () => this.report(entryPos, `@${type} has no citation key.`);
    this.space();
    const start = this.pos;
    const raw = this.take(this.closer === ")" ? /[^,={}")]*/y : /[^,={}"]*/y);
    const words = raw.split(/\s+/).filter(Boolean);
    const stop = this.peek();
    if (stop === "=") {
      // The first field was reached without a comma, or without any key at all.
      const field = words.pop();
      if (field === undefined) this.fail();
      this.pos = start + raw.lastIndexOf(field);
      if (!words.length) missing();
      else this.report(entryPos, `A comma is missing after the key “${words.join("")}”.`);
      return words.join("");
    }
    if (stop !== "," && stop !== this.closer) this.fail();
    if (!words.length) missing();
    else if (words.length > 1) this.report(entryPos, `The key “${words.join(" ")}” contained spaces. They were removed.`);
    return words.join("");
  }

  fields(): Record<string, string> {
    const out: Record<string, string> = {};
    for (;;) {
      this.space();
      while (this.peek() === ",") {
        this.pos++;
        this.space();
      }
      if (this.peek() === this.closer) {
        this.pos++;
        return out;
      }
      const at = this.pos;
      const name = this.name();
      if (!name) this.fail();
      this.space();
      if (this.peek() !== "=") throw new Malformed(`“${name}” is not followed by = and a value`);
      this.pos++;
      const value = this.value();
      if (value === null) this.report(at, `The field “${name}” has no value. It was left out.`);
      else if (Object.hasOwn(out, name)) this.report(at, `The field “${name}” appears twice in one entry. The first one was kept.`);
      else out[name] = value;
      this.space();
      const next = this.peek();
      if (next === "," || next === this.closer) continue;
      const ahead = /[^\s"#%'(),={}]+\s*=/y;
      ahead.lastIndex = this.pos;
      if (next !== undefined && ahead.test(this.text)) this.report(at, `A comma is missing after the field “${name}”.`);
      else this.fail();
    }
  }
}

function lineAt(text: string, pos: number): number {
  let line = 1;
  for (let i = text.indexOf("\n"); i >= 0 && i < pos; i = text.indexOf("\n", i + 1)) line++;
  return line;
}

/**
 * Parse a .bib file. Problems are reported as "Line N: ..." and never stop the
 * rest of the file from being read. An entry that starts on its own line always
 * ends the one before it, so a missing brace cannot swallow its neighbours.
 */
export function parseBibtex(text: string): { entries: BibEntry[]; errors: string[] } {
  const entries: BibEntry[] = [];
  const problems: { pos: number; message: string }[] = [];
  const report = (pos: number, message: string) => void problems.push({ pos, message });
  const macros = new Map(Object.entries(MONTHS));

  const starts = [...text.matchAll(/^[ \t]*@[ \t]*[A-Za-z]+\s*[{(][^,={}"()]*[,=]/gm)].map((m) => m.index + m[0].indexOf("@"));
  let nextStart = 0;
  const header = /@[ \t]*([A-Za-z][\w-]*)(\s*[{(])?/g;

  for (let m = header.exec(text); m; m = header.exec(text)) {
    const at = m.index;
    const type = m[1].toLowerCase();
    const lineStart = /(^|\n)[ \t]*$/.test(text.slice(Math.max(0, at - 200), at));
    if (!m[2]) {
      if (lineStart && type !== "comment" && /^(article|book|booklet|conference|inbook|incollection|inproceedings|manual|mastersthesis|misc|online|phdthesis|preamble|proceedings|string|techreport|unpublished)$/.test(type))
        report(at, `@${type} is not followed by an opening brace. It was skipped.`);
      continue;
    }
    // "someone@example(" in running text is not an entry.
    if (/\w/.test(text[at - 1] ?? "")) continue;

    const body = header.lastIndex;
    const opener = text[body - 1];
    if (type === "comment") {
      // A balanced block is skipped whole; otherwise only the rest of the line is a comment.
      const end = opener === "{" ? closeBrace(text, body - 1, text.length) : -1;
      const eol = text.indexOf("\n", body);
      header.lastIndex = end > 0 ? end : eol < 0 ? text.length : eol;
      continue;
    }

    while (nextStart < starts.length && starts[nextStart] <= at) nextStart++;
    const r = new Reader(text, body, starts[nextStart] ?? text.length, opener === "{" ? "}" : ")", macros, report);
    const reportedBefore = problems.length;
    try {
      if (type === "preamble") {
        r.value();
        if (r.peek() !== r.closer) r.fail();
        r.pos++;
      } else if (type === "string") {
        for (const [name, value] of Object.entries(r.fields())) macros.set(name, value);
      } else {
        const key = r.key(at, type);
        entries.push({ type, key, fields: r.fields() });
      }
      header.lastIndex = r.pos;
    } catch (e) {
      if (!(e instanceof Malformed)) throw e;
      problems.length = reportedBefore;
      report(at, `This @${type} could not be read and was skipped: ${e.message}.`);
      header.lastIndex = body;
    }
  }
  problems.sort((a, b) => a.pos - b.pos);
  return { entries, errors: problems.map((p) => `Line ${lineAt(text, p.pos)}: ${p.message}`) };
}

/**
 * Braces without a partner would break every entry after them. They are written
 * as \textbraceleft{} and \textbraceright{}, which LaTeX prints as the same
 * character. Balanced values are returned unchanged.
 */
export function balanceBraces(value: string): string {
  const lone = new Set<number>();
  const open: number[] = [];
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "{") open.push(i);
    else if (value[i] === "}" && open.pop() === undefined) lone.add(i);
  }
  open.forEach((i) => lone.add(i));
  if (!lone.size) return value;
  let out = "";
  for (let i = 0; i < value.length; i++) {
    if (!lone.has(i)) {
      out += value[i];
      continue;
    }
    // "\{" already meant a printed brace, so its backslash goes with it.
    if ((/\\+$/.exec(out)?.[0].length ?? 0) % 2 === 1) out = out.slice(0, -1);
    out += value[i] === "{" ? "\\textbraceleft{}" : "\\textbraceright{}";
  }
  return out;
}

/**
 * Write entries as BibTeX, every value in braces. Anything `parseBibtex` returned
 * reads back identically. Hand-typed input is made safe first: unmatched braces
 * go through `balanceBraces`, whitespace is squashed, and characters that would
 * end a type, key or field name are removed.
 */
export function serializeBibtex(entries: BibEntry[]): string {
  return entries
    .map((e) => {
      const type = e.type.toLowerCase().replace(/[^a-z0-9_-]/g, "").replace(/^[^a-z]+/, "") || "misc";
      const key = e.key.replace(/[\s,={}"]/g, "");
      const lines = Object.entries(e.fields).flatMap(([name, value]) => {
        const safe = name.toLowerCase().replace(/[\s"#%'(),={}]/g, "");
        return safe ? [`  ${safe} = {${balanceBraces(squash(value))}},\n`] : [];
      });
      return `@${type}{${key},\n${lines.join("")}}\n`;
    })
    .join("\n");
}

/* ---------- display ---------- */

const ACCENTS: Record<string, string> = {
  "`": "\u0300", "'": "\u0301", "^": "\u0302", "~": "\u0303", '"': "\u0308", "=": "\u0304", ".": "\u0307",
  u: "\u0306", v: "\u030c", H: "\u030b", c: "\u0327", k: "\u0328", r: "\u030a", d: "\u0323", b: "\u0331", t: "\u0361",
};
const SYMBOLS: Record<string, string> = {
  ss: "ß", o: "ø", O: "Ø", l: "ł", L: "Ł", aa: "å", AA: "Å", ae: "æ", AE: "Æ", oe: "œ", OE: "Œ",
  i: "ı", j: "ȷ", dh: "ð", DH: "Ð", dj: "đ", DJ: "Đ", th: "þ", TH: "Þ",
  textbackslash: "\\", textasciitilde: "~", textasciicircum: "^", textbraceleft: "{", textbraceright: "}",
  textendash: "–", textemdash: "—", textquoteright: "’", textquoteleft: "‘", textunderscore: "_",
  ldots: "…", dots: "…", LaTeX: "LaTeX", TeX: "TeX", times: "×", pm: "±", S: "§", copyright: "©",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", lambda: "λ", mu: "μ", pi: "π", sigma: "σ",
  tau: "τ", phi: "φ", chi: "χ", psi: "ψ", omega: "ω", theta: "θ", eta: "η", kappa: "κ", rho: "ρ", ell: "ℓ",
};
/** Style switches that take no argument. */
const SWITCHES = new Set(["em", "it", "bf", "sc", "rm", "tt", "sl", "sf", "relax", "protect", "noopsort"]);

/** End of the group opened at `open`, treating \{ and \} as printed characters. */
function groupEnd(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === "{") depth++;
    else if (s[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

function convert(s: string): string {
  let out = "";
  let i = 0;
  let math = false;
  const skipSpace = () => {
    while (isSpace(s[i])) i++;
  };
  /** The next command argument: a group, a command or one character. */
  const argument = (): string => {
    skipSpace();
    if (i >= s.length || s[i] === "}") return "";
    const start = i;
    if (s[i] === "{") {
      const end = groupEnd(s, i);
      if (end < 0) return "";
      i = end + 1;
      return convert(s.slice(start + 1, end));
    }
    if (s[i] === "\\") {
      i += /^\\([A-Za-z]+|[\s\S]?)/.exec(s.slice(i))![0].length;
      const command = s.slice(start, i);
      if (/[A-Za-z]$/.test(command)) skipSpace();
      return convert(command);
    }
    const char = String.fromCodePoint(s.codePointAt(i)!);
    i += char.length;
    return char;
  };
  const accent = (mark: string) => {
    const [first = "", ...rest] = [...argument()];
    if (!first.trim()) return mark === "~" || mark === "^" ? mark : "";
    const base = first === "ı" ? "i" : first === "ȷ" ? "j" : first;
    return (base + ACCENTS[mark]).normalize("NFC") + rest.join("");
  };

  while (i < s.length) {
    const c = s[i];
    if (c === "\\") {
      const name = /^[A-Za-z]+/.exec(s.slice(i + 1, i + 40))?.[0];
      if (!name) {
        const symbol = s[i + 1];
        i += 2;
        if (symbol === undefined) out += "\\";
        else if (symbol in ACCENTS) out += accent(symbol);
        else if (symbol === "\\" || symbol === "," || symbol === ";" || symbol === ":" || isSpace(symbol)) out += " ";
        else if (symbol !== "-" && symbol !== "/" && symbol !== "!") out += symbol;
        continue;
      }
      i += name.length + 1;
      if (Object.hasOwn(ACCENTS, name)) out += accent(name);
      else if (Object.hasOwn(SYMBOLS, name)) {
        out += SYMBOLS[name];
        skipSpace();
      } else if (SWITCHES.has(name)) skipSpace();
      // An unknown command with an argument shows the argument; without one it stays visible.
      else if (s[i] !== "{") out += `\\${name}`;
    } else if (c === "{" || c === "}") i++;
    else if (c === "~") {
      out += " ";
      i++;
    } else if (c === "$" && (math || s.indexOf("$", i + 1) > 0)) {
      math = !math;
      i++;
    } else if (s.startsWith("---", i)) {
      out += "—";
      i += 3;
    } else if (s.startsWith("--", i)) {
      out += "–";
      i += 2;
    } else if (s.startsWith("``", i)) {
      out += "“";
      i += 2;
    } else if (s.startsWith("''", i)) {
      out += "”";
      i += 2;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** Readable text for display and search. Never written back to a record. */
export function latexToText(value: string): string {
  return squash(convert(value)).normalize("NFC");
}

/** A URL or DOI with LaTeX escapes removed. Unlike `latexToText` it leaves -- and ~ alone. */
export function plainIdentifier(value: string): string {
  return value
    .replace(/\\url\b/g, "")
    .replace(/\\textasciitilde\b/g, "~")
    .replace(/\\([_%&#~$])/g, "$1")
    .replace(/[{}\s]/g, "");
}

/* ---------- names ---------- */

export type Author = {
  /** "others" is BibTeX for et al. */
  kind: "person" | "group" | "others";
  first: string;
  von: string;
  last: string;
  suffix: string;
};

/** Split where `separator` matches outside braces. */
function splitOutside(value: string, separator: RegExp): string[] {
  const parts: string[] = [];
  const sticky = new RegExp(separator.source, "iy");
  let depth = 0;
  let start = 0;
  let i = 0;
  while (i < value.length) {
    if (value[i] === "\\") {
      // An escaped character, such as the ~ in "\~n", never separates anything.
      i += 2;
      continue;
    }
    if (value[i] === "{") depth++;
    else if (value[i] === "}") depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      sticky.lastIndex = i;
      const m = sticky.exec(value);
      if (m) {
        parts.push(value.slice(start, i));
        i = start = i + m[0].length;
        continue;
      }
    }
    i++;
  }
  return [...parts, value.slice(start)];
}

/** BibTeX's rule: a particle starts with a lowercase letter that is not protected by braces. */
function isParticle(word: string): boolean {
  if (word.startsWith("{") && word[1] !== "\\") return false;
  const letter = /\p{L}/u.exec(latexToText(word))?.[0];
  return letter !== undefined && letter !== letter.toUpperCase();
}

const join = (words: string[]) => latexToText(words.join(" "));

/** Names from an author or editor field, decoded for display. */
export function parseAuthors(value: string): Author[] {
  const names = splitOutside(` ${squash(value)} `, /\s+and(?=\s)/);
  return names.flatMap((raw): Author[] => {
    const name = raw.trim();
    if (!name) return [];
    const blank = { first: "", von: "", last: "", suffix: "" };
    if (/^others$/i.test(name)) return [{ ...blank, kind: "others" }];
    if (name.startsWith("{") && groupEnd(name, 0) === name.length - 1) return [{ ...blank, kind: "group", last: latexToText(name) }];

    const parts = splitOutside(name, /,/).map((p) => splitOutside(p.trim(), /[\s~]+/).filter(Boolean));
    if (parts.length === 1) {
      const words = parts[0];
      const from = words.findIndex((w, i) => i < words.length - 1 && isParticle(w));
      if (from < 0) return [{ ...blank, kind: "person", first: join(words.slice(0, -1)), last: join(words.slice(-1)) }];
      let to = from;
      words.forEach((w, i) => i < words.length - 1 && isParticle(w) && (to = i));
      return [{ ...blank, kind: "person", first: join(words.slice(0, from)), von: join(words.slice(from, to + 1)), last: join(words.slice(to + 1)) }];
    }
    const family = parts[0];
    let cut = 0;
    family.forEach((w, i) => i < family.length - 1 && isParticle(w) && (cut = i + 1));
    return [
      {
        kind: "person",
        first: join(parts.length > 2 ? parts.slice(2).flat() : parts[1]),
        von: join(family.slice(0, cut)),
        last: join(family.slice(cut)),
        suffix: parts.length > 2 ? join(parts[1]) : "",
      },
    ];
  });
}

export function formatAuthor(a: Author): string {
  if (a.kind === "others") return "et al.";
  return [a.first, a.von, a.last].filter(Boolean).join(" ") + (a.suffix ? `, ${a.suffix}` : "");
}
