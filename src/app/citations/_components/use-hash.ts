"use client";
import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// Next moves to "#id" on the same page with pushState, which fires no hashchange;
// browsers with the Navigation API report it as currententrychange.
type WithNavigation = { navigation?: EventTarget };

function subscribe(l: () => void) {
  const nav = (window as unknown as WithNavigation).navigation;
  listeners.add(l);
  window.addEventListener("hashchange", l);
  window.addEventListener("popstate", l);
  nav?.addEventListener("currententrychange", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("hashchange", l);
    window.removeEventListener("popstate", l);
    nav?.removeEventListener("currententrychange", l);
  };
}

/** The id after # in the address, or an empty string. */
export const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");

export function clearHash() {
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  emit();
}
