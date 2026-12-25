/** Export and import. Pure: nothing here touches storage. */
import { z } from "zod";
import { countRecords, duplicateIds, repairReferences } from "./integrity";
import { COLLECTIONS, SCHEMA_VERSION, dataSchema, settingsSchema, type AppState, type Collection, type Data } from "./schema";

export type Images = Record<string, string>;

export const IMAGE_DATA_URL = /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

const envelopeSchema = z.object({
  app: z.literal("research-os"),
  schemaVersion: z.number().int(),
  exportedAt: z.string(),
  data: dataSchema,
  settings: settingsSchema.optional(),
  images: z.record(z.string(), z.string().regex(IMAGE_DATA_URL, "must be a base64 image")).default({}),
});

export type ImportFile = { data: Data; settings: AppState["settings"] | null; images: Images; exportedAt: string; repaired: number };
export type ParseResult = { ok: true; file: ImportFile } | { ok: false; errors: string[] };

export function buildExport(state: AppState, images: Images, now: number): string {
  return JSON.stringify(
    {
      app: "research-os",
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date(now).toISOString(),
      data: state.data,
      settings: state.settings,
      images,
    },
    null,
    2,
  );
}

export function parseImport(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`This is not valid JSON: ${e instanceof Error ? e.message : String(e)}`] };
  }
  const head = z.object({ app: z.string(), schemaVersion: z.number() }).safeParse(raw);
  if (!head.success || head.data.app !== "research-os") {
    return { ok: false, errors: ["This file was not exported from Research OS."] };
  }
  if (head.data.schemaVersion !== SCHEMA_VERSION) {
    return {
      ok: false,
      errors: [`The file uses data version ${head.data.schemaVersion}; this app reads version ${SCHEMA_VERSION}.`],
    };
  }
  const parsed = envelopeSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.slice(0, 12).map((i) => `${i.path.map(String).join(".") || "file"}: ${i.message}`),
    };
  }
  const dupes = duplicateIds(parsed.data.data);
  if (dupes.length) return { ok: false, errors: dupes.slice(0, 12).map((d) => `${d}: the same id appears twice`) };
  const { data, repaired } = repairReferences(parsed.data.data);
  return {
    ok: true,
    file: {
      data,
      settings: parsed.data.settings ?? null,
      images: parsed.data.images,
      exportedAt: parsed.data.exportedAt,
      repaired,
    },
  };
}

export type MergeSummary = { added: number; updated: number; kept: number };

/**
 * Add imported records to existing ones. When both sides have a record, the one
 * edited most recently wins; a tie keeps the existing record.
 */
export function mergeData(current: Data, incoming: Data): { data: Data; summary: MergeSummary } {
  const summary: MergeSummary = { added: 0, updated: 0, kept: 0 };
  const mergeOne = <C extends Collection>(c: C): Data[C] => {
    type R = { id: string; updatedAt: string };
    const out = new Map((current[c] as R[]).map((r) => [r.id, r]));
    for (const r of incoming[c] as R[]) {
      const mine = out.get(r.id);
      if (!mine) {
        out.set(r.id, r);
        summary.added += 1;
      } else if (Date.parse(r.updatedAt) > Date.parse(mine.updatedAt)) {
        out.set(r.id, r);
        summary.updated += 1;
      } else summary.kept += 1;
    }
    return [...out.values()] as Data[C];
  };
  const merged = Object.fromEntries(COLLECTIONS.map((c) => [c, mergeOne(c)])) as unknown as Data;
  return { data: repairReferences(merged).data, summary };
}

export function describeCounts(data: Data): string {
  const parts = COLLECTIONS.filter((c) => data[c].length).map((c) => `${data[c].length} ${c}`);
  return countRecords(data) === 0 ? "no records" : parts.join(", ");
}
