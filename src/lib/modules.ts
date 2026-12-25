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
    group: "",
    items: [
      { href: "/settings", label: "Settings", key: "s", about: "Modules, backup, import and export" },
    ],
  },
];

export const ALL_NAV = NAV.flatMap((g) => g.items);
export const isEnabled = (item: { module?: ModuleKey }, s: Settings) => !item.module || s.modules[item.module];
