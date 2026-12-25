"use client";
import { FormDialog, NONE_OPTION, orNull, str, toOptions, type FormValues } from "@/components/form";
import { useData, useNow } from "@/components/hooks";
import { parseArtefactLines, parseMetricLines, parseParamLines, printArtefactLines, printMetricLines, printParamLines } from "@/lib/experiments";
import { newId } from "@/lib/id";
import type { Experiment } from "@/lib/schema";
import { create, update } from "@/lib/store";
import { localDate } from "@/lib/time";

export const RUN_STATUS: Record<Experiment["status"], string> = { planned: "Planned", running: "Running", completed: "Completed", failed: "Failed" };

/** `source` prefills the form; it is only changed when `mode` is "edit". */
export function ExperimentForm({ source, mode, onClose, onCreated }: { source?: Experiment; mode: "create" | "edit"; onClose: () => void; onCreated?: (e: Experiment) => void }) {
  const data = useData();
  const today = localDate(useNow());
  const copy = mode === "create" && source;
  const datasets = [...new Set(data.experiments.map((e) => e.dataset).filter(Boolean))];

  const read = (v: FormValues) => {
    const metrics = parseMetricLines(str(v.metrics));
    const params = parseParamLines(str(v.hyperparameters));
    const artefacts = parseArtefactLines(str(v.artefacts));
    if (!metrics.ok || !params.ok || !artefacts.ok) throw new Error("Check the highlighted fields.");
    return {
      name: str(v.name),
      projectId: orNull(v.projectId),
      status: str(v.status) as Experiment["status"],
      date: str(v.date),
      dataset: str(v.dataset),
      datasetVersion: str(v.datasetVersion),
      seed: str(v.seed),
      config: str(v.config),
      notes: str(v.notes),
      metrics: metrics.items.map((m) => ({ id: newId(), ...m })),
      hyperparameters: params.items.map((p) => ({ id: newId(), ...p })),
      artefacts: artefacts.items.map((a) => ({ id: newId(), ...a })),
    };
  };

  return (
    <FormDialog
      title={mode === "edit" ? "Edit experiment" : copy ? "Log a variant" : "Log experiment"}
      submitLabel={mode === "edit" ? "Save" : "Log experiment"}
      onClose={onClose}
      fields={[
        { name: "name", label: "Name", required: true, placeholder: "Baseline, lr 1e-3" },
        { name: "projectId", label: "Project", type: "select", half: true, options: [NONE_OPTION, ...data.projects.map((p) => ({ value: p.id, label: p.name }))] },
        { name: "status", label: "Status", type: "select", half: true, options: toOptions(RUN_STATUS) },
        { name: "date", label: "Date", type: "date", required: true, half: true },
        { name: "seed", label: "Seed", half: true, placeholder: "42, or 1 to 5" },
        { name: "dataset", label: "Dataset", half: true, suggestions: datasets },
        { name: "datasetVersion", label: "Dataset version or hash", half: true },
        { name: "metrics", label: "Metrics", type: "textarea", rows: 5, half: true, mono: true, placeholder: "Accuracy = 0.92\nLoss = 0.21", help: "One per line, in full precision. Losses, errors and times count as lower is better; add (lower) or (higher) to override." },
        { name: "hyperparameters", label: "Hyperparameters", type: "textarea", rows: 5, half: true, mono: true, placeholder: "learning rate = 0.001\nbatch size = 32", help: "One per line." },
        { name: "config", label: "Config", type: "textarea", rows: 4, mono: true, help: "Paste the config file or the command you ran." },
        { name: "artefacts", label: "Artefacts and links", type: "textarea", rows: 3, mono: true, placeholder: "Weights | https://…", help: "One per line: a name, then “|” and a link if there is one." },
        { name: "notes", label: "Notes", type: "textarea", rows: 3 },
      ]}
      initial={{
        name: copy ? `${source.name} (variant)` : (source?.name ?? ""),
        projectId: source?.projectId ?? "",
        status: copy ? "planned" : (source?.status ?? "completed"),
        date: copy ? today : (source?.date ?? today),
        seed: source?.seed ?? "",
        dataset: source?.dataset ?? "",
        datasetVersion: source?.datasetVersion ?? "",
        // A variant copies the setup, never the results.
        metrics: copy ? "" : printMetricLines(source?.metrics ?? []),
        hyperparameters: printParamLines(source?.hyperparameters ?? []),
        config: source?.config ?? "",
        artefacts: copy ? "" : printArtefactLines(source?.artefacts ?? []),
        notes: copy ? "" : (source?.notes ?? ""),
      }}
      validate={(v) => {
        const errors: Record<string, string> = {};
        for (const [field, parse] of [["metrics", parseMetricLines], ["hyperparameters", parseParamLines], ["artefacts", parseArtefactLines]] as const) {
          const r = parse(str(v[field]));
          if (!r.ok) errors[field] = r.error;
        }
        return errors;
      }}
      onSave={(v) => {
        const values = read(v);
        if (mode === "edit" && source) return update("experiments", source.id, values);
        const made = create("experiments", values);
        return () => onCreated?.(made);
      }}
    />
  );
}
