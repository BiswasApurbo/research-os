"use client";
import { useData, useSettings } from "@/components/hooks";
import { Badge, Button, ButtonLink, Empty, PageHeader } from "@/components/ui";
import { buildGuide } from "@/lib/attention";
import { updateSettings } from "@/lib/store";

export default function GuidePage() {
  const settings = useSettings();
  const steps = buildGuide(useData()).filter((s) => settings.modules[s.module]);
  const next = steps.findIndex((s) => !s.done);
  return (
    <>
      <PageHeader title="Guided path" intro="From a finished run to an accepted paper. Demo records do not count; a step is ticked by your own data.">
        <Button onClick={() => updateSettings({ showGuide: !settings.showGuide })}>{settings.showGuide ? "Hide from dashboard" : "Show on dashboard"}</Button>
        <ButtonLink href="/settings#modules">Choose modules</ButtonLink>
      </PageHeader>
      {steps.length === 0 ? (
        <Empty title="Every module is turned off" action={<ButtonLink href="/settings#modules">Choose modules</ButtonLink>} />
      ) : (
        <ol className="divide-y divide-line rounded-lg border border-line bg-surface">
          {steps.map((s, i) => (
            <li key={s.title} className="flex flex-wrap items-center gap-4 p-4">
              <span aria-hidden="true" className="w-6 text-right font-mono text-lg text-soft">{i + 1}</span>
              <div className="min-w-0 flex-1 basis-56">
                <h2 className="flex flex-wrap items-center gap-2 font-medium">{s.title}{s.done && <Badge tone="ok">Done</Badge>}</h2>
                <p className="text-sm text-soft">{s.why}</p>
              </div>
              <ButtonLink href={s.href} variant={i === next ? "primary" : "secondary"}>{s.action}</ButtonLink>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
