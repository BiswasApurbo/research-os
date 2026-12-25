"use client";
import { useSearchParams } from "next/navigation";
import { useHash } from "@/components/use-hash";

/** What the address asks for: a record (#id) or an empty form (?new=1). */
export function useUrlTarget(): { hash: string; wantsNew: boolean } {
  const hash = useHash();
  return { hash, wantsNew: useSearchParams().get("new") === "1" };
}
