/**
 * Builds the demo workspace, proves it is valid, and writes it as an importable
 * file. The app builds the same data itself on first run; this is the check that
 * it is sound, and a sample of the export format.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { traceClaim } from "../src/lib/claims";
import { countRecords } from "../src/lib/integrity";
import { buildExport, parseImport } from "../src/lib/io";
import { SCHEMA_VERSION, settingsSchema } from "../src/lib/schema";
import { buildSeed } from "../src/lib/seed";

// Fixed date, so the committed file only changes when the seed does.
const now = Date.parse("2027-01-04T09:00:00Z");
const data = buildSeed(now);
const json = buildExport({ schemaVersion: SCHEMA_VERSION, data, settings: settingsSchema.parse({}) }, {}, now);
const back = parseImport(json);
if (!back.ok) throw new Error(`Seed does not import: ${back.errors.join("; ")}`);
if (back.file.repaired) throw new Error(`Seed has ${back.file.repaired} broken references`);
const notDemo = Object.values(data).flat().filter((r) => !r.demo);
if (notDemo.length) throw new Error("Every seed record must be labelled demo");
const verdicts = data.manuscripts.flatMap((m) => m.claims.map((c) => traceClaim(c, data).label));

mkdirSync("public", { recursive: true });
writeFileSync("public/demo-workspace.json", json + "\n");
console.log(`Seed valid: ${countRecords(data)} fictional records. Claims: ${verdicts.join(", ")}. Wrote public/demo-workspace.json`);
