"use client";
import { Button, Empty } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Empty title="This page stopped working" action={<Button variant="primary" onClick={reset}>Try again</Button>}>
      Your saved data has not been changed. If it keeps happening, export a copy from Settings.
    </Empty>
  );
}
