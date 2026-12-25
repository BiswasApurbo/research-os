"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ALL_NAV, isEnabled } from "@/lib/modules";
import { fold, searchAll } from "@/lib/search";
import type { AppState, ModuleKey } from "@/lib/schema";
import { Button, Dialog, cx, inputClass } from "./ui";

const NEW: { label: string; href: string; module?: ModuleKey }[] = [
  { label: "Add manuscript", href: "/manuscripts?new=1", module: "manuscripts" },
  { label: "Log experiment", href: "/experiments?new=1", module: "experiments" },
  { label: "Verify results", href: "/verifier", module: "verifier" },
  { label: "Add citation", href: "/citations?new=1", module: "citations" },
  { label: "Add review round", href: "/reviews?new=1", module: "reviews" },
  { label: "Add figure", href: "/figures?new=1", module: "figures" },
  { label: "Add deadline", href: "/deadlines?new=1", module: "deadlines" },
  { label: "Add project", href: "/projects?new=1" },
];

type Row = { key: string; kind: string; title: string; detail: string; href: string };

function Search({ state, onClose }: { state: AppState; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const { modules } = state.settings;
  const q = fold(query.trim());
  const commands: Row[] = [
    ...NEW.filter((n) => isEnabled(n, state.settings)).map((n) => ({ key: n.href, kind: "Do", title: n.label, detail: "", href: n.href })),
    ...ALL_NAV.filter((n) => isEnabled(n, state.settings)).map((n) => ({ key: `go${n.href}`, kind: "Go to", title: n.label, detail: n.about, href: n.href })),
  ].filter((r) => !q || fold(`${r.title} ${r.detail}`).includes(q));
  const hits: Row[] = searchAll(state.data, query, modules).map((h) => ({ key: `${h.kind}${h.id}`, kind: h.kind, title: h.title, detail: h.detail, href: h.href }));
  const rows = q ? [...hits, ...commands] : commands;
  const index = Math.min(active, Math.max(0, rows.length - 1));

  const go = (r: Row | undefined) => {
    if (!r) return;
    onClose();
    router.push(r.href);
  };
  const move = (to: number) => {
    if (!rows.length) return;
    const next = (to + rows.length) % rows.length;
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <input
        data-autofocus
        type="search"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={rows.length ? `${listId}-${index}` : undefined}
        aria-label="Search everything"
        placeholder="Papers, runs, citations, comments or a command"
        className={inputClass}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "ArrowDown") move(index + 1);
          else if (e.key === "ArrowUp") move(index - 1);
          else if (e.key === "Enter") go(rows[index]);
          else return;
          e.preventDefault();
        }}
      />
      <p className="sr-only" aria-live="polite">{rows.length} results</p>
      <ul ref={list} id={listId} role="listbox" aria-label="Results" className="mt-3 max-h-[55dvh] overflow-y-auto">
        {rows.map((r, i) => (
          <li
            key={r.key}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === index}
            onMouseMove={() => i !== index && setActive(i)}
            onClick={() => go(r)}
            className={cx("grid cursor-pointer grid-cols-[6.5rem_minmax(0,1fr)] gap-3 rounded-md px-3 py-2 text-sm", i === index && "bg-raised")}
          >
            <span className="text-soft">{r.kind}</span>
            <span className="min-w-0"><span className="block truncate">{r.title}</span>{r.detail && <span className="block truncate text-xs text-soft">{r.detail}</span>}</span>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="px-3 py-4 text-sm text-soft">Nothing contains all of these words.</p>}
    </>
  );
}

const Key = ({ children }: { children: string }) => <kbd className="rounded border border-line-strong/60 bg-page px-1.5 py-0.5 font-mono text-xs">{children}</kbd>;

export function Commands({ state }: { state: AppState }) {
  const [open, setOpen] = useState<"search" | "help" | null>(null);
  const router = useRouter();
  const path = usePathname();
  const { settings } = state;
  const pending = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        if (document.querySelector("dialog[open]") && open === null) return;
        e.preventDefault();
        setOpen((o) => (o === "search" ? null : "search"));
        return;
      }
      const t = e.target as HTMLElement;
      if (!settings.shortcuts || e.metaKey || e.ctrlKey || e.altKey || e.repeat || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || document.querySelector("dialog[open]")) return;
      const key = e.key.toLowerCase();
      const chord = Date.now() - pending.current < 1200;
      pending.current = 0;
      if (chord) {
        const item = ALL_NAV.find((n) => n.key === key && isEnabled(n, settings));
        if (item) {
          e.preventDefault();
          router.push(item.href);
        }
      } else if (key === "g") pending.current = Date.now();
      else if (e.key === "?") setOpen("help");
      else if (key === "n") {
        const target = NEW.find((n) => n.href.split("?")[0] === `/${path.split("/")[1]}`);
        if (target) {
          e.preventDefault();
          router.push(target.href);
        } else setOpen("search");
      } else if (key === "/") {
        e.preventDefault();
        const box = document.querySelector<HTMLInputElement>("[data-page-search]");
        if (box) box.focus();
        else setOpen("search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, path, router, settings]);

  return (
    <>
      <div className="flex gap-1 md:mb-4 md:px-1">
        <Button small className="md:flex-1 md:justify-between" onClick={() => setOpen("search")} aria-keyshortcuts="Meta+K Control+K">Search <span aria-hidden="true" className="hidden font-mono text-xs text-soft md:inline">⌘K</span></Button>
        <span className="hidden md:block"><Button small variant="quiet" aria-label="Keyboard shortcuts" onClick={() => setOpen("help")}>?</Button></span>
      </div>
      <Dialog open={open === "search"} onClose={() => setOpen(null)} title="Search">
        <Search state={state} onClose={() => setOpen(null)} />
      </Dialog>
      <Dialog open={open === "help"} onClose={() => setOpen(null)} title="Keyboard shortcuts">
        {!settings.shortcuts && <p className="mb-4 text-sm text-warn">Single-key shortcuts are turned off in Settings. ⌘K still works.</p>}
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-sm">
          <dt><Key>⌘</Key> <Key>K</Key> or <Key>Ctrl</Key> <Key>K</Key></dt><dd>Search everything</dd>
          <dt><Key>/</Key></dt><dd>Search this page</dd>
          <dt><Key>N</Key></dt><dd>Add a record on this page</dd>
          <dt><Key>⌘</Key> <Key>Enter</Key></dt><dd>Save the open form</dd>
          <dt><Key>Esc</Key></dt><dd>Close; unsaved edits ask first</dd>
          <dt><Key>?</Key></dt><dd>This list</dd>
          {ALL_NAV.filter((n) => isEnabled(n, settings)).map((n) => <div key={n.href} className="contents"><dt><Key>G</Key> then <Key>{n.key.toUpperCase()}</Key></dt><dd>{n.label}</dd></div>)}
        </dl>
      </Dialog>
    </>
  );
}
