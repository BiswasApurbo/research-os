"use client";
import { FormDialog, NONE_OPTION, orNull, str, toOptions, type FieldSpec, type FormValues } from "@/components/form";
import { useData, useNow } from "@/components/hooks";
import { DEADLINE_KIND_LABEL } from "@/lib/agenda";
import { newId } from "@/lib/id";
import type { Deadline, IndexingClaim } from "@/lib/schema";
import { create, update } from "@/lib/store";
import { safeUrl } from "@/lib/text";
import { localDate, localTimeZone } from "@/lib/time";

const BAD_LINK = "Enter a full link starting with https://";
const badLinks = (values: FormValues, names: string[]) =>
  Object.fromEntries(names.filter((n) => str(values[n]) && !safeUrl(str(values[n]))).map((n) => [n, BAD_LINK]));

export function DeadlineForm({ deadline, onClose, onSaved }: { deadline: Deadline | null; onClose: () => void; onSaved?: (d: Deadline) => void }) {
  const { manuscripts } = useData();
  const fields: FieldSpec[] = [
    { name: "venue", label: "Venue", required: true, help: "The conference, workshop or journal." },
    { name: "kind", label: "What is due", type: "select", options: toOptions(DEADLINE_KIND_LABEL), half: true },
    {
      name: "manuscriptId",
      label: "Manuscript",
      type: "select",
      options: [NONE_OPTION, ...manuscripts.map((m) => ({ value: m.id, label: m.title }))],
      half: true,
    },
    { name: "local", label: "Date and time", type: "datetime-local", required: true, half: true, help: "As written in the call." },
    { name: "timezone", label: "Timezone", type: "timezone", required: true, half: true, help: "Use the one named in the call. Many calls say AoE." },
    { name: "effortDays", label: "Days of work needed", type: "number", min: 0, max: 1000, half: true, help: "Used to work out the last safe start." },
    { name: "bufferDays", label: "Buffer days", type: "number", min: 0, max: 365, half: true, help: "Calendar days kept free before the deadline." },
    { name: "weekdaysOnly", label: "Count only weekdays as working days", type: "checkbox" },
    { name: "url", label: "Venue link", type: "url", placeholder: "https://" },
    { name: "fee", label: "Fee", half: true, help: "Include the currency." },
    { name: "feeSourceUrl", label: "Link to the fee", type: "url", placeholder: "https://", half: true, help: "Without a link the fee is shown as not verified." },
    { name: "notes", label: "Notes", type: "textarea" },
  ];
  const d = deadline;
  return (
    <FormDialog
      title={d ? "Edit deadline" : "Add deadline"}
      fields={fields}
      initial={{
        venue: d?.venue ?? "",
        kind: d?.kind ?? "full_paper",
        manuscriptId: d?.manuscriptId ?? "",
        local: d?.local ?? "",
        timezone: d?.timezone ?? localTimeZone(),
        effortDays: String(d?.effortDays ?? 0),
        bufferDays: String(d?.bufferDays ?? 0),
        weekdaysOnly: d?.weekdaysOnly ?? false,
        url: d?.url ?? "",
        fee: d?.fee ?? "",
        feeSourceUrl: d?.feeSourceUrl ?? "",
        notes: d?.notes ?? "",
      }}
      validate={(v) => badLinks(v, ["url", "feeSourceUrl"])}
      onClose={onClose}
      onSave={(v) => {
        const values = {
          venue: str(v.venue),
          kind: str(v.kind) as Deadline["kind"],
          manuscriptId: orNull(v.manuscriptId),
          local: str(v.local),
          timezone: str(v.timezone),
          effortDays: Number(str(v.effortDays)),
          bufferDays: Number(str(v.bufferDays)),
          weekdaysOnly: v.weekdaysOnly === true,
          url: str(v.url),
          fee: str(v.fee),
          feeSourceUrl: str(v.feeSourceUrl),
          notes: str(v.notes),
        };
        if (d) update("deadlines", d.id, values);
        else onSaved?.(create("deadlines", values));
      }}
    />
  );
}

export function IndexingForm({ deadline, claim, onClose }: { deadline: Deadline; claim: IndexingClaim | null; onClose: () => void }) {
  const now = useNow();
  return (
    <FormDialog
      title={claim ? "Edit indexing claim" : "Add indexing claim"}
      fields={[
        { name: "index", label: "Index", required: true, help: "The database said to cover this venue." },
        { name: "sourceUrl", label: "Source link", type: "url", placeholder: "https://", help: "A page that shows the venue is covered. The index's own site is the strongest source." },
        { name: "checkedOn", label: "Date you checked it", type: "date", help: "A claim counts as verified only with both a source link and the date it was checked." },
      ]}
      initial={{ index: claim?.index ?? "", sourceUrl: claim?.sourceUrl ?? "", checkedOn: claim?.checkedOn ?? "" }}
      validate={(v) => ({
        ...badLinks(v, ["sourceUrl"]),
        ...(str(v.checkedOn) > localDate(now) ? { checkedOn: "This date is in the future." } : {}),
      })}
      onClose={onClose}
      onSave={(v) => {
        const next: IndexingClaim = {
          id: claim?.id ?? newId(),
          index: str(v.index),
          sourceUrl: str(v.sourceUrl),
          checkedOn: orNull(v.checkedOn),
        };
        update("deadlines", deadline.id, (d) => {
          if (!claim) return { indexing: [...d.indexing, next] };
          if (!d.indexing.some((c) => c.id === claim.id)) throw new Error("This claim no longer exists. It may have been removed in another tab.");
          return { indexing: d.indexing.map((c) => (c.id === claim.id ? next : c)) };
        });
      }}
    />
  );
}
