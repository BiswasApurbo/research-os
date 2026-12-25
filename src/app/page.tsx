"use client";
import { useData } from "@/components/hooks";
import { PageHeader, Panel } from "@/components/ui";
import { describeCounts } from "@/lib/io";

export default function Home() {
  const data = useData();
  return (
    <>
      <PageHeader title="Dashboard" />
      <Panel title="In this workspace"><p>{describeCounts(data)}</p></Panel>
    </>
  );
}
