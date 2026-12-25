import { describe, expect, it } from "vitest";
import { ALL_NAV } from "@/lib/modules";
import { searchAll } from "@/lib/search";
import { settingsSchema } from "@/lib/schema";
import { buildSeed } from "@/lib/seed";

const data = buildSeed(Date.parse("2027-01-06T10:00:00Z"));
const { modules } = settingsSchema.parse({});
const kinds = (q: string, m = modules) => searchAll(data, q, m).map((h) => h.kind);

describe("global search", () => {
  it("covers manuscripts, experiments and citations", () => {
    expect(new Set(kinds("pump"))).toEqual(new Set(["Manuscript", "Experiment", "Citation", "Project", "Deadline"]));
  });
  it("needs every word, in any field, ignoring case and accents", () => {
    expect(kinds("PLÁCEHOLDER nothing")).toEqual(["Citation", "Citation"]);
    expect(kinds("pump zebra")).toEqual([]);
    expect(searchAll(data, "DEMO-2041", modules)[0].id).toBe("demo-m-leaf");
  });
  it("ranks titles above body text", () => {
    expect(searchAll(data, "compact", modules)[0].title.toLowerCase()).toContain("compact");
  });
  it("treats special characters as text and hides disabled modules", () => {
    expect(() => searchAll(data, "( [ * \\", modules)).not.toThrow();
    expect(kinds("  ")).toEqual([]);
    expect(kinds("pump", { ...modules, experiments: false })).not.toContain("Experiment");
  });
});

it("gives every page its own shortcut", () => {
  expect(new Set(ALL_NAV.map((n) => n.key)).size).toBe(ALL_NAV.length);
});
