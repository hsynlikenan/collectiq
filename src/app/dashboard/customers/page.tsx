import { Suspense } from "react";
import { DataState } from "@/components/dashboard/data-state";
import type { Metadata } from "next";
import { CustomersView } from "@/components/dashboard/customers-view";

export const metadata: Metadata = { title: "Customers · CollectIQ" };

async function CustomersWithParams({ searchParams }: { searchParams: PageProps<"/dashboard/customers">["searchParams"] }) {
  const { new: openNew } = await searchParams;
  return <CustomersView openNew={openNew === "1"} />;
}

export default function CustomersPage({ searchParams }: PageProps<"/dashboard/customers">) {
  return (
    <Suspense fallback={<DataState />}>
      <CustomersWithParams searchParams={searchParams} />
    </Suspense>
  );
}
