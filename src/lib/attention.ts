/** What needs a decision, and how far along the guided path the workspace is. Pure. */
import type { AgendaItem } from "./agenda";
import { traceClaim } from "./claims";
import { unsupportedTicks } from "./reproducibility";
import type { Data, ModuleKey, Settings } from "./schema";
import { plural } from "./text";
import { countdown } from "./time";
import { evaluate, overall } from "./verify";

export type AttentionItem = { id: string; tone: "bad" | "warn"; title: string; detail: string; href: string };

export function buildAttention(data: Data, agenda: AgendaItem[], modules: Settings["modules"], now: number): AttentionItem[] {
  const out: AttentionItem[] = [];
  for (const a of agenda) {
    if (a.at <= now) {
      // A missed venue deadline is history, but a paper's own overdue task still needs doing.
      if (a.kind !== "venue") out.push({ id: `late-${a.id}`, tone: "bad", title: a.title, detail: `Overdue, ${countdown(a.at, now).label}.`, href: a.href });
    } else if (a.startStatus === "late") out.push({ id: `start-${a.id}`, tone: "warn", title: a.title, detail: "The last safe start has passed.", href: a.href });
  }
  if (modules.manuscripts)
    for (const m of data.manuscripts) {
      const bad = m.claims.filter((c) => traceClaim(c, data).tone === "bad");
      if (bad.length) out.push({ id: `claims-${m.id}`, tone: "bad", title: m.title, detail: `${plural(bad.length, "claim")} without matching evidence.`, href: `/manuscripts/${m.id}` });
    }
  if (modules.verifier)
    for (const v of data.verifications) {
      const o = overall(evaluate(v.input));
      if (o.tone === "bad" || o.tone === "warn") out.push({ id: `verify-${v.id}`, tone: o.tone, title: v.title, detail: `${o.label}.`, href: `/verifier?open=${v.id}` });
    }
  if (modules.reviews)
    for (const r of data.reviews) {
      const open = r.items.filter((i) => i.status === "open").length;
      if (open) out.push({ id: `review-${r.id}`, tone: "warn", title: r.title, detail: `${plural(open, "comment")} without a response.`, href: `/reviews/${r.id}` });
    }
  if (modules.experiments)
    for (const e of data.experiments) {
      const n = unsupportedTicks(e);
      if (n.length) out.push({ id: `exp-${e.id}`, tone: "warn", title: e.name, detail: n[0], href: `/experiments/${e.id}` });
    }
  return out.sort((a, b) => Number(a.tone === "warn") - Number(b.tone === "warn"));
}

export type GuideStep = { module: ModuleKey; title: string; why: string; action: string; href: string; done: boolean };

/** The guided path. A step is done when the user's own (non-demo) data shows it. */
export function buildGuide(all: Data): GuideStep[] {
  const mine = <T extends { demo: boolean }>(rows: T[]) => rows.filter((r) => !r.demo);
  const manuscripts = mine(all.manuscripts);
  return [
    { module: "experiments", title: "Log an experiment", why: "Dataset, seed, settings and metrics, recorded while you still remember them.", action: "Log experiment", href: "/experiments?new=1", done: mine(all.experiments).length > 0 },
    { module: "verifier", title: "Verify the results", why: "Recompute every reported number from the confusion matrix before it reaches a paper.", action: "Verify results", href: "/verifier", done: mine(all.verifications).length > 0 },
    { module: "manuscripts", title: "Start the manuscript", why: "Give the paper a home for its drafts, coauthors and deadlines.", action: "Add manuscript", href: "/manuscripts?new=1", done: manuscripts.length > 0 },
    { module: "manuscripts", title: "Link claims to evidence", why: "Each number in the text points at the run or verification that supports it.", action: "Open manuscripts", href: "/manuscripts", done: manuscripts.some((m) => m.claims.some((c) => c.source.kind !== "none")) },
    { module: "figures", title: "Caption the figures", why: "Say what is shown, on which data, with which metric, and what to take away.", action: "Add figure", href: "/figures?new=1", done: mine(all.figures).length > 0 },
    { module: "citations", title: "Import your references", why: "Bring in a BibTeX file and clear out the duplicates.", action: "Open citations", href: "/citations", done: mine(all.citations).length > 0 },
    { module: "deadlines", title: "Choose a deadline", why: "See the date you must start by, not only the date it is due.", action: "Add deadline", href: "/deadlines?new=1", done: mine(all.deadlines).length > 0 },
    { module: "reviews", title: "Answer the reviewers", why: "Track every comment to a response, a change and a place in the paper.", action: "Add review round", href: "/reviews?new=1", done: mine(all.reviews).length > 0 },
  ];
}
