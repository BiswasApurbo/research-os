"use client";
/**
 * Browser store. State lives in memory, is written to localStorage on every
 * change (synchronously, so a reload can never lose an edit), and is re-read
 * before each write so two tabs do not overwrite each other.
 */
import { useSyncExternalStore } from "react";
import { idb } from "./idb";
import { emptyData, relink, repairReferences, withoutDemo } from "./integrity";
import { buildExport, IMAGE_DATA_URL, type Images } from "./io";
import { newId } from "./id";
import {
  SCHEMA_VERSION,
  dataSchema,
  settingsSchema,
  stateSchema,
  type AppState,
  type Collection,
  type Data,
  type RecordOf,
  type Settings,
} from "./schema";
import { buildSeed } from "./seed";
import { DAY } from "./time";

const KEY = "research-os:state";
const RECOVERY_KEY = "research-os:recovery";

export type Snapshot = {
  state: AppState;
  /** Set when the last change could not be written to disk. */
  saveError: string | null;
  /** Raw text of saved data that could not be read, kept so it can be downloaded. */
  recovery: string | null;
};

let snapshot: Snapshot | null = null;
let lastRaw: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function freshState(data: Data): AppState {
  return { schemaVersion: SCHEMA_VERSION, data, settings: settingsSchema.parse({}) };
}

function readRaw(raw: string): AppState | null {
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    return { ...parsed.data, data: repairReferences(parsed.data.data).data };
  } catch {
    return null;
  }
}

function write(state: AppState): string | null {
  try {
    const raw = JSON.stringify(state);
    localStorage.setItem(KEY, raw);
    lastRaw = raw;
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Browser storage is unavailable.";
  }
}

function load(): Snapshot {
  let raw: string | null = null;
  let recovery: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    recovery = localStorage.getItem(RECOVERY_KEY);
  } catch {
    // Storage blocked: run in memory; the first write reports the problem.
  }
  if (raw !== null) {
    const state = readRaw(raw);
    if (state) {
      lastRaw = raw;
      return { state, saveError: null, recovery };
    }
    // Unreadable data is set aside, never silently overwritten.
    recovery = raw;
    try {
      localStorage.setItem(RECOVERY_KEY, raw);
    } catch {
      return { state: freshState(emptyData()), saveError: "Saved data could not be read or set aside.", recovery };
    }
    const state2 = freshState(emptyData());
    return { state: state2, saveError: write(state2), recovery };
  }
  const state = freshState(buildSeed(Date.now()));
  return { state, saveError: write(state), recovery };
}

function current(): Snapshot {
  snapshot ??= load();
  return snapshot;
}

/** Pick up another tab's write before applying ours. */
function sync(): Snapshot {
  const now = current();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== null && raw !== lastRaw && !now.saveError) {
      const state = readRaw(raw);
      if (state) {
        lastRaw = raw;
        snapshot = { ...now, state };
      }
    }
  } catch {
    // Keep the in-memory copy.
  }
  return current();
}

function commit(state: AppState) {
  const base = current();
  snapshot = { ...base, state, saveError: write(state) };
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY && e.newValue !== null) {
      sync();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Null during server rendering and hydration; the shell shows a skeleton until then. */
export function useSnapshot(): Snapshot | null {
  return useSyncExternalStore(subscribe, current, () => null);
}

export function getState(): AppState {
  return current().state;
}

const stamp = () => new Date().toISOString();

function parseRecord<C extends Collection>(collection: C, value: unknown): RecordOf<C> {
  const result = dataSchema.shape[collection].unwrap().element.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`${issue.path.map(String).join(".") || collection}: ${issue.message}`);
  }
  return result.data as RecordOf<C>;
}

function setCollection<C extends Collection>(state: AppState, c: C, rows: RecordOf<C>[]): AppState {
  return { ...state, data: { ...state.data, [c]: rows } };
}

type Draft<C extends Collection> = Partial<Omit<RecordOf<C>, "id" | "createdAt" | "updatedAt" | "demo">>;

/** Create a record. Defaults come from the schema. Throws with a readable message if invalid. */
export function create<C extends Collection>(collection: C, values: Draft<C>): RecordOf<C> {
  const { state } = sync();
  const at = stamp();
  const record = parseRecord(collection, { ...values, id: newId(), demo: false, createdAt: at, updatedAt: at });
  commit(setCollection(state, collection, [record, ...(state.data[collection] as RecordOf<C>[])]));
  return record;
}

/** Create many records in one write. */
export function createMany<C extends Collection>(collection: C, values: Draft<C>[]): RecordOf<C>[] {
  const { state } = sync();
  const at = stamp();
  const records = values.map((v) =>
    parseRecord(collection, { ...v, id: newId(), demo: false, createdAt: at, updatedAt: at }),
  );
  commit(setCollection(state, collection, [...records, ...(state.data[collection] as RecordOf<C>[])]));
  return records;
}

/** Change a record with a patch, or a function of its latest saved value. */
export function update<C extends Collection>(
  collection: C,
  id: string,
  patch: Draft<C> | ((record: RecordOf<C>) => Draft<C>),
): void {
  const { state } = sync();
  const rows = state.data[collection] as RecordOf<C>[];
  const existing = rows.find((r) => r.id === id);
  if (!existing) throw new Error("This record no longer exists. It may have been deleted in another tab.");
  const changes = typeof patch === "function" ? patch(existing) : patch;
  const next = parseRecord(collection, { ...existing, ...changes, updatedAt: stamp() });
  commit(setCollection(state, collection, rows.map((r) => (r.id === id ? next : r))));
}

/** Delete a record, clear references to it, and return a function that undoes it. */
export function remove<C extends Collection>(collection: C, id: string): () => void {
  const { state } = sync();
  const rows = state.data[collection] as RecordOf<C>[];
  const index = rows.findIndex((r) => r.id === id);
  if (index < 0) return () => {};
  const removed = rows[index];
  const next = setCollection(state, collection, rows.filter((r) => r.id !== id));
  const after = { ...next, data: repairReferences(next.data).data };
  commit(after);
  return () => {
    const now = sync().state;
    if (now === after) return commit(state);
    // Something else changed since: put the record and the links to it back without reverting that work.
    const nowRows = now.data[collection] as RecordOf<C>[];
    if (nowRows.some((r) => r.id === id)) return;
    const restored = setCollection(now, collection, [...nowRows.slice(0, index), removed, ...nowRows.slice(index)]);
    commit({ ...restored, data: relink(restored.data, state.data, id) });
  };
}

export function updateSettings(patch: Partial<Settings>): void {
  const { state } = sync();
  commit({ ...state, settings: { ...state.settings, ...patch } });
}

export function dismissRecovery(): void {
  try {
    localStorage.removeItem(RECOVERY_KEY);
  } catch {
    // Nothing to remove.
  }
  snapshot = { ...current(), recovery: null };
  emit();
}

/* ---------- images ---------- */

type StoredImage = { dataUrl: string; at: number };

export async function saveImage(dataUrl: string): Promise<string> {
  if (!IMAGE_DATA_URL.test(dataUrl)) throw new Error("Use a PNG, JPEG, GIF, WebP or SVG image.");
  const id = newId();
  await idb.put("images", id, { dataUrl, at: Date.now() } satisfies StoredImage);
  return id;
}

export async function loadImage(id: string): Promise<string | null> {
  return (await idb.get<StoredImage>("images", id))?.dataUrl ?? null;
}

async function referencedImages(data: Data): Promise<Images> {
  const out: Images = {};
  for (const f of data.figures) {
    if (!f.imageId) continue;
    const url = await loadImage(f.imageId);
    if (url) out[f.imageId] = url;
  }
  return out;
}

/** Drop images no figure uses. A day of grace keeps undo and other tabs safe. */
export async function collectImageGarbage(): Promise<void> {
  const used = new Set(getState().data.figures.map((f) => f.imageId));
  for (const key of await idb.keys("images")) {
    if (used.has(key)) continue;
    const img = await idb.get<StoredImage>("images", key);
    if (!img || Date.now() - img.at > DAY) await idb.delete("images", key);
  }
}

/* ---------- export, backup, bulk replacement ---------- */

export async function exportAll(): Promise<string> {
  const { state } = sync();
  return buildExport(state, await referencedImages(state.data), Date.now());
}

export type Backup = { at: number; reason: string; json: string };
const KEEP_BACKUPS = 10;

export async function makeBackup(reason: string): Promise<void> {
  const at = Date.now();
  const json = await exportAll();
  await idb.put("backups", `${String(at).padStart(15, "0")}-${newId()}`, { at, reason, json } satisfies Backup);
  const keys = (await idb.keys("backups")).sort();
  for (const old of keys.slice(0, Math.max(0, keys.length - KEEP_BACKUPS))) await idb.delete("backups", old);
}

export async function listBackups(): Promise<(Backup & { key: string })[]> {
  const out: (Backup & { key: string })[] = [];
  for (const key of (await idb.keys("backups")).sort().reverse()) {
    const b = await idb.get<Backup>("backups", key);
    if (b) out.push({ ...b, key });
  }
  return out;
}

/**
 * Replace everything, after a backup has succeeded. If the backup or the write
 * fails, the existing data is left exactly as it was.
 */
export async function replaceAll(
  reason: string,
  build: (state: AppState) => { data: Data; settings?: Settings },
  images: Images = {},
): Promise<void> {
  await makeBackup(reason).catch((e) => {
    throw new Error(`A backup could not be made first: ${e instanceof Error ? e.message : "storage refused it"}`);
  });
  for (const [id, dataUrl] of Object.entries(images)) {
    if (!(await idb.get("images", id))) await idb.put("images", id, { dataUrl, at: Date.now() } satisfies StoredImage);
  }
  const { state } = sync();
  const built = build(state);
  const next: AppState = {
    schemaVersion: SCHEMA_VERSION,
    data: dataSchema.parse(built.data),
    settings: built.settings ?? state.settings,
  };
  const error = write(next);
  if (error) throw new Error(error);
  snapshot = { ...current(), state: next, saveError: null };
  emit();
}

export const clearDemo = () => replaceAll("Before removing demo data", (s) => ({ data: withoutDemo(s.data) }));
export const clearEverything = () => replaceAll("Before erasing everything", () => ({ data: emptyData() }));
export const reloadDemo = () =>
  replaceAll("Before restoring demo data", (s) => {
    const mine = withoutDemo(s.data);
    const demo = buildSeed(Date.now());
    return {
      data: Object.fromEntries(
        (Object.keys(demo) as Collection[]).map((c) => [c, [...mine[c], ...demo[c]]]),
      ) as unknown as Data,
    };
  });
