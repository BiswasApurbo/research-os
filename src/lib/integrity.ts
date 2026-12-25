/** Relationships between records: what points where, and how to keep it valid. */
import { COLLECTIONS, type ClaimSource, type Collection, type Data } from "./schema";

export function emptyData(): Data {
  return {
    projects: [],
    manuscripts: [],
    experiments: [],
    verifications: [],
    reviews: [],
    citations: [],
    deadlines: [],
    figures: [],
  };
}

/** Clear every reference to a record that does not exist. Records themselves are never dropped. */
export function repairReferences(data: Data): { data: Data; repaired: number } {
  const ids = Object.fromEntries(COLLECTIONS.map((c) => [c, new Set(data[c].map((r) => r.id))])) as Record<
    Collection,
    Set<string>
  >;
  let repaired = 0;
  const ref = (value: string | null, target: Collection): string | null => {
    if (value === null || ids[target].has(value)) return value;
    repaired += 1;
    return null;
  };
  const out: Data = {
    ...data,
    manuscripts: data.manuscripts.map((m) => ({
      ...m,
      projectId: ref(m.projectId, "projects"),
      claims: m.claims.map((c) => {
        const s = c.source;
        const ok =
          s.kind === "none" ||
          (s.kind === "experiment" && ids.experiments.has(s.experimentId)) ||
          (s.kind === "verification" && ids.verifications.has(s.verificationId)) ||
          (s.kind === "citation" && ids.citations.has(s.citationId));
        if (ok) return c;
        repaired += 1;
        return { ...c, source: { kind: "none" as const } };
      }),
    })),
    experiments: data.experiments.map((e) => ({ ...e, projectId: ref(e.projectId, "projects") })),
    verifications: data.verifications.map((v) => ({ ...v, manuscriptId: ref(v.manuscriptId, "manuscripts") })),
    reviews: data.reviews.map((r) => ({ ...r, manuscriptId: ref(r.manuscriptId, "manuscripts") })),
    deadlines: data.deadlines.map((d) => ({ ...d, manuscriptId: ref(d.manuscriptId, "manuscripts") })),
    figures: data.figures.map((f) => ({ ...f, manuscriptId: ref(f.manuscriptId, "manuscripts") })),
  };
  return { data: repaired ? out : data, repaired };
}

/** After `id` is restored, give back the references to it that `before` had and that are still empty. */
export function relink(now: Data, before: Data, id: string): Data {
  type Linked = { id: string; projectId?: string | null; manuscriptId?: string | null };
  const link = <T extends Linked>(rows: T[], old: Linked[]): T[] =>
    rows.map((r) => {
      const was = old.find((o) => o.id === r.id);
      const patch: Partial<Linked> = {};
      if (was?.projectId === id && r.projectId === null) patch.projectId = id;
      if (was?.manuscriptId === id && r.manuscriptId === null) patch.manuscriptId = id;
      return Object.keys(patch).length ? { ...r, ...patch } : r;
    });
  const target = (s: ClaimSource) =>
    s.kind === "experiment" ? s.experimentId : s.kind === "verification" ? s.verificationId : s.kind === "citation" ? s.citationId : null;
  return {
    ...now,
    manuscripts: link(now.manuscripts, before.manuscripts).map((m) => {
      const old = before.manuscripts.find((o) => o.id === m.id);
      const claims = m.claims.map((c) => {
        const source = old?.claims.find((o) => o.id === c.id)?.source;
        return c.source.kind === "none" && source && target(source) === id ? { ...c, source } : c;
      });
      return claims.some((c, i) => c !== m.claims[i]) ? { ...m, claims } : m;
    }),
    experiments: link(now.experiments, before.experiments),
    verifications: link(now.verifications, before.verifications),
    reviews: link(now.reviews, before.reviews),
    deadlines: link(now.deadlines, before.deadlines),
    figures: link(now.figures, before.figures),
  };
}

/** Ids that occur more than once in one collection. */
export function duplicateIds(data: Data): string[] {
  const out: string[] = [];
  for (const c of COLLECTIONS) {
    const seen = new Set<string>();
    for (const r of data[c]) {
      if (seen.has(r.id)) out.push(`${c}/${r.id}`);
      seen.add(r.id);
    }
  }
  return out;
}

export function countRecords(data: Data): number {
  return COLLECTIONS.reduce((n, c) => n + data[c].length, 0);
}

export function countDemo(data: Data): number {
  return COLLECTIONS.reduce((n, c) => n + data[c].filter((r) => r.demo).length, 0);
}

export function withoutDemo(data: Data): Data {
  const kept = Object.fromEntries(
    COLLECTIONS.map((c) => [c, (data[c] as { demo: boolean }[]).filter((r) => !r.demo)]),
  ) as unknown as Data;
  return repairReferences(kept).data;
}
