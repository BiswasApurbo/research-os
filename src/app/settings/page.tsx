"use client";
import { toast } from "@/components/toast";
import { Button, PageHeader, Panel } from "@/components/ui";
import { clearDemo, reloadDemo } from "@/lib/store";

const run = (p: Promise<void>, done: string) => p.then(() => toast(done), (e: Error) => toast(e.message, { tone: "bad" }));

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div id="demo">
        <Panel title="Demo data">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => run(clearDemo(), "Demo data removed. A backup was kept.")}>Remove demo data</Button>
            <Button onClick={() => run(reloadDemo(), "Demo data restored.")}>Restore demo data</Button>
          </div>
        </Panel>
      </div>
    </>
  );
}
