# Research OS

A local-first operating system for a researcher's papers, experiments, reviews and deadlines. Every number is recomputed from its source, and every claim in a manuscript can point at the evidence behind it.

![Dashboard](docs/dashboard.png)

**Live:** https://research-os-peach.vercel.app

No account, no server database, no API keys. Your data stays in your browser.

![Results verifier flagging three values that do not reconcile](docs/verifier.png)

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first visit loads a fictional demo workspace; remove it under Settings. Node 20.9 or newer is needed.

## What it does

| Module | Route | What you get |
|---|---|---|
| Dashboard | `/` | Upcoming deadlines, problems that need attention, manuscripts by status, this week's experiments, reproducibility by project |
| Manuscripts | `/manuscripts`, `/manuscripts/[id]` | Status pipeline with history, venue and fallbacks, submission ID, coauthors, deadlines, notes, draft versions with line comparison, claims linked to evidence |
| Results verifier | `/verifier` | Recomputes metrics from a confusion matrix (two or more classes), a metrics table, scores or ROC points; flags what does not reconcile; Markdown and PDF reports; six worked examples |
| Experiments | `/experiments`, `/experiments/[id]`, `/experiments/compare` | Dataset, config, seed, hyperparameters, metrics, artefacts, ten-item reproducibility checklist, comparison of up to four runs with deltas and charts |
| Figures | `/figures` | Image upload or description, structured caption, alt text, LaTeX figure snippet |
| Reviewer responses | `/reviews`, `/reviews/[id]` | Comment, response, change, location and status; response letter in Markdown or LaTeX |
| Citations | `/citations` | BibTeX import and export, search, tags, duplicate detection and merging, cite keys, reading status, notes |
| Deadline radar | `/deadlines` | Countdown in the venue's timezone and yours, last safe start, fee and indexing with sources, `.ics` export |
| Projects | `/projects` | Groups papers and runs; pooled reproducibility score |
| Guided path | `/guide` | Eight steps from a finished run to an accepted paper |
| Settings | `/settings` | Module switches, JSON export and import, backups, demo data |

Search everything with ⌘K or Ctrl K. Press `?` for the other shortcuts.

## How correctness is handled

**Tolerance comes from the printed number.** "0.92" means anything from 0.915 to 0.925, so a value reconciles when the recomputed one rounds to it. An exact tie passes in either direction. Digits that were cut off instead of rounded are reported separately from errors.

**Other conventions are tried before an error is called.** If "Macro F1" does not match but the weighted F1 does, or the other class was taken as positive, the report says so.

**AUC is never made up.** A confusion matrix holds one threshold, so AUC cannot be recomputed from it. The verifier gives the range any ROC curve through that point can have, and calls a reported AUC outside it impossible. Exact AUC needs scores (rank statistic, ties count half); ROC points use the trapezoid rule.

**Tables without counts are tested with intervals.** F1 against precision and recall, averages against class rows, accuracy against support-weighted recall, and whether a whole number of examples can produce a percentage at all. Passing means the numbers can be true together, not that they are.

**Undefined stays undefined.** Division by zero is shown as undefined, never as 0 or NaN. In macro and weighted averages it counts as 0, the scikit-learn default, with a warning.

**Verdicts are not stored.** A saved verification keeps its input and is recomputed each time it is shown.

**Venue facts need a source.** A fee needs a source link, and an indexing claim needs a link and the date it was checked. Otherwise they read "Not verified".

**Reproducibility score** = ticked items ÷ applicable items, pooled over all runs in a project that are not merely planned. Ticks the record contradicts, such as "seed fixed" with no seed, are pointed out next to the score.

**Last safe start** = deadline day − buffer days − working days. The deadline day itself is not counted as a working day. When a clock change makes a local time ambiguous, the earlier moment is used.

## Decision on the earlier work

The public repository `ResearchOS` was inspected before anything was built. **Decision: rebuild from scratch in this repository and leave that one untouched.**

- It is a FastAPI, Celery, Neo4j, Redis, MinIO and pgvector platform for automated literature review. It needs several services and LLM keys, so it could not run without keys on Vercel, and its scope barely overlaps with this one.
- Its frontend source is missing. `web` was committed as a pointer to a nested repository that is not in the project, so there was no interface to extend.
- Its own `KNOWN_LIMITATIONS.md` lists the project, plugin, graph and notification screens as empty for lack of backend endpoints.

Its specifications, templates and review working files are preserved unchanged on the [`archive/legacy-researchos`](https://github.com/BiswasApurbo/research-os/tree/archive/legacy-researchos) branch. Its claim ledger, where each claim points at evidence, is the origin of the claim tracing here.

## Architecture

```
src/lib/          pure logic, no browser access, unit tested
  schema.ts       Zod schemas; every TypeScript type is inferred from them
  verify/         metric recomputation, tables, AUC, reports, worked examples
  time.ts         timezones, countdowns, last safe start
  bibtex.ts citations.ts figures.ts reviews.ts experiments.ts ics.ts ...
  store.ts        the only module that touches browser storage (with idb.ts)
  seed.ts         fictional demo data
src/components/   design tokens, controls, forms, app shell, command palette
src/app/          one folder per route
scripts/          seed check and end-to-end playtest
```

### Why browser storage and not Prisma with SQLite

The brief allowed either. Browser storage was chosen because:

- SQLite on Vercel sits on a temporary file system, so saved data would vanish.
- A shared database without accounts would let any visitor read unpublished results and confidential reviews.
- It runs with no keys, works for anyone who opens the link, and needs no upkeep.

The cost: data does not sync between devices, and clearing site data deletes it. JSON export and import cover moving and safekeeping. The Zod schemas are flat records with string ids and references, so they map directly to Postgres tables if a server version is ever wanted.

Records live in `localStorage`, written on every change. Images and backups live in IndexedDB because they are large.

### Protection against data loss

- An import is validated in full before anything changes. A backup is then saved, and if that fails the import stops.
- When merging, the most recently edited copy of a record wins.
- Saved data that cannot be read is set aside and offered for download, not overwritten.
- If the browser refuses a write, a banner says so and offers a download.
- Two open tabs do not overwrite each other. Deletes can be undone, including the links to the deleted record.

## Test

```bash
npm run check
```

This runs type checking, linting, unit tests, the seed check and a production build. For the end-to-end playtest on desktop, phone and keyboard:

```bash
npx playwright-core install chromium-headless-shell
```

```bash
npm run playtest
```

CI runs both on every push.

## Deploy to Vercel

1. Go to https://vercel.com/new and import `research-os` from GitHub.
2. Keep the detected settings: framework Next.js, build command `next build`, root directory `./`.
3. Add no environment variables. None are needed.
4. Press Deploy. Later pushes to `main` deploy on their own.

## Added beyond the brief

- Claims linked to experiments, verifications or citations, with their numbers re-checked
- "Needs attention" list on the dashboard
- Checks for tables that have no counts, and impossible-AUC detection
- Detection of truncated values and of swapped averaging conventions
- Line comparison between drafts
- Pasting a whole review and splitting it into comments, word for word
- "Log a variant", which copies a run's setup but not its results
- Merging duplicate citations, with undo
- Automatic backups, recovery of unreadable data, undo for deletes
- Projects, so the reproducibility score has something to group by
- End-to-end playtest and CI

## Limits

- One browser, one person: no accounts, sync or sharing.
- Alt text and captions are assembled from what you type. No model looks at the image.
- PDF reports use built-in fonts, so characters outside Latin script print as "?". The Markdown report keeps them.
- BibTeX `crossref` inheritance is not resolved, and a false duplicate cannot be dismissed for good.
- Browser storage holds roughly 5 MB of text. Images do not count toward that.

## Demo data

Every demo record is fictional and labelled. `npm run seed` validates it and writes `public/demo-workspace.json`, which also serves as a sample of the export format.

## Licence

MIT
