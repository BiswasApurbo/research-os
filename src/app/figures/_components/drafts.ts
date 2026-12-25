"use client";
/**
 * Unsaved figure edits, held outside React so that switching figures or pages
 * keeps them. Only the changed fields are stored, so saving never reverts a
 * field that was changed in another tab.
 */
import { useSyncExternalStore } from "react";
import type { Figure } from "@/lib/schema";
import { getState } from "@/lib/store";

export type FigureFields = Omit<Figure, "id" | "demo" | "createdAt" | "updatedAt">;
export type FigureDraft = Partial<FigureFields>;
export const NEW = "new";

export const BLANK: FigureFields = {
  name: "",
  manuscriptId: null,
  imageId: null,
  fileName: "",
  chartType: "",
  what: "",
  dataset: "",
  metric: "",
  takeaway: "",
  altText: "",
  label: "",
  width: "0.8\\linewidth",
  placement: "t",
};

type Drafts = Readonly<Record<string, FigureDraft>>;
const NONE: Drafts = {};
let drafts: Drafts = NONE;
const listeners = new Set<() => void>();

/** Drafts of figures deleted elsewhere can no longer be saved, so they do not hold the page. */
function warnBeforeLeaving(e: BeforeUnloadEvent) {
  const figures = getState().data.figures;
  if (Object.keys(drafts).some((id) => id === NEW || figures.some((f) => f.id === id))) e.preventDefault();
}

export function setDraft(id: string, draft: FigureDraft | undefined) {
  const next = Object.fromEntries(Object.entries(drafts).filter(([key]) => key !== id));
  if (draft && Object.keys(draft).length > 0) next[id] = draft;
  drafts = next;
  if (Object.keys(drafts).length) window.addEventListener("beforeunload", warnBeforeLeaving);
  else window.removeEventListener("beforeunload", warnBeforeLeaving);
  listeners.forEach((l) => l());
}

/** Change fields, dropping any that are back to their saved value. */
export function editDraft(id: string, changes: FigureDraft) {
  const saved: FigureFields = id === NEW ? BLANK : (getState().data.figures.find((f) => f.id === id) ?? BLANK);
  const merged = { ...drafts[id], ...changes };
  setDraft(
    id,
    Object.fromEntries(Object.entries(merged).filter(([key, value]) => value !== saved[key as keyof FigureFields])),
  );
}

export function useDrafts(): Drafts {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => drafts,
    () => NONE,
  );
}
