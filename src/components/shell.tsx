"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { isEnabled, NAV } from "@/lib/modules";
import type { Settings } from "@/lib/schema";
import { collectImageGarbage, dismissRecovery, exportAll, updateSettings, useSnapshot } from "@/lib/store";
import { Commands } from "./palette";
import { Toaster } from "./toast";
import { Button, ButtonLink, Dialog, Notice, cx, download } from "./ui";

function Nav({ settings, onNavigate }: { settings: Settings; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="space-y-5">
      {NAV.map((g, i) => {
        const items = g.items.filter((it) => isEnabled(it, settings));
        if (!items.length) return null;
        return (
          <div key={i}>
            {g.group && <p className="mb-1 px-3 text-xs text-soft">{g.group}</p>}
            <ul className="space-y-0.5">
              {items.map((it) => {
                const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cx("flex min-h-10 items-center rounded-md px-3 text-sm md:min-h-9", active ? "bg-raised font-medium text-ink" : "text-soft hover:bg-raised/60 hover:text-ink")}
                    >
                      {it.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function Loading() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading your workspace</span>
      <div className="h-8 w-56 animate-pulse rounded bg-raised" />
      <div className="h-32 animate-pulse rounded-lg bg-surface" />
      <div className="h-48 animate-pulse rounded-lg bg-surface" />
    </div>
  );
}

const WIDE = "(min-width: 48rem)";
function subscribeWide(l: () => void) {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
}

export function Shell({ children }: { children: ReactNode }) {
  const snap = useSnapshot();
  const [menu, setMenu] = useState(false);
  const ready = snap !== null;
  // One instance only: it owns the keyboard shortcuts, and a hidden parent would hide its dialogs.
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);

  useEffect(() => {
    // Housekeeping only; a browser without IndexedDB simply has nothing to clean.
    if (ready) collectImageGarbage().catch(() => {});
  }, [ready]);

  const hasDemo = snap && !snap.state.settings.demoNoticeDismissed && Object.values(snap.state.data).some((rows) => rows.some((r) => r.demo));

  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[13.5rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink">
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-line px-3 py-5 md:block">
        <Link href="/" className="mb-5 block px-3 text-lg font-semibold tracking-tight">Research OS</Link>
        {snap && wide && <Commands state={snap.state} />}
        {snap && <Nav settings={snap.state.settings} />}
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line bg-page px-4 py-2 md:hidden">
        <Link href="/" className="font-semibold tracking-tight">Research OS</Link>
        <div className="flex gap-2">
          {snap && !wide && <Commands state={snap.state} />}
          <Button small onClick={() => setMenu(true)} disabled={!snap}>Menu</Button>
        </div>
      </header>
      {snap && (
        <Dialog open={menu} onClose={() => setMenu(false)} title="Menu">
          <Nav settings={snap.state.settings} onNavigate={() => setMenu(false)} />
        </Dialog>
      )}
      <main id="main" tabIndex={-1} className="min-w-0 px-4 py-6 outline-none sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl space-y-4">
          {snap?.saveError && (
            <Notice
              tone="bad"
              live
              action={<Button small onClick={() => exportAll().then((j) => download("research-os-unsaved.json", j, "application/json"))}>Download a copy</Button>}
            >
              Your latest changes are not saved in this browser ({snap.saveError}). Download a copy before closing this tab.
            </Notice>
          )}
          {snap?.recovery && (
            <Notice
              tone="warn"
              live
              action={
                <>
                  <Button small onClick={() => download("research-os-recovered.json", snap.recovery!, "application/json")}>Download it</Button>
                  <Button small variant="quiet" onClick={dismissRecovery}>Discard it</Button>
                </>
              }
            >
              Saved data could not be read, so it was set aside unchanged. Download it before discarding it.
            </Notice>
          )}
          {hasDemo && (
            <Notice
              tone="accent"
              action={
                <>
                  <ButtonLink small href="/settings#demo">Remove demo data</ButtonLink>
                  <Button small variant="quiet" onClick={() => updateSettings({ demoNoticeDismissed: true })}>Hide</Button>
                </>
              }
            >
              You are looking at demo data. Its people, venues, papers and results are fictional.
            </Notice>
          )}
          {snap ? children : <Loading />}
        </div>
      </main>
      <Toaster />
      <noscript>
        <p style={{ padding: 24 }}>Research OS keeps your data in this browser and needs JavaScript to run.</p>
      </noscript>
    </div>
  );
}
