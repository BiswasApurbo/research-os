"use client";
import { FormDialog, NONE_OPTION, orNull, str } from "@/components/form";
import { useData } from "@/components/hooks";
import type { ReviewRound } from "@/lib/schema";
import { create, update } from "@/lib/store";
import { localTimeZone } from "@/lib/time";

export function RoundForm({ round, onClose, onCreated }: { round?: ReviewRound; onClose: () => void; onCreated?: (r: ReviewRound) => void }) {
  const data = useData();
  return (
    <FormDialog
      title={round ? "Edit review round" : "Add review round"}
      submitLabel={round ? "Save" : "Add review round"}
      onClose={onClose}
      fields={[
        { name: "title", label: "Name", required: true, placeholder: "Major revision" },
        { name: "manuscriptId", label: "Manuscript", type: "select", options: [NONE_OPTION, ...data.manuscripts.map((m) => ({ value: m.id, label: m.title }))] },
        { name: "round", label: "Round", type: "number", min: 1, max: 20, required: true, half: true },
        { name: "received", label: "Received on", type: "date", half: true },
        { name: "due", label: "Response due", type: "datetime-local", half: true },
        { name: "timezone", label: "Timezone of that time", type: "timezone", half: true },
        { name: "opening", label: "Opening of the letter", type: "textarea", rows: 3, help: "Printed above the responses." },
      ]}
      initial={{
        title: round?.title ?? "",
        manuscriptId: round?.manuscriptId ?? "",
        round: String(round?.round ?? 1),
        received: round?.received ?? "",
        due: round?.due?.local ?? "",
        timezone: round?.due?.timezone ?? localTimeZone(),
        opening: round?.opening ?? "",
      }}
      onSave={(v) => {
        const values = {
          title: str(v.title),
          manuscriptId: orNull(v.manuscriptId),
          round: Number(v.round),
          received: orNull(v.received),
          due: str(v.due) ? { local: str(v.due).slice(0, 16), timezone: str(v.timezone) } : null,
          opening: str(v.opening),
        };
        if (round) return update("reviews", round.id, values);
        const made = create("reviews", values);
        return () => onCreated?.(made);
      }}
    />
  );
}
