"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

/** Open state for a page's "new" dialog, also opened by `?new=1` from shortcuts. Needs a Suspense boundary. */
export function useNewDialog(): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(false);
  const requested = useSearchParams().get("new") === "1";
  const router = useRouter();
  const path = usePathname();
  return [
    open || requested,
    (next) => {
      setOpen(next);
      if (!next && requested) router.replace(path, { scroll: false });
    },
  ];
}
