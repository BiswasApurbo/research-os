import type { Manuscript, ManuscriptStatus } from "./schema";

export const STATUS_LABEL: Record<ManuscriptStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  revision: "Revision",
  accepted: "Accepted",
  rejected: "Rejected",
};

const NEXT: Record<ManuscriptStatus, ManuscriptStatus[]> = {
  draft: ["submitted"],
  submitted: ["under_review", "rejected", "accepted"],
  under_review: ["revision", "accepted", "rejected"],
  revision: ["submitted", "under_review"],
  accepted: [],
  rejected: ["draft"],
};

/** The moves the pipeline allows from a status. Anything else is a correction. */
export function nextStatuses(from: ManuscriptStatus): ManuscriptStatus[] {
  return NEXT[from];
}

export function changeStatus(
  m: Manuscript,
  to: ManuscriptStatus,
  at: string,
  id: string,
  note = "",
): Pick<Manuscript, "status" | "statusHistory"> {
  if (m.status === to) return { status: m.status, statusHistory: m.statusHistory };
  const corrected = !NEXT[m.status].includes(to);
  const full = [corrected ? `Correction from ${STATUS_LABEL[m.status]}` : "", note.trim()].filter(Boolean).join(": ");
  return { status: to, statusHistory: [...m.statusHistory, { id, status: to, at, note: full }] };
}

export type DiffLine = { kind: "same" | "added" | "removed"; text: string };

/** Line diff by longest common subsequence. Returns null above ~4M comparisons. */
export function diffLines(before: string, after: string): DiffLine[] | null {
  const a = before === "" ? [] : before.split("\n");
  const b = after === "" ? [] : after.split("\n");
  if (a.length * b.length > 4_000_000) return null;
  const w = b.length + 1;
  const lcs = new Uint32Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i * w + j] =
        a[i] === b[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ kind: "same", text: a[i] });
      i++;
      j++;
    } else if (i < a.length && (j >= b.length || lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])) {
      out.push({ kind: "removed", text: a[i++] });
    } else out.push({ kind: "added", text: b[j++] });
  }
  return out;
}
