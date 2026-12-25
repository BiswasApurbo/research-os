import { toast } from "@/components/toast";
import { serializeBibtex } from "@/lib/bibtex";
import { mergeCitations, titleOf } from "@/lib/citations";
import type { Citation } from "@/lib/schema";
import { getState, remove, update } from "@/lib/store";
import { plural } from "@/lib/text";

export const STATUS_LABELS: Record<Citation["status"], string> = { to_read: "To read", reading: "Reading", read: "Read" };

export const nameOf = (c: Citation) => titleOf(c.fields) || c.key;
export const toBibtex = (list: Citation[]) => serializeBibtex(list.map(({ type, key, fields }) => ({ type, key, fields })));
export const otherKeys = (id: string | null) => getState().data.citations.filter((c) => c.id !== id).map((c) => c.key);

/** Change which citation claims rest on. `target` returns the new id, or null to leave a claim alone. */
function repointClaims(target: (claim: string, citationId: string) => string | null | undefined): Map<string, string> {
  const before = new Map<string, string>();
  for (const m of getState().data.manuscripts) {
    const claims = m.claims.map((c) => {
      if (c.source.kind !== "citation") return c;
      const next = target(`${m.id}/${c.id}`, c.source.citationId);
      if (!next || next === c.source.citationId) return c;
      before.set(`${m.id}/${c.id}`, c.source.citationId);
      return { ...c, source: { kind: "citation" as const, citationId: next } };
    });
    if (claims.some((c, i) => c !== m.claims[i])) update("manuscripts", m.id, { claims });
  }
  return before;
}

/** Fill `keepId` from the others, move their claims to it, then delete them. */
export function mergeRecords(keepId: string, otherIds: string[]): void {
  const all = getState().data.citations;
  const keep = all.find((c) => c.id === keepId);
  const others = otherIds.flatMap((id) => all.find((c) => c.id === id) ?? []);
  if (!keep || others.length !== otherIds.length || !others.length) throw new Error("One of these records no longer exists. Nothing was merged.");

  const { fields, tags, notes, status } = mergeCitations(keep, others);
  update("citations", keepId, { fields, tags, notes, status });
  // Claims move before the delete, because deleting a record clears whatever still points at it.
  const moved = repointClaims((_, citationId) => (otherIds.includes(citationId) ? keepId : null));
  const undos = otherIds.map((id) => remove("citations", id));

  toast(`Merged ${plural(others.length, "record")} into ${keep.key}.`, {
    undo: () => {
      undos.reverse().forEach((undo) => undo());
      update("citations", keepId, { fields: keep.fields, tags: keep.tags, notes: keep.notes, status: keep.status });
      repointClaims((claim, citationId) => (citationId === keepId ? moved.get(claim) : null));
    },
  });
}
