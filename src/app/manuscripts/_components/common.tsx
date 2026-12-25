import { Badge, type Tone } from "@/components/ui";
import { NONE_OPTION, orNull, str, type FieldSpec, type FormValues } from "@/components/form";
import { STATUS_LABEL } from "@/lib/manuscripts";
import type { Data, Manuscript, ManuscriptStatus } from "@/lib/schema";

const TONE: Record<ManuscriptStatus, Tone> = {
  draft: "neutral",
  submitted: "accent",
  under_review: "accent",
  revision: "warn",
  accepted: "ok",
  rejected: "bad",
};

export function StatusBadge({ status }: { status: ManuscriptStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}

export const VENUE_TYPES = { journal: "Journal", conference: "Conference", workshop: "Workshop", other: "Other" };

export function manuscriptFields(data: Data): FieldSpec[] {
  return [
    { name: "title", label: "Title", required: true },
    { name: "venue", label: "Target journal or conference", half: true },
    { name: "venueType", label: "Venue type", type: "select", half: true, options: Object.entries(VENUE_TYPES).map(([value, label]) => ({ value, label })) },
    { name: "submissionId", label: "Submission ID", half: true },
    { name: "projectId", label: "Project", type: "select", half: true, options: [NONE_OPTION, ...data.projects.map((p) => ({ value: p.id, label: p.name }))] },
    { name: "fallbackVenues", label: "Fallback venues", help: "Where it goes next if this venue declines." },
    { name: "notes", label: "Notes", type: "textarea" },
  ];
}

export const manuscriptValues = (m?: Manuscript): FormValues => ({
  title: m?.title ?? "",
  venue: m?.venue ?? "",
  venueType: m?.venueType ?? "journal",
  submissionId: m?.submissionId ?? "",
  projectId: m?.projectId ?? "",
  fallbackVenues: m?.fallbackVenues ?? "",
  notes: m?.notes ?? "",
});

export const manuscriptPatch = (v: FormValues) => ({
  title: str(v.title),
  venue: str(v.venue),
  venueType: str(v.venueType) as Manuscript["venueType"],
  submissionId: str(v.submissionId),
  projectId: orNull(v.projectId),
  fallbackVenues: str(v.fallbackVenues),
  notes: str(v.notes),
});
