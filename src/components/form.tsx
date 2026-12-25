"use client";
import { useState, type FormEvent } from "react";
import { localTimeZone, timeZoneOptions } from "@/lib/time";
import { attempt } from "./toast";
import { Button, Dialog, Field, cx } from "./ui";

export type FieldSpec = {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "select" | "date" | "datetime-local" | "timezone" | "checkbox" | "url";
  options?: { value: string; label: string }[];
  required?: boolean;
  help?: string;
  placeholder?: string;
  rows?: number;
  half?: boolean;
  mono?: boolean;
  min?: number;
  max?: number;
  suggestions?: string[];
};
/** Every value is a string or boolean while editing; `onSave` converts. */
export type FormValues = Record<string, string | boolean>;

type Props = {
  title: string;
  fields: FieldSpec[];
  initial: FormValues;
  submitLabel?: string;
  onClose: () => void;
  /**
   * Throw an Error to keep the dialog open and show its message. Return a function
   * to run after closing; navigation belongs there, because closing may change the address.
   */
  onSave: (values: FormValues) => void | (() => void);
  /** Extra checks, keyed by field name. */
  validate?: (values: FormValues) => Record<string, string>;
};

let zones: string[] | null = null;

function check(fields: FieldSpec[], v: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const raw = v[f.name];
    if (typeof raw === "boolean") continue;
    const s = (raw ?? "").trim();
    if (f.required && !s) errors[f.name] = `${f.label} is required.`;
    else if (!s) continue;
    else if (f.type === "number") {
      const n = Number(s);
      if (!Number.isFinite(n)) errors[f.name] = "Enter a number.";
      else if (f.min !== undefined && n < f.min) errors[f.name] = `Must be at least ${f.min}.`;
      else if (f.max !== undefined && n > f.max) errors[f.name] = `Must be at most ${f.max}.`;
      else if (f.min !== undefined && !Number.isInteger(n)) errors[f.name] = "Enter a whole number.";
    } else if (f.type === "url" && !/^https?:\/\/\S+$/i.test(s)) errors[f.name] = "Enter a full link starting with https://";
  }
  return errors;
}

/** A modal form. Mount it only while open, so it always starts from fresh values. */
export function FormDialog({ title, fields, initial, submitLabel = "Save", onClose, onSave, validate }: Props) {
  const [values, setValues] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const dirty = fields.some((f) => values[f.name] !== initial[f.name]);

  const set = (name: string, value: string | boolean) => {
    setValues((v) => ({ ...v, [name]: value }));
    setConfirming(false);
    if (errors[name]) setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== name)));
  };
  const close = () => (dirty && !confirming ? setConfirming(true) : onClose());
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const found = { ...check(fields, values), ...validate?.(values) };
    setErrors(found);
    const first = fields.find((f) => found[f.name]);
    if (first) {
      e.currentTarget.querySelector<HTMLElement>(`[name="${first.name}"]`)?.focus();
      return;
    }
    const after: (() => void)[] = [];
    if (!attempt(() => after.push(onSave(values) ?? (() => {})))) return;
    onClose();
    after.forEach((run) => run());
  };

  return (
    <Dialog open onClose={close} title={title} wide={fields.length > 5}>
      <form
        onSubmit={submit}
        noValidate
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.requestSubmit();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((f, i) => {
            const v = values[f.name];
            if (f.type === "checkbox")
              return (
                <label key={f.name} className={cx("flex min-h-10 items-start gap-2 text-sm", !f.half && "sm:col-span-2")}>
                  <input type="checkbox" name={f.name} checked={v === true} onChange={(e) => set(f.name, e.target.checked)} className="mt-0.5 size-4 accent-accent" />
                  <span>
                    {f.label}
                    {f.help && <span className="block text-xs text-soft">{f.help}</span>}
                  </span>
                </label>
              );
            const text = typeof v === "string" ? v : "";
            return (
              <Field key={f.name} label={f.label} help={f.help} error={errors[f.name]} optional={!f.required && f.type !== "select"} className={f.half ? "" : "sm:col-span-2"}>
                {({ className, ...a }) => {
                  const p = { ...a, name: f.name, className: cx(className, f.mono && "font-mono"), placeholder: f.placeholder, "data-autofocus": i === 0 || undefined, "aria-required": f.required };
                  if (f.type === "textarea") return <textarea {...p} rows={f.rows ?? 4} value={text} onChange={(e) => set(f.name, e.target.value)} />;
                  if (f.type === "select")
                    return (
                      <select {...p} value={text} onChange={(e) => set(f.name, e.target.value)}>
                        {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    );
                  if (f.type === "timezone") {
                    zones ??= timeZoneOptions();
                    const here = localTimeZone();
                    const all = zones.includes(text) || !text ? zones : [text, ...zones];
                    return (
                      <select {...p} value={text} onChange={(e) => set(f.name, e.target.value)}>
                        {all.map((z) => <option key={z} value={z}>{z === "AoE" ? "AoE (Anywhere on Earth, UTC−12)" : z.replaceAll("_", " ")}{z === here ? " (yours)" : ""}</option>)}
                      </select>
                    );
                  }
                  return (
                    <>
                      <input
                        {...p}
                        type={f.type === "number" ? "text" : (f.type ?? "text")}
                        inputMode={f.type === "number" ? "decimal" : undefined}
                        list={f.suggestions ? `${a.id}-list` : undefined}
                        value={text}
                        onChange={(e) => set(f.name, e.target.value)}
                      />
                      {f.suggestions && (
                        <datalist id={`${a.id}-list`}>
                          {f.suggestions.map((s) => <option key={s} value={s} />)}
                        </datalist>
                      )}
                    </>
                  );
                }}
              </Field>
            );
          })}
        </div>
        {confirming && <p role="alert" className="mt-4 text-sm text-warn">You have unsaved changes.</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {confirming ? (
            <Button variant="danger" onClick={onClose}>Discard changes</Button>
          ) : (
            <Button variant="quiet" onClick={close}>Cancel</Button>
          )}
          <Button variant="primary" type="submit">{submitLabel}</Button>
        </div>
      </form>
    </Dialog>
  );
}

export const str = (v: string | boolean | undefined) => (typeof v === "string" ? v.trim() : "");
export const orNull = (v: string | boolean | undefined) => str(v) || null;
export const NONE_OPTION = { value: "", label: "None" };
export const toOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
