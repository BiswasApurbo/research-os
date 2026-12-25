/**
 * Demo data. Everything here is fictional: no real person, venue, dataset,
 * paper or result. Every record carries demo: true and says "Demo" or
 * "fictional" where a reader could otherwise mistake it for fact.
 *
 * Dates are relative to `now` so the dashboard always has something to show.
 */
import { dataSchema, type Checklist, type Data } from "./schema";
import { AOE, DAY, addDays } from "./time";
import { EXAMPLES } from "./verify/examples";

export function buildSeed(now: number): Data {
  const today = new Date(now).toISOString().slice(0, 10);
  const day = (n: number) => addDays(today, n);
  const at = (n: number) => new Date(now + n * DAY).toISOString();
  const base = (id: string, age: number) => ({ id: `demo-${id}`, demo: true, createdAt: at(-age), updatedAt: at(-Math.min(age, 1)) });
  const checks = (yes: (keyof Checklist)[], na: (keyof Checklist)[] = []) =>
    Object.fromEntries([...yes.map((k) => [k, "yes"]), ...na.map((k) => [k, "na"])]);
  const example = (id: string) => EXAMPLES.find((e) => e.id === id)!.input;

  return dataSchema.parse({
    projects: [
      { ...base("p-leaf", 90), name: "Leaf disease screening (demo)", description: "Fictional project: telling healthy leaves from diseased ones in photographs." },
      { ...base("p-pump", 70), name: "Pump fault detection (demo)", description: "Fictional project: finding failing pumps from vibration signals." },
    ],
    manuscripts: [
      {
        ...base("m-leaf", 80),
        projectId: "demo-p-leaf",
        title: "Demo: Lightweight leaf disease screening on low-cost phones",
        venue: "Journal of Imaginary Agriculture (fictional)",
        venueType: "journal",
        fallbackVenues: "Example Letters (fictional)",
        submissionId: "DEMO-2041",
        status: "revision",
        statusHistory: [
          { id: "h1", status: "draft", at: at(-80) },
          { id: "h2", status: "submitted", at: at(-52) },
          { id: "h3", status: "under_review", at: at(-45) },
          { id: "h4", status: "revision", at: at(-6), note: "Major revision requested" },
        ],
        coauthors: [
          { id: "a1", name: "Ada Example", affiliation: "Example University", contribution: "Method, writing", corresponding: true },
          { id: "a2", name: "Sam Placeholder", affiliation: "Example Institute", contribution: "Data collection" },
        ],
        versions: [
          { id: "v1", label: "v1 submitted", date: day(-52), summary: "Version sent to the journal.", content: "We screen leaves for disease with a small network.\nAccuracy on the test set is 0.92.\nThe model runs on a phone." },
          { id: "v2", label: "v2 revision", date: day(-3), summary: "Adds the seed study reviewer 1 asked for.", content: "We screen leaves for disease with a small network.\nAccuracy on the test set is 0.92 and F1 is 0.918.\nResults are repeated over five seeds.\nThe model runs on a phone." },
        ],
        claims: [
          { id: "c1", text: "The compact model reaches an accuracy of 0.920 on the held-out test set.", reported: "0.920", location: "Section 4.1", source: { kind: "experiment", experimentId: "demo-e-leaf-2", metric: "Accuracy" } },
          { id: "c2", text: "Its F1 score is 0.93.", reported: "0.93", location: "Abstract", source: { kind: "experiment", experimentId: "demo-e-leaf-2", metric: "F1" } },
          { id: "c3", text: "Inference takes under 50 ms on a mid-range phone.", reported: "50", location: "Section 5", source: { kind: "none" } },
        ],
        notes: "Demo record. Claim 2 is wrong on purpose, and claim 3 has no source, to show how tracing reports them.",
      },
      {
        ...base("m-pump", 40),
        projectId: "demo-p-pump",
        title: "Demo: Early pump fault detection from short vibration windows",
        venue: "Workshop on Pretend Machinery (fictional)",
        venueType: "workshop",
        status: "draft",
        statusHistory: [{ id: "h1", status: "draft", at: at(-40) }],
        coauthors: [{ id: "a1", name: "Ada Example", affiliation: "Example University", corresponding: true }],
        deadlines: [{ id: "d1", label: "Internal full draft", local: `${day(9)}T18:00`, timezone: "UTC" }],
        versions: [{ id: "v1", label: "Outline", date: day(-38), summary: "Section headings and one figure." }],
      },
      {
        ...base("m-survey", 200),
        title: "Demo: A short survey of placeholder methods",
        venue: "Example Letters (fictional)",
        status: "accepted",
        submissionId: "DEMO-0007",
        statusHistory: [
          { id: "h1", status: "draft", at: at(-200) },
          { id: "h2", status: "submitted", at: at(-150) },
          { id: "h3", status: "under_review", at: at(-140) },
          { id: "h4", status: "accepted", at: at(-20) },
        ],
      },
    ],
    experiments: [
      {
        ...base("e-leaf-1", 60),
        projectId: "demo-p-leaf",
        name: "Leaf baseline",
        date: day(-58),
        dataset: "Fictional Leaf Photos",
        datasetVersion: "v1.0",
        seed: "7",
        config: "model: small-cnn\nepochs: 30",
        hyperparameters: [
          { id: "h1", key: "learning rate", value: "0.001" },
          { id: "h2", key: "batch size", value: "32" },
          { id: "h3", key: "augmentation", value: "none" },
        ],
        // 400 test images: TN 180, FP 20, FN 32, TP 168
        metrics: [
          { id: "m1", name: "Accuracy", value: 348 / 400 },
          { id: "m2", name: "Precision", value: 168 / 188 },
          { id: "m3", name: "Recall", value: 168 / 200 },
          { id: "m4", name: "F1", value: 336 / 388 },
          { id: "m5", name: "Loss", value: 0.341, direction: "lower" },
        ],
        checklist: checks(["dataVersioned", "seedFixed", "configSaved", "metricsScripted"], ["hardwareRecorded"]),
        notes: "Demo run with made-up counts.",
      },
      {
        ...base("e-leaf-2", 12),
        projectId: "demo-p-leaf",
        name: "Leaf compact model",
        date: day(-10),
        dataset: "Fictional Leaf Photos",
        datasetVersion: "v1.1",
        seed: "7",
        config: "model: compact-cnn\nepochs: 40",
        hyperparameters: [
          { id: "h1", key: "learning rate", value: "0.0005" },
          { id: "h2", key: "batch size", value: "32" },
          { id: "h3", key: "augmentation", value: "flip, crop" },
        ],
        // Same counts as the "Binary, consistent" verifier example.
        metrics: [
          { id: "m1", name: "Accuracy", value: 368 / 400 },
          { id: "m2", name: "Precision", value: 180 / 192 },
          { id: "m3", name: "Recall", value: 180 / 200 },
          { id: "m4", name: "F1", value: 360 / 392 },
          { id: "m5", name: "Loss", value: 0.214, direction: "lower" },
        ],
        artefacts: [{ id: "a1", label: "Predictions file (demo, no link)", url: "" }],
        checklist: checks(["dataVersioned", "splitsSaved", "seedFixed", "configSaved", "environmentRecorded", "codeTagged", "metricsScripted", "artefactsStored"]),
        notes: "Demo run with made-up counts.",
      },
      {
        ...base("e-pump-1", 1),
        projectId: "demo-p-pump",
        name: "Pump window length 2 s",
        date: day(0),
        dataset: "Fictional Pump Vibrations",
        hyperparameters: [{ id: "h1", key: "window", value: "2 s" }],
        metrics: [
          { id: "m1", name: "Accuracy", value: 0.81 },
          { id: "m2", name: "Recall", value: 0.74 },
        ],
        checklist: checks(["seedFixed", "metricsScripted"]),
        notes: "“Seed fixed” is ticked without a seed on purpose, to show the warning.",
      },
      { ...base("e-pump-2", 1), projectId: "demo-p-pump", name: "Pump window length 5 s", date: day(4), status: "planned", dataset: "Fictional Pump Vibrations" },
    ],
    verifications: [
      { ...base("v-ok", 9), title: "Demo: compact model, table 2", manuscriptId: "demo-m-leaf", input: example("binary"), notes: "Worked example." },
      { ...base("v-bad", 8), title: "Demo: inconsistent on purpose", manuscriptId: "demo-m-leaf", input: example("inconsistent"), notes: "Worked example with altered numbers." },
    ],
    reviews: [
      {
        ...base("r-leaf", 6),
        manuscriptId: "demo-m-leaf",
        title: "Demo: round 1, fictional reviewers",
        received: day(-6),
        due: { local: `${day(24)}T23:59`, timezone: "UTC" },
        opening: "We thank the reviewers for their comments. (Fictional demo letter.)",
        items: [
          { id: "i1", reviewer: "Fictional Reviewer 1", number: "1.1", severity: "major", comment: "[Fictional demo comment] Results come from one random seed. Please report variation.", response: "We agree and now repeat each run with five seeds.", change: "Added a seed study and a table of means.", location: "Section 4.2, Table 3", status: "done" },
          { id: "i2", reviewer: "Fictional Reviewer 1", number: "1.2", severity: "minor", comment: "[Fictional demo comment] The abstract and Table 2 give different F1 scores.", response: "Thank you for catching this. We are correcting the abstract.", location: "Abstract", status: "drafted" },
          { id: "i3", reviewer: "Fictional Reviewer 2", number: "2.1", severity: "major", comment: "[Fictional demo comment] How was phone latency measured?", status: "open" },
        ],
      },
    ],
    citations: [
      { ...base("c-1", 60), key: "example2020placeholder", type: "article", fields: { title: "{Demo entry}: A placeholder study of nothing in particular", author: "Example, Ada and Placeholder, Sam", journal: "Journal of Imaginary Agriculture (fictional)", year: "2020", note: "Fictional demo entry, not a real publication" }, tags: ["demo", "leaves"], status: "read", notes: "Fictional entry." },
      { ...base("c-2", 50), key: "placeholder2020study", type: "article", fields: { title: "Demo Entry: A Placeholder Study of Nothing in Particular", author: "A. Example and S. Placeholder", year: "2020", note: "Fictional demo entry, duplicated on purpose" }, tags: ["demo"], status: "to_read", notes: "Duplicate on purpose, to show duplicate detection." },
      { ...base("c-3", 30), key: "sample2022pretend", type: "inproceedings", fields: { title: "Demo entry: Pretend signals from pretend pumps", author: "Sample, Robin", booktitle: "Proceedings of the Workshop on Pretend Machinery (fictional)", year: "2022", note: "Fictional demo entry, not a real publication" }, tags: ["demo", "pumps"], status: "reading" },
    ],
    deadlines: [
      { ...base("d-1", 20), venue: "Workshop on Pretend Machinery (fictional)", kind: "full_paper", local: `${day(27)}T23:59`, timezone: AOE, effortDays: 12, bufferDays: 3, weekdaysOnly: true, manuscriptId: "demo-m-pump", notes: "Fictional venue. Fee and indexing stay “Not verified” because no source is recorded." , indexing: [{ id: "x1", index: "Example Index" }] },
      { ...base("d-2", 20), venue: "Symposium on Made-Up Vision (fictional)", kind: "abstract", local: `${day(75)}T17:00`, timezone: "Europe/London", effortDays: 5, bufferDays: 2 },
    ],
    figures: [
      { ...base("f-1", 5), name: "Demo: confusion matrix of the compact model", manuscriptId: "demo-m-leaf", chartType: "Confusion matrix", what: "Confusion matrix of the compact model on held-out leaves", dataset: "Fictional Leaf Photos v1.1, 400 test images", metric: "Counts per actual and predicted class", takeaway: "The model misses 20 of 200 diseased leaves and wrongly flags 12 of 200 healthy ones", label: "fig:confusion", fileName: "confusion.pdf" },
    ],
  });
}

