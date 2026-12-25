"use client";
import { useEffect, useRef, useState } from "react";
import { useData, useSettings } from "@/components/hooks";
import { attempt, toast } from "@/components/toast";
import { Button, Dialog, Field, Notice, PageHeader, Panel, download } from "@/components/ui";
import { countDemo, countRecords } from "@/lib/integrity";
import { describeCounts, mergeData, parseImport, type ImportFile } from "@/lib/io";
import { ALL_NAV } from "@/lib/modules";
import { MODULES } from "@/lib/schema";
import { clearDemo, clearEverything, exportAll, listBackups, makeBackup, reloadDemo, replaceAll, updateSettings, type Backup } from "@/lib/store";
import { plural } from "@/lib/text";
import { formatInstant, instantToWall, localTimeZone } from "@/lib/time";

const stampName = (at: number) => `research-os-${instantToWall(at, localTimeZone()).replace("T", "-").replace(":", "")}.json`;
const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function ImportDialog({ name, file, onDone }: { name: string; file: ImportFile; onDone: (changed: boolean) => void }) {
  const data = useData();
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { summary } = mergeData(data, file.data);
  const images = Object.keys(file.images).length;
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await replaceAll(
        `Before importing ${name}`,
        (s) => (mode === "merge" ? { data: mergeData(s.data, file.data).data } : { data: file.data, settings: file.settings ?? undefined }),
        file.images,
      );
      toast("Import finished. The previous state is kept under Backups.");
      onDone(true);
    } catch (e) {
      setError(`Nothing was imported. ${message(e)}`);
      setBusy(false);
    }
  };
  const option = (value: typeof mode, title: string, detail: string) => (
    <label className="flex gap-3 rounded-md border border-line p-3 text-sm has-checked:border-accent">
      <input type="radio" name="mode" className="mt-0.5 size-4 accent-accent" checked={mode === value} onChange={() => setMode(value)} />
      <span><span className="font-medium">{title}</span><span className="block text-soft">{detail}</span></span>
    </label>
  );
  return (
    <Dialog open onClose={() => !busy && onDone(false)} title="Import data">
      <div className="space-y-4">
        <p className="text-sm">The file is valid. It holds {describeCounts(file.data)}{images > 0 && `, and ${plural(images, "image")}`}.</p>
        {file.repaired > 0 && <Notice tone="warn">{plural(file.repaired, "link")} pointed at a record that is not in the file and will be left empty.</Notice>}
        <fieldset className="space-y-2">
          <legend className="sr-only">How to import</legend>
          {option("merge", "Add to what is here", `${summary.added} new, ${summary.updated} updated because the file is newer, ${summary.kept} left as they are. Your settings stay.`)}
          {option("replace", "Replace everything", `Removes all ${countRecords(data)} current records and uses the file’s records and settings.`)}
        </fieldset>
        <p className="text-sm text-soft">A backup of the current data is saved first. If that fails, nothing changes.</p>
        {error && <Notice tone="bad" live>{error}</Notice>}
        <div className="flex justify-end gap-2">
          <Button variant="quiet" disabled={busy} onClick={() => onDone(false)}>Cancel</Button>
          <Button variant={mode === "replace" ? "danger" : "primary"} disabled={busy} onClick={run}>{busy ? "Importing" : mode === "replace" ? "Replace everything" : "Add records"}</Button>
        </div>
      </div>
    </Dialog>
  );
}

function EraseDialog({ onDone }: { onDone: (changed: boolean) => void }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open onClose={() => onDone(false)} title="Erase everything">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim().toLowerCase() !== "erase") return setError("Type the word erase to continue.");
          clearEverything().then(() => { toast("Everything was erased. A backup was kept."); onDone(true); }, (x) => setError(`Nothing was erased. ${message(x)}`));
        }}
      >
        <p className="text-sm">This removes every record from this browser. A backup is kept here first, but clearing the browser’s site data removes that too, so export a file if you may need it.</p>
        <Field label="Type “erase” to confirm" error={error}>{(p) => <input {...p} data-autofocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />}</Field>
        <div className="flex justify-end gap-2"><Button variant="quiet" onClick={() => onDone(false)}>Cancel</Button><Button type="submit" variant="danger">Erase everything</Button></div>
      </form>
    </Dialog>
  );
}

export default function SettingsPage() {
  const data = useData();
  const settings = useSettings();
  const [backups, setBackups] = useState<(Backup & { key: string })[] | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<{ name: string; file: ImportFile } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [erasing, setErasing] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const demo = countDemo(data);

  const refresh = () => listBackups().then(setBackups, (e) => setBackupError(message(e)));
  useEffect(() => {
    listBackups().then(setBackups, (e) => setBackupError(message(e)));
  }, []);
  const run = (p: Promise<void>, done: string) => p.then(() => { toast(done); refresh(); }, (e) => toast(`Nothing was changed. ${message(e)}`, { tone: "bad" }));
  const read = async (f: File) => {
    setErrors([]);
    try {
      const r = parseImport(await f.text());
      if (r.ok) setIncoming({ name: f.name, file: r.file });
      else setErrors(r.errors);
    } catch (e) {
      setErrors([message(e)]);
    }
  };
  const done = (changed: boolean) => {
    setIncoming(null);
    setErasing(false);
    if (changed) refresh();
  };

  return (
    <>
      <PageHeader title="Settings" intro="Your data is stored in this browser only. Nothing is sent to a server, so export a copy regularly." />

      <div id="modules" className="scroll-mt-20">
        <Panel title="Modules">
          <p className="mb-3 text-sm text-soft">Turn off what you do not use. Its records are kept and come back when you turn it on again.</p>
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {MODULES.map((m) => {
              const nav = ALL_NAV.find((n) => n.module === m)!;
              return (
                <li key={m}>
                  <label className="flex min-h-12 items-start gap-3 py-2 text-sm">
                    <input type="checkbox" className="mt-0.5 size-4 accent-accent" checked={settings.modules[m]} onChange={(e) => attempt(() => updateSettings({ modules: { ...settings.modules, [m]: e.target.checked } }))} />
                    <span><span className="font-medium">{nav.label}</span><span className="block text-soft">{nav.about}</span></span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 border-t border-line pt-2">
            {([["showGuide", "Show the guided path on the dashboard"], ["shortcuts", "Use single-key shortcuts such as N, / and G then M"]] as const).map(([k, label]) => (
              <label key={k} className="flex min-h-10 items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-accent" checked={settings[k]} onChange={(e) => attempt(() => updateSettings({ [k]: e.target.checked }))} />{label}</label>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Export and import">
        <p className="mb-3 text-sm text-soft">The JSON file holds every record, your settings and uploaded figures. Imports are checked in full before anything changes.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => exportAll().then((j) => { download(stampName(Date.now()), j, "application/json"); toast("Export saved."); }, (e) => toast(`The export failed: ${message(e)}`, { tone: "bad" }))}>Export all data</Button>
          <Button onClick={() => picker.current?.click()}>Import a file</Button>
          <input ref={picker} type="file" accept="application/json,.json" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) read(f); }} />
        </div>
        {errors.length > 0 && (
          <div className="mt-3"><Notice tone="bad" live><p className="font-medium">Nothing was imported. The file has problems:</p><ul className="mt-1 list-disc pl-5">{errors.map((e, i) => <li key={i} className="break-words">{e}</li>)}</ul></Notice></div>
        )}
      </Panel>

      <Panel title="Backups" flush actions={<Button small onClick={() => run(makeBackup("Made by hand"), "Backup made.")}>Back up now</Button>}>
        {backupError ? <p className="p-4 text-sm text-bad">Backups are unavailable: {backupError}</p> : !backups?.length ? (
          <p className="p-4 text-sm text-soft">{backups ? "None yet. One is made automatically before every import, restore and bulk removal; the last ten are kept in this browser." : "Loading backups"}</p>
        ) : (
          <ul className="divide-y divide-line">
            {backups.map((b) => (
              <li key={b.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0"><p className="font-medium">{formatInstant(b.at)}</p><p className="break-words text-soft">{b.reason}</p></div>
                <div className="flex gap-1">
                  <Button small variant="quiet" aria-label={`Download backup from ${formatInstant(b.at)}`} onClick={() => download(stampName(b.at), b.json, "application/json")}>Download</Button>
                  <Button
                    small
                    aria-label={`Restore backup from ${formatInstant(b.at)}`}
                    onClick={() => {
                      const r = parseImport(b.json);
                      if (!r.ok) return toast(`This backup cannot be read: ${r.errors[0]}`, { tone: "bad" });
                      run(replaceAll("Before restoring a backup", () => ({ data: r.file.data, settings: r.file.settings ?? undefined }), r.file.images), "Backup restored. The state before it was backed up too.");
                    }}
                  >
                    Restore
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div id="demo" className="scroll-mt-20">
        <Panel title="Demo data">
          <p className="mb-3 text-sm text-soft">{demo > 0 ? `${plural(demo, "record")} here ${demo === 1 ? "is" : "are"} fictional demo data. Removing them also removes edits you made to them; your own records stay.` : "There is no demo data here."} A backup is made first.</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={demo === 0} onClick={() => run(clearDemo(), "Demo data removed.")}>Remove demo data</Button>
            <Button onClick={() => run(reloadDemo(), "Demo data restored to its original state.")}>{demo > 0 ? "Reset demo data" : "Load demo data"}</Button>
          </div>
        </Panel>
      </div>

      <Panel title="Erase">
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-soft">Remove every record from this browser.</p><Button variant="danger" onClick={() => setErasing(true)}>Erase everything</Button></div>
      </Panel>

      {incoming && <ImportDialog name={incoming.name} file={incoming.file} onDone={done} />}
      {erasing && <EraseDialog onDone={done} />}
    </>
  );
}
