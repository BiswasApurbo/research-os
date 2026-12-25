"use client";
import { useSyncExternalStore } from "react";
import { Button } from "./ui";

type Toast = { id: number; text: string; tone: "ok" | "bad"; undo?: () => void };
let toasts: Toast[] = [];
let next = 1;
const listeners = new Set<() => void>();
const NONE: Toast[] = [];
const set = (t: Toast[]) => {
  toasts = t;
  listeners.forEach((l) => l());
};
const dismiss = (id: number) => set(toasts.filter((t) => t.id !== id));

export function toast(text: string, opts: { tone?: "ok" | "bad"; undo?: () => void } = {}) {
  const id = next++;
  set([...toasts.slice(-2), { id, text, tone: opts.tone ?? "ok", undo: opts.undo }]);
  setTimeout(() => dismiss(id), opts.undo || opts.tone === "bad" ? 10_000 : 4_000);
}

/** Run a store action and report failure instead of losing it. Returns whether it worked. */
export function attempt(action: () => void, success?: string): boolean {
  try {
    action();
    if (success) toast(success);
    return true;
  } catch (e) {
    toast(e instanceof Error ? e.message : "Something went wrong.", { tone: "bad" });
    return false;
  }
}

export function Toaster() {
  const list = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => toasts,
    () => NONE,
  );
  return (
    <div aria-live="polite" className="fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:left-auto sm:items-end">
      {list.map((t) => (
        <div key={t.id} className={`flex max-w-md items-center gap-3 rounded-md border bg-raised px-4 py-2 text-sm shadow-lg ${t.tone === "bad" ? "border-bad" : "border-line-strong"}`}>
          <span className="min-w-0 break-words">{t.text}</span>
          {t.undo && (
            <Button
              small
              onClick={() => {
                attempt(t.undo!);
                dismiss(t.id);
              }}
            >
              Undo
            </Button>
          )}
          <Button small variant="quiet" aria-label="Dismiss message" onClick={() => dismiss(t.id)}>✕</Button>
        </div>
      ))}
    </div>
  );
}
