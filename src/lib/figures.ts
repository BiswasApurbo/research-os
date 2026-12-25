/**
 * Caption, alt text and LaTeX for a figure. Pure. Everything is composed from
 * what the user typed; nothing here looks at the image or adds a claim about it.
 */
import type { Figure } from "./schema";
import { escapeLatex, slugify } from "./text";

export type FigureText = Pick<
  Figure,
  "name" | "chartType" | "what" | "dataset" | "metric" | "takeaway" | "altText" | "label" | "fileName" | "width" | "placement"
>;

const DEFAULT_WIDTH = "0.8\\linewidth";
const DEFAULT_PLACEMENT = "t";

/** One line, no control characters. A blank line inside \caption is a LaTeX error. */
function clean(s: string): string {
   
  return s.replace(/\s+/g, " ").replace(/[\u0000-\u001f\u007f]/g, "").trim();
}
const hasWords = (s: string) => /[\p{L}\p{N}]/u.test(s);

/** One sentence with exactly one closing mark. Empty when nothing was said. */
function sentence(raw: string): string {
  let s = clean(raw);
  if (!hasWords(s)) return "";
  s = s
    .replace(/[\s,;:]+$/, "")
    .replace(/([!?…])\.+$/, "$1")
    .replace(/(^|[^.])\.\.$/, "$1.");
  // Capitalise an ordinary lower-case word only; "p-value", "mAP" and "kNN" stay as typed.
  s = s.replace(/^(?:a|\p{Ll}{2,})(?=[\s,]|$)/u, (w) => w[0].toUpperCase() + w.slice(1));
  return /[.!?…。।！？]["'”’»]*$/u.test(s) || /^\(.*[.!?…]\)$/u.test(s) ? s : `${s}.`;
}
const labelled = (label: string, raw: string) => (hasWords(clean(raw)) ? sentence(`${label}: ${clean(raw)}`) : "");

export function buildCaption(f: Pick<Figure, "what" | "dataset" | "metric" | "takeaway">): string {
  return [sentence(f.what), labelled("Dataset", f.dataset), labelled("Metric", f.metric), sentence(f.takeaway)]
    .filter(Boolean)
    .join(" ");
}

export function buildAltText(f: Pick<Figure, "chartType" | "what" | "metric" | "takeaway">): string {
  const type = hasWords(clean(f.chartType)) ? clean(f.chartType) : "";
  const what = hasWords(clean(f.what)) ? clean(f.what) : "";
  const repeats = type !== "" && what.toLowerCase().includes(type.toLowerCase());
  const subject = !type || repeats ? what : what ? `${type}: ${what}` : type;
  return [sentence(subject), labelled("Metric", f.metric), sentence(f.takeaway)].filter(Boolean).join(" ");
}

/** The parts a reader would miss, in the words the form uses. */
export function missingParts(f: Pick<Figure, "what" | "dataset" | "metric" | "takeaway" | "altText">): string[] {
  const parts: [string, string][] = [
    ["what the figure shows", f.what],
    ["dataset", f.dataset],
    ["metric", f.metric],
    ["takeaway", f.takeaway],
    ["alt text", f.altText],
  ];
  return parts.filter(([, value]) => !hasWords(clean(value))).map(([name]) => name);
}

/* ---------- LaTeX settings: each returns a safe value, and what was wrong ---------- */

type Checked = { value: string; problem?: string };

function checkWidth(raw: string): Checked {
  const s = raw.trim();
  if (!s) return { value: DEFAULT_WIDTH };
  const m = /^(\d+(?:\.\d+)?|\.\d+)?\s*(\\(?:linewidth|textwidth|columnwidth)|cm|mm|in|pt|pc|bp|em|ex)$/.exec(s);
  const relative = m?.[2].startsWith("\\");
  if (m && (m[1] ? Number(m[1]) > 0 : relative)) return { value: `${m[1] ?? ""}${m[2]}` };
  return { value: DEFAULT_WIDTH, problem: `The width is not one LaTeX accepts here, so ${DEFAULT_WIDTH} is used. Try 0.8\\linewidth, \\textwidth, 8cm or 3.5in.` };
}

function checkPlacement(raw: string): Checked {
  const s = raw.trim();
  if (!s) return { value: DEFAULT_PLACEMENT };
  const unique = new Set(s).size === s.length;
  if (s === "H" || (/^[htbp!]+$/.test(s) && /[htbp]/.test(s) && unique)) return { value: s };
  return { value: DEFAULT_PLACEMENT, problem: "The placement is not valid, so t is used. Use h, t, b, p and ! in any combination, or H on its own." };
}

const figureSlug = (f: Pick<Figure, "name">) => slugify(f.name, "figure");

function checkLabel(f: Pick<Figure, "name" | "label">): Checked {
  const typed = f.label.trim();
  const fallback = `fig:${figureSlug(f)}`;
  if (!typed) return { value: fallback };
  const value = typed.replace(/\s+/g, "-").replace(/[^A-Za-z0-9:._-]/g, "");
  if (!/[A-Za-z0-9]/.test(value)) return { value: fallback, problem: `The label has no usable characters, so ${fallback} is used.` };
  return value === typed ? { value } : { value, problem: `The label had characters LaTeX labels cannot safely use, so ${value} is used.` };
}

/** A relative path of plain characters. Empty when nothing usable is left. */
export function safeFileName(raw: string): string {
  const parts = raw
    .trim()
    .normalize("NFKD")
    .replace(/^[A-Za-z]:(?=[\\/])/, "")
    .split(/[\\/]+/)
    .map((p) => p.replace(/\s+/g, "-").replace(/[^A-Za-z0-9._+-]/g, ""))
    .filter((p) => /[^.]/.test(p));
  const last = parts.at(-1) ?? "";
  return /[A-Za-z0-9]/.test(last.replace(/\.[^.]*$/, "")) ? parts.join("/") : "";
}

function checkFile(f: Pick<Figure, "name" | "fileName">): Checked {
  const typed = f.fileName.trim();
  const fallback = `${figureSlug(f)}.pdf`;
  if (!typed) return { value: fallback };
  const value = safeFileName(typed);
  if (!value) return { value: fallback, problem: `The file name has no usable characters, so ${fallback} is used.` };
  if (value !== typed) return { value, problem: `The file name was changed to ${value} so LaTeX can read it. Name the file on disk to match.` };
  if (/\.(gif|webp|svg)$/i.test(value))
    return { value, problem: `\\includegraphics cannot read ${value.split(".").at(-1)!.toLowerCase()} files. Convert the image to PDF or PNG and update the file name.` };
  return { value };
}

/** What was replaced or will not compile, in plain words. */
export function figureProblems(f: Pick<Figure, "name" | "width" | "placement" | "label" | "fileName">): string[] {
  return [checkFile(f), checkLabel(f), checkWidth(f.width), checkPlacement(f.placement)].flatMap((c) => c.problem ?? []);
}

export function buildLatex(f: FigureText): string {
  const placement = checkPlacement(f.placement).value;
  const alt = escapeLatex(clean(f.altText));
  const options = [`width=${checkWidth(f.width).value}`, ...(alt ? [`alt={${alt}}`] : [])].join(", ");
  return [
    "% Needs \\usepackage{graphicx}.",
    ...(alt ? ["% The alt key needs a graphicx version that supports it. Remove alt={...} if yours does not."] : []),
    ...(placement === "H" ? ["% Placement H also needs \\usepackage{float}."] : []),
    `\\begin{figure}[${placement}]`,
    "  \\centering",
    `  \\includegraphics[${options}]{${checkFile(f).value}}`,
    `  \\caption{${escapeLatex(buildCaption(f))}}`,
    `  \\label{${checkLabel(f).value}}`,
    "\\end{figure}",
    "",
  ].join("\n");
}
