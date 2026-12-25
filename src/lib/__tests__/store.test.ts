import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "research-os:state";
let disk: Map<string, string>;
let quota = Infinity;

/** A fresh copy of the module is a fresh tab over the same disk. */
async function tab() {
  vi.resetModules();
  return import("@/lib/store");
}

beforeEach(() => {
  disk = new Map();
  quota = Infinity;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (v.length > quota) throw new Error("quota exceeded");
      disk.set(k, v);
    },
    removeItem: (k: string) => disk.delete(k),
  });
});

describe("store", () => {
  it("seeds once, then keeps edits across a reload", async () => {
    const a = await tab();
    expect(a.getState().data.projects).toHaveLength(2);
    a.create("projects", { name: "Mine" });
    const b = await tab();
    expect(b.getState().data.projects.map((p) => p.name)).toContain("Mine");
    expect(b.getState()).toEqual(a.getState());
  });
  it("does not let two tabs overwrite each other", async () => {
    const a = await tab();
    a.getState();
    const b = await tab();
    b.create("projects", { name: "From B" });
    a.create("projects", { name: "From A" });
    expect((await tab()).getState().data.projects.map((p) => p.name)).toEqual(expect.arrayContaining(["From A", "From B"]));
  });
  it("refuses invalid records without touching saved data", async () => {
    const s = await tab();
    s.getState();
    const before = disk.get(KEY);
    expect(() => s.create("projects", { name: "" })).toThrow(/name/);
    expect(() => s.update("projects", "nope", { name: "x" })).toThrow(/no longer exists/);
    expect(disk.get(KEY)).toBe(before);
  });
  it("sets unreadable data aside instead of overwriting it", async () => {
    disk.set(KEY, "{broken");
    const s = await tab();
    expect(s.getState().data.projects).toHaveLength(0);
    expect(disk.get("research-os:recovery")).toBe("{broken");
  });
  it("keeps working in memory when the disk is full", async () => {
    const s = await tab();
    s.getState();
    quota = 10;
    s.create("projects", { name: "Unsaved" });
    expect(s.getState().data.projects[0].name).toBe("Unsaved");
  });
  it("undoes a delete together with the links to it", async () => {
    const s = await tab();
    const before = s.getState().data;
    const undo = s.remove("experiments", "demo-e-leaf-2");
    expect(s.getState().data.manuscripts.find((m) => m.id === "demo-m-leaf")!.claims[0].source.kind).toBe("none");
    undo();
    expect(s.getState().data).toEqual(before);
  });
  it("restores links even when something else changed in between", async () => {
    const s = await tab();
    const undo = s.remove("manuscripts", "demo-m-leaf");
    const undo2 = s.remove("projects", "demo-p-leaf");
    s.create("projects", { name: "Later" });
    undo2();
    undo();
    const d = s.getState().data;
    expect(d.projects.some((p) => p.name === "Later")).toBe(true);
    expect(d.experiments.find((e) => e.id === "demo-e-leaf-1")!.projectId).toBe("demo-p-leaf");
    expect(d.reviews[0].manuscriptId).toBe("demo-m-leaf");
  });
});
