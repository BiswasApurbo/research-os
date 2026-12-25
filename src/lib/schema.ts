/**
 * The single source of truth for every record Research OS stores.
 *
 * Zod schemas validate data at the two places it can be wrong: when it is read
 * back from the browser and when a JSON file is imported. TypeScript types are
 * inferred from them, so the two can never drift.
 */
import { z } from "zod";

export const SCHEMA_VERSION = 1;

const id = z.string().min(1).max(120);
const text = z.string().max(200_000);
const short = z.string().max(2_000);
const isoInstant = z.string().refine((s) => !Number.isNaN(Date.parse(s)), "must be an ISO date-time");
/** Calendar date, no time or zone. */
const isoDate = z.string().refine((s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}, "must be a real date (YYYY-MM-DD)");
/** A clock reading somewhere, meaningless until paired with a timezone. */
const wallTime = z.string().refine(
  (s) => /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(s) && isoDate.safeParse(s.slice(0, 10)).success,
  "must be a real local date-time (YYYY-MM-DDTHH:mm)",
);
const timeZone = z.string().refine((tz) => {
  if (tz === "AoE") return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, "must be an IANA timezone or AoE");

const base = {
  id,
  /** True only for the fictional records shipped with the app. */
  demo: z.boolean().default(false),
  createdAt: isoInstant,
  updatedAt: isoInstant,
};

export const projectSchema = z.object({
  ...base,
  name: short.min(1),
  description: text.default(""),
});

export const MANUSCRIPT_STATUSES = ["draft", "submitted", "under_review", "revision", "accepted", "rejected"] as const;
export const manuscriptStatusSchema = z.enum(MANUSCRIPT_STATUSES);

export const coauthorSchema = z.object({
  id,
  name: short.min(1),
  affiliation: short.default(""),
  contribution: short.default(""),
  corresponding: z.boolean().default(false),
});

export const manuscriptDeadlineSchema = z.object({
  id,
  label: short.min(1),
  local: wallTime,
  timezone: timeZone,
  done: z.boolean().default(false),
});

export const draftVersionSchema = z.object({
  id,
  label: short.min(1),
  date: isoDate,
  summary: text.default(""),
  link: short.default(""),
  /** Optional text snapshot, used to diff one draft against another. */
  content: text.default(""),
});

export const claimSourceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("experiment"), experimentId: id, metric: short.min(1) }),
  z.object({ kind: z.literal("verification"), verificationId: id }),
  z.object({ kind: z.literal("citation"), citationId: id }),
]);

export const claimSchema = z.object({
  id,
  text: text.min(1),
  /** The number exactly as printed in the manuscript; its decimals set the tolerance. */
  reported: short.default(""),
  location: short.default(""),
  source: claimSourceSchema.default({ kind: "none" }),
});

export const manuscriptSchema = z.object({
  ...base,
  projectId: id.nullable().default(null),
  title: short.min(1),
  venue: short.default(""),
  venueType: z.enum(["journal", "conference", "workshop", "other"]).default("journal"),
  fallbackVenues: short.default(""),
  submissionId: short.default(""),
  status: manuscriptStatusSchema.default("draft"),
  statusHistory: z
    .array(z.object({ id, status: manuscriptStatusSchema, at: isoInstant, note: short.default("") }))
    .default([]),
  coauthors: z.array(coauthorSchema).default([]),
  deadlines: z.array(manuscriptDeadlineSchema).default([]),
  versions: z.array(draftVersionSchema).default([]),
  claims: z.array(claimSchema).default([]),
  notes: text.default(""),
});

export const CHECKLIST_KEYS = [
  "dataVersioned",
  "splitsSaved",
  "seedFixed",
  "configSaved",
  "environmentRecorded",
  "hardwareRecorded",
  "codeTagged",
  "metricsScripted",
  "artefactsStored",
  "repeatedRuns",
] as const;
export const checkStateSchema = z.enum(["yes", "no", "na"]);
const checklistShape = Object.fromEntries(CHECKLIST_KEYS.map((k) => [k, checkStateSchema.default("no")])) as Record<
  (typeof CHECKLIST_KEYS)[number],
  z.ZodDefault<typeof checkStateSchema>
>;
export const checklistSchema = z.object(checklistShape);

export const metricSchema = z.object({
  id,
  name: short.min(1),
  value: z.number().finite(),
  direction: z.enum(["higher", "lower"]).default("higher"),
});

export const experimentSchema = z.object({
  ...base,
  projectId: id.nullable().default(null),
  name: short.min(1),
  date: isoDate,
  status: z.enum(["planned", "running", "completed", "failed"]).default("completed"),
  dataset: short.default(""),
  datasetVersion: short.default(""),
  config: text.default(""),
  seed: short.default(""),
  hyperparameters: z.array(z.object({ id, key: short.min(1), value: short.default("") })).default([]),
  metrics: z.array(metricSchema).default([]),
  artefacts: z.array(z.object({ id, label: short.min(1), url: short.default("") })).default([]),
  checklist: checklistSchema.default(() => checklistSchema.parse({})),
  notes: text.default(""),
});

export const verificationSchema = z.object({
  ...base,
  title: short.min(1),
  manuscriptId: id.nullable().default(null),
  /** The raw input is kept, not the verdict: the verdict is recomputed on every view. */
  input: z.discriminatedUnion("mode", [
    z.object({
      mode: z.literal("matrix"),
      text,
      orientation: z.enum(["actual-rows", "predicted-rows"]),
      positiveIndex: z.number().int().min(0),
      reported: text,
    }),
    z.object({
      mode: z.literal("table"),
      text,
      identity: z.enum(["single", "averaged"]),
      sampleSize: short.default(""),
    }),
    z.object({ mode: z.literal("auc"), text, kind: z.enum(["roc", "scores"]), reported: short }),
  ]),
  notes: text.default(""),
});

export const reviewItemSchema = z.object({
  id,
  reviewer: short.min(1),
  number: short.default(""),
  severity: z.enum(["major", "minor", "editorial"]).default("major"),
  comment: text.min(1),
  response: text.default(""),
  change: text.default(""),
  location: short.default(""),
  status: z.enum(["open", "drafted", "done", "declined"]).default("open"),
});

export const reviewRoundSchema = z.object({
  ...base,
  manuscriptId: id.nullable().default(null),
  title: short.min(1),
  round: z.number().int().min(1).max(20).default(1),
  received: isoDate.nullable().default(null),
  due: z.object({ local: wallTime, timezone: timeZone }).nullable().default(null),
  opening: text.default(""),
  items: z.array(reviewItemSchema).default([]),
});

export const citationSchema = z.object({
  ...base,
  key: short.min(1),
  type: short.min(1).default("article"),
  /** Raw BibTeX field values, untouched, so export returns what was imported. */
  fields: z.record(z.string(), text).default({}),
  tags: z.array(short).default([]),
  status: z.enum(["to_read", "reading", "read"]).default("to_read"),
  notes: text.default(""),
});

export const indexingClaimSchema = z.object({
  id,
  index: short.min(1),
  sourceUrl: short.default(""),
  checkedOn: isoDate.nullable().default(null),
});

export const deadlineSchema = z.object({
  ...base,
  venue: short.min(1),
  kind: z.enum(["abstract", "full_paper", "camera_ready", "notification", "other"]).default("full_paper"),
  local: wallTime,
  timezone: timeZone,
  url: short.default(""),
  fee: short.default(""),
  feeSourceUrl: short.default(""),
  indexing: z.array(indexingClaimSchema).default([]),
  effortDays: z.number().int().min(0).max(1000).default(0),
  bufferDays: z.number().int().min(0).max(365).default(0),
  weekdaysOnly: z.boolean().default(false),
  manuscriptId: id.nullable().default(null),
  notes: text.default(""),
});

export const figureSchema = z.object({
  ...base,
  name: short.min(1),
  manuscriptId: id.nullable().default(null),
  /** Key into the image store, or null when the figure is only described. */
  imageId: id.nullable().default(null),
  fileName: short.default(""),
  chartType: short.default(""),
  what: text.default(""),
  dataset: short.default(""),
  metric: short.default(""),
  takeaway: text.default(""),
  altText: text.default(""),
  label: short.default(""),
  width: short.default("0.8\\linewidth"),
  placement: short.default("t"),
});

export const MODULES = [
  "manuscripts",
  "verifier",
  "experiments",
  "figures",
  "reviews",
  "citations",
  "deadlines",
] as const;
export type ModuleKey = (typeof MODULES)[number];

export const settingsSchema = z.object({
  modules: z
    .object(
      Object.fromEntries(MODULES.map((m) => [m, z.boolean().default(true)])) as Record<
        ModuleKey,
        z.ZodDefault<z.ZodBoolean>
      >,
    )
    .default(() => Object.fromEntries(MODULES.map((m) => [m, true])) as Record<ModuleKey, boolean>),
  showGuide: z.boolean().default(true),
  shortcuts: z.boolean().default(true),
  demoNoticeDismissed: z.boolean().default(false),
});

export const dataSchema = z.object({
  projects: z.array(projectSchema).default([]),
  manuscripts: z.array(manuscriptSchema).default([]),
  experiments: z.array(experimentSchema).default([]),
  verifications: z.array(verificationSchema).default([]),
  reviews: z.array(reviewRoundSchema).default([]),
  citations: z.array(citationSchema).default([]),
  deadlines: z.array(deadlineSchema).default([]),
  figures: z.array(figureSchema).default([]),
});

export const stateSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  data: dataSchema,
  settings: settingsSchema.default(() => settingsSchema.parse({})),
});

export type Project = z.infer<typeof projectSchema>;
export type ManuscriptStatus = z.infer<typeof manuscriptStatusSchema>;
export type Manuscript = z.infer<typeof manuscriptSchema>;
export type Coauthor = z.infer<typeof coauthorSchema>;
export type ManuscriptDeadline = z.infer<typeof manuscriptDeadlineSchema>;
export type DraftVersion = z.infer<typeof draftVersionSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type ClaimSource = z.infer<typeof claimSourceSchema>;
export type ChecklistKey = (typeof CHECKLIST_KEYS)[number];
export type CheckState = z.infer<typeof checkStateSchema>;
export type Checklist = z.infer<typeof checklistSchema>;
export type Experiment = z.infer<typeof experimentSchema>;
export type Metric = z.infer<typeof metricSchema>;
export type Verification = z.infer<typeof verificationSchema>;
export type ReviewItem = z.infer<typeof reviewItemSchema>;
export type ReviewRound = z.infer<typeof reviewRoundSchema>;
export type Citation = z.infer<typeof citationSchema>;
export type IndexingClaim = z.infer<typeof indexingClaimSchema>;
export type Deadline = z.infer<typeof deadlineSchema>;
export type Figure = z.infer<typeof figureSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type Data = z.infer<typeof dataSchema>;
export type AppState = z.infer<typeof stateSchema>;
export type Collection = keyof Data;
export type RecordOf<C extends Collection> = Data[C][number];

export const COLLECTIONS = Object.keys(dataSchema.shape) as Collection[];
