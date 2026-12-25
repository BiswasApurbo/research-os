"use client";
import { useRef, useState, type FormEvent } from "react";
import { useData } from "@/components/hooks";
import { attempt, toast } from "@/components/toast";
import { Badge, Button, CopyButton, DemoBadge, Field, Notice, Panel, download } from "@/components/ui";
import { buildAltText, buildCaption, buildLatex, figureProblems, missingParts } from "@/lib/figures";
import type { Figure } from "@/lib/schema";
import { create, remove, update } from "@/lib/store";
import { plural, slugify } from "@/lib/text";
import { BLANK, NEW, editDraft, setDraft, type FigureDraft, type FigureFields } from "./drafts";
import { ImageField } from "./image-field";

const LONG_ALT = 250;
const CHART_TYPES = ["Bar chart", "Box plot", "Confusion matrix", "Diagram", "Heatmap", "Histogram", "Line chart", "Photograph", "ROC curve", "Scatter plot"];

type TextKey = Exclude<keyof FigureFields, "manuscriptId" | "imageId">;

/** Mount with a key per figure, so messages from one never show on another. */
export function FigureEditor({
  figure,
  draft,
  onCreated,
  onClosed,
}: {
  figure: Figure | null;
  draft: FigureDraft | undefined;
  onCreated: (id: string) => void;
  /** The figure was deleted, or a new one was abandoned. */
  onClosed: () => void;
}) {
  const { manuscripts } = useData();
  const nameRef = useRef<HTMLInputElement>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [askReplace, setAskReplace] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);

  const id = figure?.id ?? NEW;
  const v: FigureFields = { ...BLANK, ...figure, ...draft };
  const dirty = draft !== undefined;
  const edit = (changes: FigureDraft) => {
    editDraft(id, changes);
    setAskDiscard(false);
  };

  const caption = buildCaption(v);
  const latex = buildLatex(v);
  const missing = missingParts(v);
  const problems = figureProblems(v);
  const generated = buildAltText(v);
  const altLength = [...v.altText.trim()].length;

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!v.name.trim()) {
      setNameError("Name is required.");
      nameRef.current?.focus();
      return;
    }
    if (figure) {
      if (draft && attempt(() => update("figures", figure.id, draft), "Figure saved.")) setDraft(id, undefined);
      return;
    }
    let createdId = "";
    if (attempt(() => (createdId = create("figures", v).id), "Figure added.")) {
      setDraft(NEW, undefined);
      onCreated(createdId);
    }
  };

  const discard = () => {
    setDraft(id, undefined);
    setAskDiscard(false);
    setNameError(null);
    if (!figure) onClosed();
  };

  const deleteFigure = () => {
    if (!figure) return;
    let undo = () => {};
    if (!attempt(() => (undo = remove("figures", figure.id)))) return;
    setDraft(id, undefined);
    toast(`Deleted “${figure.name.length > 60 ? `${figure.name.slice(0, 57)}…` : figure.name}”.`, {
      undo: () => {
        undo();
        setDraft(id, draft);
      },
    });
    onClosed();
  };

  const generateAlt = () => {
    if (v.altText.trim() && v.altText.trim() !== generated) setAskReplace(true);
    else edit({ altText: generated });
  };

  const text = (key: TextKey, label: string, o: { help?: string; rows?: number; mono?: boolean; list?: string; className?: string; placeholder?: string } = {}) => (
    <Field label={label} help={o.help} optional className={o.className}>
      {({ className, ...a }) => {
        const p = { ...a, className: `${className}${o.mono ? " font-mono" : ""}`, value: v[key], placeholder: o.placeholder };
        return o.rows ? (
          <textarea {...p} rows={o.rows} onChange={(e) => edit({ [key]: e.target.value })} />
        ) : (
          <input {...p} type="text" list={o.list} spellCheck={o.mono ? false : undefined} onChange={(e) => edit({ [key]: e.target.value })} />
        );
      }}
    </Field>
  );

  return (
    <form
      onSubmit={save}
      noValidate
      className="min-w-0 space-y-4"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit();
      }}
    >
      <Panel title={figure ? "Edit figure" : "New figure"} actions={figure && <DemoBadge show={figure.demo} />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={nameError} help="For your own list. It is also the starting point for the label and file name." className="sm:col-span-2">
            {(a) => (
              <input
                {...a}
                ref={nameRef}
                type="text"
                aria-required
                value={v.name}
                onChange={(e) => {
                  setNameError(null);
                  edit({ name: e.target.value });
                }}
              />
            )}
          </Field>
          <div className="sm:col-span-2">
            <ImageField
              imageId={v.imageId}
              altText={v.altText.trim()}
              onStored={(imageId, fileName) => edit({ imageId, ...(v.fileName.trim() ? {} : { fileName }) })}
              onRemove={() => edit({ imageId: null })}
            />
          </div>
          {text("chartType", "Chart type", { list: "figure-chart-types" })}
          <datalist id="figure-chart-types">{CHART_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
          <Field label="Manuscript">
            {(a) => (
              <select {...a} value={v.manuscriptId ?? ""} onChange={(e) => edit({ manuscriptId: e.target.value || null })}>
                <option value="">None</option>
                {manuscripts.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
            )}
          </Field>
          {text("what", "What the figure shows", { rows: 2, className: "sm:col-span-2" })}
          {text("dataset", "Dataset", { help: "Include the split and the number of samples." })}
          {text("metric", "Metric", { help: "What is plotted or counted, with units." })}
          {text("takeaway", "Takeaway", { rows: 2, className: "sm:col-span-2", help: "The one thing a reader should conclude." })}
          <div className="sm:col-span-2">
            {text("altText", "Alt text", { rows: 3, help: "Read aloud to people who cannot see the figure." })}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button small onClick={generateAlt} disabled={!generated}>Generate from the fields</Button>
              <span className="text-xs text-soft">
                {plural(altLength, "character")}.
                {altLength > LONG_ALT && " This is long for alt text. Consider moving detail to the caption."}
                {!generated && " Fill in what the figure shows to generate it."}
              </span>
            </div>
            <p className="mt-1 text-xs text-soft">Generated text only rearranges what you typed. It does not look at the image, so check it.</p>
            {askReplace && (
              <div className="mt-2">
                <Notice
                  tone="warn"
                  live
                  action={
                    <>
                      <Button
                        small
                        onClick={() => {
                          edit({ altText: generated });
                          setAskReplace(false);
                        }}
                      >
                        Replace it
                      </Button>
                      <Button small variant="quiet" onClick={() => setAskReplace(false)}>Keep mine</Button>
                    </>
                  }
                >
                  This replaces the alt text you already have.
                </Notice>
              </div>
            )}
          </div>
          {text("fileName", "File name", { mono: true, help: "The file LaTeX will load. Left empty, it follows the name and ends in .pdf." })}
          {text("label", "Label", { mono: true, help: "Used with \\ref. Left empty, it follows the name." })}
          {text("width", "Width", { mono: true, help: "For example 0.8\\linewidth, \\textwidth, 8cm or 3.5in." })}
          {text("placement", "Placement", { mono: true, help: "Any of h, t, b, p and !, or H on its own." })}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <Button variant="primary" type="submit" disabled={figure !== null && !dirty}>{figure ? "Save changes" : "Add figure"}</Button>
          {askDiscard ? (
            <>
              <Button variant="danger" onClick={discard}>Discard changes</Button>
              <Button variant="quiet" onClick={() => setAskDiscard(false)}>Keep editing</Button>
            </>
          ) : (
            (dirty || !figure) && <Button variant="quiet" onClick={() => (dirty ? setAskDiscard(true) : discard())}>{dirty ? "Discard" : "Cancel"}</Button>
          )}
          <span role="status">
            {dirty ? <Badge tone="warn">Unsaved changes</Badge> : figure ? <span className="text-sm text-soft">All changes saved</span> : null}
          </span>
          {figure && <Button variant="danger" className="sm:ml-auto" onClick={deleteFigure}>Delete</Button>}
        </div>
      </Panel>

      <Panel title="Caption" actions={<CopyButton text={caption} label="Copy caption" />}>
        {caption ? <p className="text-sm break-words">{caption}</p> : <p className="text-sm text-soft">The caption appears here as you fill in the fields.</p>}
        {missing.length > 0 && (
          <div className="mt-3">
            <Notice tone="warn">Still missing: {missing.join(", ")}.</Notice>
          </div>
        )}
      </Panel>

      <Panel
        title="LaTeX"
        actions={
          <>
            <CopyButton text={latex} label="Copy LaTeX" />
            <Button small onClick={() => download(`${slugify(v.name, "figure")}.tex`, latex, "application/x-tex;charset=utf-8")}>Download .tex</Button>
          </>
        }
      >
        {problems.length > 0 && (
          <div className="mb-3">
            <Notice tone="warn">
              <ul className="list-disc space-y-1 pl-4">
                {problems.map((p) => <li key={p} className="break-words">{p}</li>)}
              </ul>
            </Notice>
          </div>
        )}
        <pre tabIndex={0} role="region" aria-label="LaTeX snippet" className="overflow-x-auto rounded border border-line bg-page p-3 font-mono text-xs leading-relaxed">{latex}</pre>
      </Panel>
    </form>
  );
}
