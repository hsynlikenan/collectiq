import { Suspense } from "react";
import { DataState } from "@/components/dashboard/data-state";
import type { Metadata } from "next";
import { InvoicesView } from "@/components/dashboard/invoices-view";

export const metadata: Metadata = { title: "Invoices · CollectIQ" };

async function InvoicesWithParams({ searchParams }: { searchParams: PageProps<"/dashboard/invoices">["searchParams"] }) {
  const { new: openNew } = await searchParams;
  return <InvoicesView openNew={openNew === "1"} />;
}

export default function InvoicesPage({ searchParams }: PageProps<"/dashboard/invoices">) {
  return (
    <Suspense fallback={<DataState />}>
      <InvoicesWithParams searchParams={searchParams} />
    </Suspense>
  );
}
