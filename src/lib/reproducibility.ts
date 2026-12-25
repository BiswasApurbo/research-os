import { CHECKLIST_KEYS, type Checklist, type ChecklistKey, type Experiment } from "./schema";

export const CHECKLIST: Record<ChecklistKey, { label: string; help: string }> = {
  dataVersioned: { label: "Data versioned", help: "The exact dataset release, hash or snapshot is written down." },
  splitsSaved: { label: "Splits saved", help: "Train/validation/test membership is stored, not regenerated." },
  seedFixed: { label: "Seed fixed", help: "Every source of randomness is seeded and the seed is recorded." },
  configSaved: { label: "Config saved", help: "The full configuration that produced this run is stored." },
  environmentRecorded: { label: "Environment recorded", help: "Lockfile, container or exported package list." },
  hardwareRecorded: { label: "Hardware recorded", help: "GPU/CPU model, driver and precision." },
  codeTagged: { label: "Code tagged", help: "A commit hash or tag points at the code that ran." },
  metricsScripted: { label: "Metrics scripted", help: "Metrics come from a script, not from hand calculation." },
  artefactsStored: { label: "Artefacts stored", help: "Weights, predictions and logs can be retrieved." },
  repeatedRuns: { label: "Repeated runs", help: "Result was repeated across several seeds or folds." },
};

export type Score = {
  done: number;
  applicable: number;
  /** Fraction 0..1, or null when nothing is applicable (never NaN). */
  value: number | null;
};

const EMPTY: Score = { done: 0, applicable: 0, value: null };

function toScore(done: number, applicable: number): Score {
  return { done, applicable, value: applicable === 0 ? null : done / applicable };
}

/** Items marked "not applicable" leave the denominator. */
export function scoreChecklist(checklist: Checklist): Score {
  const states = CHECKLIST_KEYS.map((k) => checklist[k]);
  return toScore(states.filter((s) => s === "yes").length, states.filter((s) => s !== "na").length);
}

/** Planned runs have not happened, so they cannot be reproducible or not. */
export function countsTowardScore(e: Experiment): boolean {
  return e.status !== "planned";
}

/** Pooled over items rather than averaged over runs: total ticked / total applicable. */
export function scoreExperiments(experiments: Experiment[]): Score {
  return experiments.filter(countsTowardScore).reduce((acc, e) => {
    const s = scoreChecklist(e.checklist);
    return toScore(acc.done + s.done, acc.applicable + s.applicable);
  }, EMPTY);
}

/** Ticks that the record itself contradicts. Reported beside the score, never folded into it. */
export function unsupportedTicks(e: Experiment): string[] {
  const out: string[] = [];
  const c = e.checklist;
  if (c.seedFixed === "yes" && !e.seed.trim()) out.push("“Seed fixed” is ticked but no seed is recorded.");
  if (c.dataVersioned === "yes" && !e.datasetVersion.trim())
    out.push("“Data versioned” is ticked but no dataset version is recorded.");
  if (c.configSaved === "yes" && !e.config.trim() && e.hyperparameters.length === 0)
    out.push("“Config saved” is ticked but there is no config or hyperparameter here.");
  if (c.artefactsStored === "yes" && e.artefacts.length === 0)
    out.push("“Artefacts stored” is ticked but no artefact is linked.");
  return out;
}

export function formatScore(s: Score): string {
  return s.value === null ? "Not scored" : `${Math.round(s.value * 100)}%`;
}
