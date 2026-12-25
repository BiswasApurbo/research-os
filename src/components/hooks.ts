"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { loadImage, remove, useSnapshot } from "@/lib/store";
import type { Collection, Data, Settings } from "@/lib/schema";
import { toast } from "./toast";

/** Records and settings. Only call below <Shell>, which waits for them to load. */
export function useData(): Data {
  const s = useSnapshot();
  if (!s) throw new Error("useData was called outside the loaded shell");
  return s.state.data;
}
export function useSettings(): Settings {
  const s = useSnapshot();
  if (!s) throw new Error("useSettings was called outside the loaded shell");
  return s.state.settings;
}

let nowValue = 0;
const nowListeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
const tick = () => {
  nowValue = Date.now();
  nowListeners.forEach((l) => l());
};
function subscribeNow(l: () => void) {
  nowListeners.add(l);
  if (!timer) {
    nowValue = Date.now();
    timer = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
  }
  return () => {
    nowListeners.delete(l);
    if (nowListeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
      document.removeEventListener("visibilitychange", tick);
    }
  };
}
/** The current time, refreshed every 30 seconds and whenever the tab is shown again. */
export function useNow(): number {
  return useSyncExternalStore(subscribeNow, () => (nowValue ||= Date.now()), () => 0);
}

/** Delete with an undo offer. */
export function removeWithUndo(collection: Collection, id: string, name: string) {
  const undo = remove(collection, id);
  toast(`Deleted “${name.length > 60 ? `${name.slice(0, 57)}…` : name}”.`, { undo });
}

/** undefined while loading, null when the image is missing on this device. */
export function useImage(id: string | null): string | null | undefined {
  const [loaded, setLoaded] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    loadImage(id).then(
      (url) => live && setLoaded({ id, url }),
      () => live && setLoaded({ id, url: null }),
    );
    return () => {
      live = false;
    };
  }, [id]);
  if (!id) return null;
  return loaded?.id === id ? loaded.url : undefined;
}
