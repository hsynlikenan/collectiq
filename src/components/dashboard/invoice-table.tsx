"use client";

import type { ReactNode } from "react";
import { BellRing } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { useLanguage } from "@/components/language-provider";
import { effectiveStatus, todayISO, type InvoiceRow } from "@/lib/receivables";
import { formatCurrency, formatDate, formatTimestampDate } from "@/lib/format";

export function InvoiceTable({
  rows,
  showIssueDate = true,
  actions,
}: {
  rows: InvoiceRow[];
  showIssueDate?: boolean;
  /** Optional per-row actions, rendered in a trailing column. */
  actions?: (invoice: InvoiceRow) => ReactNode;
}) {
  const { t, locale } = useLanguage();
  const c = t.invoices.columns;
  const today = todayISO();
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="pl-6">{c.number}</TableHead>
          <TableHead>{c.customer}</TableHead>
          <TableHead className="text-right">{c.amount}</TableHead>
          {showIssueDate && <TableHead className="hidden md:table-cell">{c.issueDate}</TableHead>}
          <TableHead className="hidden sm:table-cell">{c.dueDate}</TableHead>
          <TableHead className={actions ? undefined : "pr-6"}>{c.status}</TableHead>
          {actions && (
            <TableHead className="w-12 pr-4">
              <span className="sr-only">{t.common.actions}</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((inv) => (
          <TableRow key={inv.id}>
            <TableCell className="pl-6 font-mono text-xs text-muted-foreground">{inv.invoice_number}</TableCell>
            <TableCell>
              <div className="font-medium text-navy-950">{inv.customer?.company_name ?? "—"}</div>
              <div className="text-xs text-muted-foreground">{inv.customer?.contact_name}</div>
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {formatCurrency(inv.amount, locale, inv.currency)}
            </TableCell>
            {showIssueDate && (
              <TableCell className="hidden text-muted-foreground md:table-cell">{formatDate(inv.issue_date, locale)}</TableCell>
            )}
            <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDate(inv.due_date, locale)}</TableCell>
            <TableCell className={actions ? undefined : "pr-6"}>
              <div className="flex flex-col items-start gap-1">
                <StatusBadge status={effectiveStatus(inv, today)} />
                {inv.last_reminded_at && inv.status !== "paid" && (
                  <span
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-navy-50 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                    title={t.assistant.lastReminded}
                  >
                    <BellRing className="size-2.5" />
                    {t.assistant.lastReminded} · {formatTimestampDate(inv.last_reminded_at, locale)}
                  </span>
                )}
              </div>
            </TableCell>
            {actions && <TableCell className="pr-4 text-right">{actions(inv)}</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
