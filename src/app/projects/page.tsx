"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { FormDialog, str } from "@/components/form";
import { removeWithUndo, useData, useSettings } from "@/components/hooks";
import { Button, DemoBadge, Empty, Meter, PageHeader } from "@/components/ui";
import { useNewDialog } from "@/components/use-new";
import { formatScore, scoreExperiments } from "@/lib/reproducibility";
import type { Project } from "@/lib/schema";
import { create, update } from "@/lib/store";
import { plural } from "@/lib/text";

function Projects() {
  const data = useData();
  const { modules } = useSettings();
  const [adding, setAdding] = useNewDialog();
  const [editing, setEditing] = useState<Project | null>(null);
  const close = () => {
    setEditing(null);
    setAdding(false);
  };
  return (
    <>
      <PageHeader title="Projects" intro="A project groups the manuscripts and experiments that belong together.">
        <Button variant="primary" onClick={() => setAdding(true)}>Add project</Button>
      </PageHeader>
      {data.projects.length === 0 ? (
        <Empty title="No projects yet" action={<Button variant="primary" onClick={() => setAdding(true)}>Add project</Button>}>Projects are optional, but the reproducibility score is computed per project.</Empty>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {data.projects.map((p) => {
            const experiments = data.experiments.filter((e) => e.projectId === p.id);
            const manuscripts = data.manuscripts.filter((m) => m.projectId === p.id);
            const score = scoreExperiments(experiments);
            return (
              <li key={p.id} id={p.id} className="scroll-mt-20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="flex flex-wrap items-center gap-2 font-medium">{p.name} <DemoBadge show={p.demo} /></h2>
                    {p.description && <p className="max-w-2xl text-sm whitespace-pre-line text-soft">{p.description}</p>}
                  </div>
                  <div className="flex gap-1">
                    <Button small variant="quiet" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>Edit</Button>
                    <Button small variant="quiet" aria-label={`Delete ${p.name}`} onClick={() => removeWithUndo("projects", p.id, p.name)}>Delete</Button>
                  </div>
                </div>
                <div className="mt-3 max-w-md">
                  <p className="mb-1 text-sm">
                    Reproducibility: <span className="font-medium">{formatScore(score)}</span>
                    {score.value !== null && <span className="text-soft"> ({score.done} of {score.applicable} checklist items)</span>}
                  </p>
                  <Meter value={score.value} label={`Reproducibility of ${p.name}`} />
                </div>
                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  {modules.manuscripts && (
                    <div>
                      <h3 className="text-soft">{plural(manuscripts.length, "manuscript")}</h3>
                      <ul>{manuscripts.map((m) => <li key={m.id}><Link className="text-accent underline underline-offset-2" href={`/manuscripts/${m.id}`}>{m.title}</Link></li>)}</ul>
                    </div>
                  )}
                  {modules.experiments && (
                    <div>
                      <h3 className="text-soft">{plural(experiments.length, "experiment")}</h3>
                      <ul>{experiments.map((e) => <li key={e.id}><Link className="text-accent underline underline-offset-2" href={`/experiments/${e.id}`}>{e.name}</Link></li>)}</ul>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {(adding || editing) && (
        <FormDialog
          key={editing?.id ?? "new"}
          title={editing ? "Edit project" : "Add project"}
          fields={[{ name: "name", label: "Name", required: true }, { name: "description", label: "Description", type: "textarea", rows: 3 }]}
          initial={{ name: editing?.name ?? "", description: editing?.description ?? "" }}
          submitLabel={editing ? "Save" : "Add project"}
          onClose={close}
          onSave={(v) => {
            const values = { name: str(v.name), description: str(v.description) };
            if (editing) update("projects", editing.id, values);
            else create("projects", values);
          }}
        />
      )}
    </>
  );
}

export default function Page() {
  return <Suspense><Projects /></Suspense>;
}
