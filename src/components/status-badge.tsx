"use client";

import { useLanguage } from "@/components/language-provider";
import type { InvoiceStatus } from "@/lib/receivables";
import { cn } from "@/lib/utils";

const styles: Record<InvoiceStatus, string> = {
  paid: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/15",
  overdue: "bg-red-50 text-red-700 ring-red-600/15",
  draft: "bg-slate-100 text-slate-600 ring-slate-500/15",
};

const dots: Record<InvoiceStatus, string> = {
  paid: "bg-emerald-500",
  pending: "bg-amber-500",
  overdue: "bg-red-500",
  draft: "bg-slate-400",
};

export function StatusBadge({ status }: { status: InvoiceStatus }) {
  const { t } = useLanguage();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        styles[status],
      )}
    >
      <span className={cn("size-1.5 rounded-full", dots[status])} />
      {t.status[status]}
    </span>
  );
}
