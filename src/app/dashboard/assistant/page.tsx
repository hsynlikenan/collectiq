import { Suspense } from "react";
import { DataState } from "@/components/dashboard/data-state";
import type { Metadata } from "next";
import { AssistantView } from "@/components/dashboard/assistant-view";

export const metadata: Metadata = { title: "AI Assistant · CollectIQ" };

async function AssistantWithParams({ searchParams }: { searchParams: PageProps<"/dashboard/assistant">["searchParams"] }) {
  const { invoice } = await searchParams;
  return <AssistantView initialInvoiceId={typeof invoice === "string" ? invoice : undefined} />;
}

export default function AssistantPage({ searchParams }: PageProps<"/dashboard/assistant">) {
  return (
    <Suspense fallback={<DataState />}>
      <AssistantWithParams searchParams={searchParams} />
    </Suspense>
  );
}
