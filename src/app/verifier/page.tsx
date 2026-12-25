"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { FormDialog, NONE_OPTION, orNull, str } from "@/components/form";
import { removeWithUndo, useData } from "@/components/hooks";
import { attempt, toast } from "@/components/toast";
import { Badge, Button, DemoBadge, Field, PageHeader, Panel, Tabs, cx, download } from "@/components/ui";
import type { Verification } from "@/lib/schema";
import { create, update } from "@/lib/store";
import { slugify } from "@/lib/text";
import { evaluate, overall, type Input } from "@/lib/verify";
import { EXAMPLES, type Example } from "@/lib/verify/examples";
import { parseMatrix } from "@/lib/verify/matrix";
import { verificationReport } from "@/lib/verify/report";
import { OutcomeView } from "./_components/outcome";

type Mode = Input["mode"];
type Of<M extends Mode> = Extract<Input, { mode: M }>;
type Drafts = { matrix: Of<"matrix">; table: Of<"table">; auc: Of<"auc"> };
const BLANK: Drafts = {
  matrix: { mode: "matrix", text: "", orientation: "actual-rows", positiveIndex: 1, reported: "" },
  table: { mode: "table", text: "", identity: "single", sampleSize: "" },
  auc: { mode: "auc", text: "", kind: "scores", reported: "" },
};

/** Each input type keeps its own draft, so switching tabs never discards typing. */
function Workbench({ saved, example }: { saved: Verification | null; example?: Example }) {
  const data = useData();
  const router = useRouter();
  const start = saved?.input ?? example?.input;
  const [mode, setMode] = useState<Mode>(start?.mode ?? "matrix");
  const [drafts, setDrafts] = useState<Drafts>(start ? { ...BLANK, [start.mode]: start } : BLANK);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(saved?.title ?? (example ? `Example: ${example.title}` : ""));
  const input = drafts[mode];
  const ready = input.text.trim() !== "";
  const outcome = ready ? evaluate(input) : null;
  const dirty = saved !== null && JSON.stringify(saved.input) !== JSON.stringify(input);
  const matrix = mode === "matrix" && ready ? parseMatrix(drafts.matrix.text, drafts.matrix.orientation) : null;
  const patch = <M extends Mode>(m: M, p: Partial<Of<M>>) => setDrafts((d) => ({ ...d, [m]: { ...d[m], ...p } }));
  const name = title || "Results verification";
  const report = () => verificationReport(name, input, Date.now(), saved?.notes);

  const exportPdf = async () => {
    try {
      const { hasUnsupportedText, markdownToPdf } = await import("@/lib/pdf");
      const md = report();
      download(`${slugify(name)}.pdf`, await markdownToPdf(md));
      toast(hasUnsupportedText(md) ? "PDF saved. Characters outside the Latin alphabet print as “?”; the Markdown report keeps them." : "PDF saved.");
    } catch (e) {
      toast(`The PDF could not be made: ${e instanceof Error ? e.message : "unknown error"}`, { tone: "bad" });
    }
  };

  const reportedField = (
    <Field label="Reported values" optional help={mode === "matrix" ? "One per line, for example “Macro F1: 0.862” or “Recall (Rust): 80%”. Keep the printed decimals; they set the tolerance." : "The AUC as printed."}>
      {(p) =>
        mode === "matrix" ? (
          <textarea {...p} rows={6} className={cx(p.className, "font-mono")} value={drafts.matrix.reported} onChange={(e) => patch("matrix", { reported: e.target.value })} placeholder={"Accuracy: 0.92\nF1: 0.918"} />
        ) : (
          <input {...p} className={cx(p.className, "font-mono")} value={drafts.auc.reported} onChange={(e) => patch("auc", { reported: e.target.value })} placeholder="0.95" />
        )
      }
    </Field>
  );

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Panel title={saved?.title ?? (example ? `Example: ${example.title}` : "Input")} className="lg:sticky lg:top-6">
        <div className="space-y-4">
          <Tabs label="Input type" value={mode} onChange={setMode} options={[{ value: "matrix", label: "Confusion matrix" }, { value: "table", label: "Metrics table" }, { value: "auc", label: "AUC" }]} />
          {mode === "matrix" && (
            <>
              <Field label="Confusion matrix" help="Whole counts, one row per line. Class names, CSV, Markdown, LaTeX and Python lists all work.">
                {(p) => <textarea {...p} rows={6} className={cx(p.className, "font-mono whitespace-pre")} value={drafts.matrix.text} onChange={(e) => patch("matrix", { text: e.target.value })} placeholder={"188 12\n20 180"} spellCheck={false} />}
              </Field>
              <Field label="Rows are">
                {(p) => (
                  <select {...p} value={drafts.matrix.orientation} onChange={(e) => patch("matrix", { orientation: e.target.value as Of<"matrix">["orientation"] })}>
                    <option value="actual-rows">Actual classes (scikit-learn style)</option>
                    <option value="predicted-rows">Predicted classes</option>
                  </select>
                )}
              </Field>
              {matrix?.ok && matrix.value.labels.length === 2 && (
                <Field label="Positive class" help="Precision, recall, specificity and F1 describe this class.">
                  {(p) => <select {...p} value={Math.min(drafts.matrix.positiveIndex, 1)} onChange={(e) => patch("matrix", { positiveIndex: Number(e.target.value) })}>{matrix.value.labels.map((l, i) => <option key={l} value={i}>{l} (class {i + 1})</option>)}</select>}
                </Field>
              )}
              {reportedField}
            </>
          )}
          {mode === "table" && (
            <>
              <Field label="Metrics table" help="A header row, then one row per class or model. A scikit-learn classification report works as it is.">
                {(p) => <textarea {...p} rows={9} className={cx(p.className, "font-mono whitespace-pre")} value={drafts.table.text} onChange={(e) => patch("table", { text: e.target.value })} placeholder={"Model  Precision  Recall  F1\nOurs   0.94       0.90    0.92"} spellCheck={false} />}
              </Field>
              <Field label="Each row reports" help="With averaged scores F1 need not follow from P and R, so that check is skipped. Tables with a support column are always read per class.">
                {(p) => (
                  <select {...p} value={drafts.table.identity} onChange={(e) => patch("table", { identity: e.target.value as Of<"table">["identity"] })}>
                    <option value="single">One class (binary or per class)</option>
                    <option value="averaged">A macro or weighted average</option>
                  </select>
                )}
              </Field>
              <Field label="Test-set size" optional help="Lets accuracy be tested against whole numbers of correct answers.">
                {(p) => <input {...p} inputMode="numeric" value={drafts.table.sampleSize} onChange={(e) => patch("table", { sampleSize: e.target.value })} />}
              </Field>
            </>
          )}
          {mode === "auc" && (
            <>
              <Field label="Computed from">
                {(p) => (
                  <select {...p} value={drafts.auc.kind} onChange={(e) => patch("auc", { kind: e.target.value as Of<"auc">["kind"] })}>
                    <option value="scores">Labels and scores (exact)</option>
                    <option value="roc">ROC points (trapezoid rule)</option>
                  </select>
                )}
              </Field>
              <Field label={drafts.auc.kind === "scores" ? "Label, score" : "FPR, TPR"} help={drafts.auc.kind === "scores" ? "One example per line: the true label (0 or 1), then the model’s score." : "One point per line. Missing end points are added."}>
                {(p) => <textarea {...p} rows={9} className={cx(p.className, "font-mono")} value={drafts.auc.text} onChange={(e) => patch("auc", { text: e.target.value })} placeholder={drafts.auc.kind === "scores" ? "1, 0.91\n0, 0.35" : "0, 0\n0.1, 0.6\n1, 1"} spellCheck={false} />}
              </Field>
              {reportedField}
            </>
          )}
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {saved && dirty && <Button variant="primary" onClick={() => attempt(() => update("verifications", saved.id, { input }), "Changes saved.")}>Save changes</Button>}
            {!saved && <Button variant="primary" disabled={!ready} onClick={() => setSaving(true)}>Save verification</Button>}
            {saved && <Button onClick={() => setSaving(true)}>Rename or link</Button>}
            <Button disabled={!ready} onClick={() => download(`${slugify(name)}.md`, report(), "text/markdown;charset=utf-8")}>Markdown report</Button>
            <Button disabled={!ready} onClick={exportPdf}>PDF report</Button>
          </div>
          {saved && dirty && <p className="text-sm text-warn">Your edits are not saved yet.</p>}
        </div>
      </Panel>

      <div className="min-w-0">
        {outcome ? (
          <OutcomeView outcome={outcome} />
        ) : (
          <div className="rounded-lg border border-dashed border-line-strong/50 p-6 text-sm text-soft">
            <p className="font-medium text-ink">Results appear here as you type</p>
            <p className="mt-1">Paste an input on the left, or open one of the worked examples below.</p>
          </div>
        )}
      </div>

      {saving && (
        <FormDialog
          title={saved ? "Rename or link" : "Save verification"}
          fields={[
            { name: "title", label: "Name", required: true, placeholder: "Table 2, main results" },
            { name: "manuscriptId", label: "Manuscript", type: "select", options: [NONE_OPTION, ...data.manuscripts.map((m) => ({ value: m.id, label: m.title }))] },
            { name: "notes", label: "Notes", type: "textarea", rows: 3, help: "Included in the report." },
          ]}
          initial={{ title, manuscriptId: saved?.manuscriptId ?? "", notes: saved?.notes ?? "" }}
          onClose={() => setSaving(false)}
          onSave={(v) => {
            const values = { title: str(v.title), manuscriptId: orNull(v.manuscriptId), notes: str(v.notes) };
            setTitle(values.title);
            if (saved) return update("verifications", saved.id, values);
            const made = create("verifications", { ...values, input });
            return () => router.replace(`/verifier?open=${made.id}`, { scroll: false });
          }}
        />
      )}
    </div>
  );
}

function Verifier() {
  const data = useData();
  const router = useRouter();
  const params = useSearchParams();
  const open = params.get("open");
  const exampleId = params.get("example");
  const saved = data.verifications.find((v) => v.id === open) ?? null;
  const example = EXAMPLES.find((e) => e.id === exampleId);
  const go = (query: string) => {
    router.push(`/verifier${query}`, { scroll: false });
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <PageHeader title="Results verifier" intro="Recompute reported metrics from their source and see which ones cannot be right.">
        {(saved || example) && <Button onClick={() => go("")}>Start a new one</Button>}
      </PageHeader>
      {open && !saved && <p role="alert" className="text-sm text-warn">That verification is not in this browser. It may have been deleted.</p>}
      <Workbench key={saved?.id ?? example?.id ?? "new"} saved={saved} example={example} />

      <div className="grid items-start gap-4 pt-4 lg:grid-cols-2">
        <Panel title="Saved verifications" flush>
          {data.verifications.length === 0 ? (
            <p className="p-4 text-sm text-soft">Saved checks are listed here and can back the claims in a manuscript.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.verifications.map((v) => {
                const o = overall(evaluate(v.input));
                return (
                  <li key={v.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 space-y-1">
                      <button type="button" aria-current={v.id === open || undefined} onClick={() => go(`?open=${v.id}`)} className="text-left font-medium break-words hover:underline">{v.title}</button>
                      <p className="flex flex-wrap gap-2"><Badge tone={o.tone}>{o.label}</Badge><DemoBadge show={v.demo} /></p>
                    </div>
                    <Button small variant="quiet" aria-label={`Delete ${v.title}`} onClick={() => { removeWithUndo("verifications", v.id, v.title); if (v.id === open) go(""); }}>Delete</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title="Worked examples" flush>
          <ul className="divide-y divide-line">
            {EXAMPLES.map((e) => (
              <li key={e.id} className="px-4 py-3 text-sm">
                <button type="button" aria-current={e.id === exampleId || undefined} onClick={() => go(`?example=${e.id}`)} className="text-left font-medium hover:underline">{e.title}</button>
                <p className="text-soft">{e.about}</p>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-4 py-3 text-xs text-soft">Example counts are made up.</p>
        </Panel>
      </div>
    </>
  );
}

export default function Page() {
  return <Suspense><Verifier /></Suspense>;
}
