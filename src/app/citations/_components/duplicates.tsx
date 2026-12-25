"use client";
import { useId, useState } from "react";
import { attempt } from "@/components/toast";
import { Badge, Button, DemoBadge, Panel } from "@/components/ui";
import { authorLine, mergeConflicts, venueOf, yearOf, type DuplicateGroup } from "@/lib/citations";
import type { Citation } from "@/lib/schema";
import { mergeRecords, nameOf } from "./shared";

const filled = (c: Citation) => Object.values(c.fields).filter((v) => v.trim()).length;

function Group({ group, members }: { group: DuplicateGroup; members: Citation[] }) {
  const name = useId();
  const [keepId, setKeepId] = useState(() => members.reduce((best, c) => (filled(c) > filled(best) ? c : best)).id);
  const [skipped, setSkipped] = useState<string[]>([]);
  const keep = members.find((c) => c.id === keepId) ?? members[0];
  const others = members.filter((c) => c.id !== keep.id && !skipped.includes(c.id));
  const conflicts = mergeConflicts(keep, others);

  return (
    <li className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge tone={group.certain ? "bad" : "warn"}>{group.certain ? "Duplicate" : "Probable duplicate"}</Badge>
        <span className="min-w-0 break-words text-soft">{group.reason}</span>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Choose the record to keep</legend>
        <ul className="space-y-2">
          {members.map((c) => (
            <li key={c.id} className="rounded-md border border-line p-3 text-sm">
              <label className="flex cursor-pointer items-start gap-3">
                <input type="radio" name={name} checked={c.id === keep.id} onChange={() => setKeepId(c.id)} className="mt-1 size-4 shrink-0 accent-accent" />
                <span className="min-w-0 break-words">
                  <span className="block font-medium">{nameOf(c)}</span>
                  <span className="block text-soft">{[authorLine(c.fields, 3), venueOf(c.fields), yearOf(c.fields)].filter(Boolean).join(" · ")}</span>
                  <span className="block font-mono text-xs break-all text-soft">{c.key}</span>
                </span>
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-3 pl-7">
                <DemoBadge show={c.demo} />
                {c.id !== keep.id && (
                  <label className="flex min-h-8 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-4 accent-accent"
                      checked={!skipped.includes(c.id)}
                      onChange={(e) => setSkipped((s) => (e.target.checked ? s.filter((id) => id !== c.id) : [...s, c.id]))}
                    />
                    Merge into the kept record, then delete
                  </label>
                )}
              </div>
            </li>
          ))}
        </ul>
      </fieldset>
      {conflicts.length > 0 && (
        <div className="text-sm">
          <p>The records disagree. These values will be dropped:</p>
          <ul className="mt-1 list-disc pl-5 break-words text-soft">
            {conflicts.map((c) => <li key={c.field}><span className="font-mono text-xs">{c.field}</span>: {c.dropped.join("; ")}</li>)}
          </ul>
        </div>
      )}
      <Button small variant="primary" disabled={!others.length} onClick={() => attempt(() => mergeRecords(keep.id, others.map((c) => c.id)))}>
        Merge into {keep.key.length > 24 ? "the kept record" : keep.key}
      </Button>
    </li>
  );
}

export function DuplicatesPanel({ groups, citations, onClose }: { groups: DuplicateGroup[]; citations: Citation[]; onClose: () => void }) {
  const byId = new Map(citations.map((c) => [c.id, c]));
  return (
    <Panel title="Possible duplicates" flush actions={<Button small variant="quiet" onClick={onClose}>Hide</Button>}>
      <p className="border-b border-line px-4 py-3 text-sm text-soft">
        Merging fills gaps in the record you keep, combines tags and notes, moves manuscript claims to it, and deletes the others. Records that only look alike can be left as they are.
      </p>
      <ul className="divide-y divide-line">
        {groups.map((g) => <Group key={g.ids.join()} group={g} members={g.ids.flatMap((id) => byId.get(id) ?? [])} />)}
      </ul>
    </Panel>
  );
}
