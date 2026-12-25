"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { useUrlTarget } from "@/app/deadlines/_components/use-url-target";
import { useData } from "@/components/hooks";
import { Badge, ButtonLink, DemoBadge, Empty, Notice, PageHeader, cx, inputClass } from "@/components/ui";
import { NEW, useDrafts } from "./_components/drafts";
import { FigureEditor } from "./_components/figure-editor";

const NEW_HREF = "/figures?new=1";

function Figures() {
  const { figures, manuscripts } = useData();
  const drafts = useDrafts();
  const router = useRouter();
  const { hash, wantsNew } = useUrlTarget();
  const [query, setQuery] = useState("");

  // The address decides which figure is open, so links, reload and the back button all agree.
  const linked = figures.find((f) => f.id === hash);
  const selected = wantsNew ? null : (linked ?? figures[0] ?? null);
  const titles = new Map(manuscripts.map((m) => [m.id, m.title]));
  const needle = query.trim().toLowerCase();
  const shown = figures.filter((f) =>
    [f.name, f.chartType, f.what, f.dataset, f.metric, f.takeaway, f.manuscriptId && titles.get(f.manuscriptId)].filter(Boolean).join("\n").toLowerCase().includes(needle),
  );
  const editing = wantsNew || selected !== null;

  return (
    <>
      <PageHeader title="Figures" intro="Build a caption, alt text and a LaTeX snippet from an image or a description.">
        <ButtonLink href={NEW_HREF} variant="primary">New figure</ButtonLink>
      </PageHeader>

      {hash && !linked && !wantsNew && <Notice tone="warn">The linked figure no longer exists.</Notice>}
      {drafts[NEW] && !wantsNew && (
        <Notice tone="warn" action={<ButtonLink small href={NEW_HREF}>Continue</ButtonLink>}>You have a new figure that is not saved yet.</Notice>
      )}

      {!editing ? (
        <Empty title="No figures yet" action={<ButtonLink href={NEW_HREF} variant="primary">New figure</ButtonLink>}>
          Add an image or just describe the figure. The caption and LaTeX are built as you type.
        </Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
          {figures.length > 0 && (
            <nav aria-label="Figures" className="min-w-0 rounded-lg border border-line bg-surface p-2">
              <input
                type="search"
                data-page-search
                aria-label="Search figures"
                placeholder="Search figures"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className={inputClass}
              />
              {shown.length === 0 && <p className="px-2 py-3 text-sm text-soft">No figures match.</p>}
              <ul className="mt-2 max-h-72 space-y-0.5 overflow-y-auto lg:max-h-[70dvh]">
                {shown.map((f) => {
                  const current = f.id === selected?.id;
                  return (
                    <li key={f.id}>
                      <Link
                        href={`/figures#${encodeURIComponent(f.id)}`}
                        aria-current={current ? "true" : undefined}
                        className={cx("block rounded-md px-3 py-2 text-sm", current ? "bg-raised font-medium text-ink" : "text-soft hover:bg-raised/60 hover:text-ink")}
                      >
                        <span className="block break-words">{f.name}</span>
                        <span className="mt-1 flex flex-wrap gap-1">
                          {drafts[f.id] && <Badge tone="warn">Unsaved changes</Badge>}
                          <DemoBadge show={f.demo} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
          <div id={selected?.id ?? NEW} className={cx("min-w-0", figures.length === 0 && "lg:col-span-2")}>
            <FigureEditor
              key={selected?.id ?? NEW}
              figure={selected}
              draft={drafts[selected?.id ?? NEW]}
              onCreated={(id) => router.replace(`/figures#${encodeURIComponent(id)}`)}
              onClosed={() => router.replace("/figures")}
            />
          </div>
        </div>
      )}
    </>
  );
}

export default function FiguresPage() {
  return (
    <Suspense fallback={null}>
      <Figures />
    </Suspense>
  );
}
