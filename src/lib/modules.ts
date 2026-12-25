import type { ModuleKey, Settings } from "./schema";

export type NavItem = {
  href: string;
  label: string;
  /** Second key after "g". */
  key: string;
  module?: ModuleKey;
  about: string;
};

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "",
    items: [{ href: "/", label: "Dashboard", key: "h", about: "What needs you today" }],
  },
  {
    group: "Paper",
    items: [
      { href: "/manuscripts", label: "Manuscripts", key: "m", module: "manuscripts", about: "Status, drafts, coauthors and claims" },
      { href: "/reviews", label: "Reviewer responses", key: "r", module: "reviews", about: "Comments, answers and the letter" },
      { href: "/citations", label: "Citations", key: "c", module: "citations", about: "BibTeX library and duplicates" },
    ],
  },
  {
    group: "Evidence",
    items: [
      { href: "/experiments", label: "Experiments", key: "e", module: "experiments", about: "Runs, comparison and checklists" },
      { href: "/verifier", label: "Results verifier", key: "v", module: "verifier", about: "Recompute reported metrics" },
      { href: "/figures", label: "Figures", key: "f", module: "figures", about: "Captions, alt text and LaTeX" },
    ],
  },
  {
    group: "Time",
    items: [{ href: "/deadlines", label: "Deadline radar", key: "d", module: "deadlines", about: "Calls, countdowns and safe starts" }],
  },
  {
    group: "Workspace",
    items: [
      { href: "/projects", label: "Projects", key: "p", about: "Group papers and runs" },
      { href: "/guide", label: "Guided path", key: "g", about: "From run to accepted paper" },
      { href: "/settings", label: "Settings", key: "s", about: "Modules, backup, import and export" },
    ],
  },
];

export const ALL_NAV = NAV.flatMap((g) => g.items);
export const isEnabled = (item: { module?: ModuleKey }, s: Settings) => !item.module || s.modules[item.module];
