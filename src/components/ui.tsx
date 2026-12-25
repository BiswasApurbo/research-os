"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { safeUrl } from "@/lib/text";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const BUTTON = {
  primary: "bg-accent text-accent-ink hover:bg-white font-medium",
  secondary: "border border-line-strong/60 text-ink hover:bg-raised",
  quiet: "text-soft hover:bg-raised hover:text-ink",
  danger: "border border-bad/50 text-bad hover:bg-bad/10",
};
type Variant = keyof typeof BUTTON;
const buttonClass = (v: Variant, small?: boolean) =>
  cx(
    "inline-flex items-center justify-center gap-1.5 rounded-md text-sm whitespace-nowrap transition-colors disabled:opacity-45",
    small ? "min-h-8 px-2.5 py-1" : "min-h-10 px-3.5 py-2",
    BUTTON[v],
  );

export function Button({ variant = "secondary", small, className, ...p }: ComponentProps<"button"> & { variant?: Variant; small?: boolean }) {
  return <button type="button" {...p} className={cx(buttonClass(variant, small), className)} />;
}

export function ButtonLink({ variant = "secondary", small, className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; small?: boolean }) {
  return <Link {...p} className={cx(buttonClass(variant, small), className as string)} />;
}

export const inputClass =
  "w-full min-h-10 rounded-md border border-line-strong/70 bg-page px-3 py-2 text-base sm:text-sm text-ink placeholder:text-soft/70 focus:border-accent";

/** Label, help and error wired to one control through a render prop. */
export function Field({
  label,
  help,
  error,
  optional,
  className,
  children,
}: {
  label: string;
  help?: ReactNode;
  error?: string | null;
  optional?: boolean;
  className?: string;
  children: (a: { id: string; "aria-describedby": string | undefined; "aria-invalid": true | undefined; className: string }) => ReactNode;
}) {
  const id = useId();
  const described = [help && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-soft"> (optional)</span>}
      </label>
      {children({ id, "aria-describedby": described, "aria-invalid": error ? true : undefined, className: cx(inputClass, error && "border-bad") })}
      {help && <p id={`${id}-h`} className="mt-1 text-xs text-soft">{help}</p>}
      {error && <p id={`${id}-e`} className="mt-1 text-xs text-bad">{error}</p>}
    </div>
  );
}

export type Tone = "ok" | "warn" | "bad" | "neutral" | "accent";
const TONE: Record<Tone, string> = {
  ok: "text-ok border-ok/40",
  warn: "text-warn border-warn/40",
  bad: "text-bad border-bad/40",
  neutral: "text-soft border-line-strong/50",
  accent: "text-accent border-accent/40",
};
const MARK: Partial<Record<Tone, string>> = { ok: "✓", warn: "!", bad: "✕" };

/** State is carried by the words and the mark as well as the colour. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs whitespace-nowrap", TONE[tone])}>
      {MARK[tone] && <span aria-hidden="true">{MARK[tone]}</span>}
      {children}
    </span>
  );
}

export function DemoBadge({ show }: { show: boolean }) {
  return show ? <Badge tone="accent">Demo, fictional</Badge> : null;
}

export function PageHeader({ title, intro, children }: { title: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
        {intro && <div className="mt-1 text-sm text-soft">{intro}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Panel({ title, actions, children, className, flush }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cx("min-w-0 rounded-lg border border-line bg-surface", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? "" : "p-4"}>{children}</div>
    </section>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong/50 px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-soft">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "neutral", children, action, live }: { tone?: Tone; children: ReactNode; action?: ReactNode; live?: boolean }) {
  return (
    <div role={live ? "alert" : undefined} className={cx("flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm", TONE[tone])}>
      <div className="min-w-0 text-ink">{children}</div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** Renders a link only for http(s) URLs; anything else stays inert text. */
export function ExternalLink({ url, children }: { url: string; children?: ReactNode }) {
  const safe = safeUrl(url);
  if (!safe) return <span className="break-all">{children ?? url}</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer" className="break-all text-accent underline underline-offset-2 hover:text-white">
      {children ?? url}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function Meter({ value, label }: { value: number | null; label: string }) {
  const pct = value === null ? 0 : Math.round(value * 100);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-valuetext={value === null ? "Not scored" : `${pct}%`}
      className="h-1.5 overflow-hidden rounded-full bg-line"
    >
      <div className="h-full rounded-full bg-series-1" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // showModal focuses the first control, which is Close; go to the field the dialog is for.
      d.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        // File inputs also fire a bubbling "cancel" event; only the dialog's own one closes it.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      className={cx(
        "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] overflow-y-auto rounded-lg border border-line-strong/60 bg-surface p-0 text-ink shadow-2xl",
        wide ? "max-w-3xl" : "max-w-xl",
      )}
    >
      {open && (
        <>
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-surface px-5 py-3">
            <h2 id={id} className="text-lg font-semibold">{title}</h2>
            <Button variant="quiet" small onClick={onClose}>Close</Button>
          </div>
          <div className="p-5">{children}</div>
        </>
      )}
    </dialog>
  );
}

export function Tabs<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-md border border-line bg-page p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx("min-h-8 rounded px-3 py-1 text-sm", o.value === value ? "bg-raised font-medium text-ink" : "text-soft hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(t);
  }, [state]);
  return (
    <Button
      small
      onClick={() =>
        Promise.resolve()
          .then(() => navigator.clipboard.writeText(text))
          .then(() => setState("done"), () => setState("failed"))
      }
    >
      <span aria-live="polite">{state === "done" ? "Copied" : state === "failed" ? "Copy failed" : label}</span>
    </Button>
  );
}

export function download(filename: string, content: string | Blob, type = "text/plain;charset=utf-8") {
  const url = URL.createObjectURL(typeof content === "string" ? new Blob([content], { type }) : content);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
