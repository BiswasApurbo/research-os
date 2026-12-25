/** Splitting pasted reviews and writing the response letter. Pure. */
import type { ReviewItem, ReviewRound } from "./schema";
import { escapeLatex } from "./text";

export const ITEM_STATUS: Record<ReviewItem["status"], string> = { open: "Open", drafted: "Response drafted", done: "Done", declined: "Declined with reason" };
export const SEVERITY: Record<ReviewItem["severity"], string> = { major: "Major", minor: "Minor", editorial: "Editorial" };

export type SplitComment = { reviewer: string; number: string; comment: string };

const REVIEWER = /^\s*#*\s*\**\s*((?:reviewer|referee|editor)\b[^:\n]{0,40}?)\s*[:.]?\s*\**\s*:?\s*$/i;
const NUMBERED = /^\s*(?:comment\s*|point\s*)?\(?(\d{1,2}(?:\.\d{1,2})?)[).:]\s+(?=\S)/i;

/**
 * Split pasted review text into comments. Text is copied verbatim; only the
 * numbering is taken off. "Reviewer 2" on its own line starts a new reviewer.
 * Numbered points split a review; without numbers, blank lines do.
 */
export function splitReview(text: string, defaultReviewer = "Reviewer 1"): SplitComment[] {
  const sections: { reviewer: string; lines: string[] }[] = [{ reviewer: defaultReviewer, lines: [] }];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const m = REVIEWER.exec(line);
    if (m) sections.push({ reviewer: m[1].trim(), lines: [] });
    else sections[sections.length - 1].lines.push(line);
  }
  const out: SplitComment[] = [];
  for (const s of sections) {
    const parts: { number: string; lines: string[] }[] = [{ number: "", lines: [] }];
    const numbered = s.lines.some((l) => NUMBERED.test(l));
    for (const line of s.lines) {
      const m = NUMBERED.exec(line);
      if (m) parts.push({ number: m[1], lines: [line.slice(m[0].length)] });
      else if (!numbered && !line.trim()) parts.push({ number: "", lines: [] });
      else parts[parts.length - 1].lines.push(line);
    }
    for (const p of parts) {
      const comment = p.lines.join("\n").trim();
      if (comment) out.push({ reviewer: s.reviewer, number: p.number, comment });
    }
  }
  return out;
}

export type Progress = { total: number; resolved: number; missingResponse: number; missingLocation: number };

export function progress(items: ReviewItem[]): Progress {
  return {
    total: items.length,
    resolved: items.filter((i) => i.status === "done" || i.status === "declined").length,
    missingResponse: items.filter((i) => !i.response.trim()).length,
    // A stated change should say where to find it.
    missingLocation: items.filter((i) => i.change.trim() && !i.location.trim()).length,
  };
}

export function groupByReviewer(items: ReviewItem[]): { reviewer: string; items: ReviewItem[] }[] {
  const groups = new Map<string, ReviewItem[]>();
  for (const i of items) groups.set(i.reviewer, [...(groups.get(i.reviewer) ?? []), i]);
  return [...groups].map(([reviewer, list]) => ({ reviewer, items: list }));
}

const MISSING = "[RESPONSE MISSING]";
type Meta = { title: string; submissionId: string };

const quote = (s: string) => s.trim().split("\n").map((l) => `> ${l}`.trimEnd()).join("\n");

export function letterMarkdown(round: ReviewRound, m: Meta): string {
  const out = ["# Response to reviewers", [`**Manuscript:** ${m.title || "Untitled"}`, m.submissionId && `**Submission ID:** ${m.submissionId}`, `**Round:** ${round.round}`].filter(Boolean).join("  \n")];
  if (round.opening.trim()) out.push(round.opening.trim());
  for (const g of groupByReviewer(round.items)) {
    out.push(`## ${g.reviewer}`);
    g.items.forEach((i, n) => {
      out.push(`### Comment ${i.number || n + 1}`, quote(i.comment), `**Response.** ${i.response.trim() || MISSING}`);
      if (i.change.trim()) out.push(`**Change made.** ${i.change.trim()}`);
      if (i.location.trim()) out.push(`**Location.** ${i.location.trim()}`);
    });
  }
  return out.join("\n\n") + "\n";
}

const tex = (s: string) => escapeLatex(s.trim()).replace(/\n{2,}/g, "\n\n\\medskip\n\n");

export function letterLatex(round: ReviewRound, m: Meta): string {
  const out = [
    "\\documentclass[11pt]{article}\n\\usepackage[T1]{fontenc}\n\\usepackage[utf8]{inputenc}\n\\usepackage[margin=2.5cm]{geometry}\n\\setlength{\\parindent}{0pt}\n\\setlength{\\parskip}{6pt}\n\\begin{document}",
    "\\section*{Response to reviewers}",
    [`\\textbf{Manuscript:} ${tex(m.title || "Untitled")}`, m.submissionId && `\\textbf{Submission ID:} ${tex(m.submissionId)}`, `\\textbf{Round:} ${round.round}`].filter(Boolean).join("\\\\\n"),
  ];
  if (round.opening.trim()) out.push(tex(round.opening));
  for (const g of groupByReviewer(round.items)) {
    out.push(`\\section*{${tex(g.reviewer)}}`);
    g.items.forEach((i, n) => {
      out.push(`\\subsection*{Comment ${tex(i.number || String(n + 1))}}`, `\\begin{quote}\\itshape\n${tex(i.comment)}\n\\end{quote}`, `\\textbf{Response.} ${i.response.trim() ? tex(i.response) : `\\textbf{${MISSING}}`}`);
      if (i.change.trim()) out.push(`\\textbf{Change made.} ${tex(i.change)}`);
      if (i.location.trim()) out.push(`\\textbf{Location.} ${tex(i.location)}`);
    });
  }
  return [...out, "\\end{document}"].join("\n\n") + "\n";
}
