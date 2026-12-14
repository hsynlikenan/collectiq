import { Suspense } from "react";
import type { Metadata } from "next";
import { DataState } from "@/components/dashboard/data-state";
import { Overview } from "@/components/dashboard/overview";

export const metadata: Metadata = { title: "Dashboard · CollectIQ" };

export default function DashboardPage() {
  // Overview reads today's date to classify invoices, so it must render per request.
  return (
    <Suspense fallback={<DataState />}>
      <Overview />
    </Suspense>
  );
}
