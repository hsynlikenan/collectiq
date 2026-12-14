"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, FilePlus2, UserPlus, Users, Wallet } from "lucide-react";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { DataState } from "@/components/dashboard/data-state";
import { InvoiceTable } from "@/components/dashboard/invoice-table";
import { ReminderAssistant } from "@/components/dashboard/reminder-assistant";
import { useLanguage } from "@/components/language-provider";
import {
  computeKpis,
  daysOverdue,
  overdueInvoices,
  reminderCandidates,
  todayISO,
  totalsList,
  type Totals,
} from "@/lib/receivables";
import { useReceivables } from "@/lib/use-receivables";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Overview() {
  const { t, locale } = useLanguage();
  const { customers, invoices, loading, error, reload } = useReceivables();
  const k = t.dashboard.kpi;

  if (loading || error) {
    return (
      <>
        <PageHeader title={t.dashboard.title} subtitle={t.dashboard.subtitle} />
        <DataState error={error} onRetry={reload} />
      </>
    );
  }

  const today = todayISO();
  const kpis = computeKpis(invoices, customers, today);
  const overdue = overdueInvoices(invoices, today);
  const activeInvoices = invoices.filter((inv) => !inv.customer?.is_archived);
  const hasCustomers = customers.some((c) => !c.is_archived);
  const isEmpty = !hasCustomers || activeInvoices.length === 0;

  const money = (totals: Totals) =>
    totalsList(totals).map(({ currency, amount }) => formatCurrency(amount, locale, currency));

  const cards = [
    { label: k.outstanding, values: money(kpis.outstanding.totals), hint: `${kpis.outstanding.count} ${k.outstandingHint}`, icon: Wallet, tint: "bg-brand-500/10 text-brand-600" },
    { label: k.overdue, values: money(kpis.overdue.totals), hint: `${kpis.overdue.count} ${k.overdueHint}`, icon: AlertTriangle, tint: "bg-red-500/10 text-red-600" },
    { label: k.paid, values: money(kpis.paid.totals), hint: `${kpis.paid.count} ${k.paidHint}`, icon: CheckCircle2, tint: "bg-emerald-500/10 text-emerald-600" },
    { label: k.customers, values: [String(kpis.activeCustomerCount)], hint: k.customersHint, icon: Users, tint: "bg-navy-900/10 text-navy-800" },
  ];

  return (
    <>
      <PageHeader title={t.dashboard.title} subtitle={t.dashboard.subtitle} />

      {isEmpty && (
        <Card className="mb-6 overflow-hidden border-navy-900/10 bg-gradient-to-br from-navy-950 to-navy-800 py-0 text-white">
          <CardContent className="flex flex-col gap-5 px-6 py-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-semibold">{t.dashboard.emptyTitle}</h2>
              <p className="mt-1 max-w-xl text-sm text-white/70">{t.dashboard.emptyDesc}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/dashboard/customers?new=1"
                className={cn(buttonVariants({ size: "lg" }), "h-10 gap-2 bg-white text-navy-950 hover:bg-white/90")}
              >
                <UserPlus className="size-4" />
                {t.dashboard.addFirstCustomer}
              </Link>
              <Link
                href="/dashboard/invoices?new=1"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-10 gap-2 border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white",
                )}
              >
                <FilePlus2 className="size-4" />
                {t.dashboard.createInvoice}
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, values, hint, icon: Icon, tint }) => (
          <Card key={label} className="gap-3 py-5">
            <CardContent className="px-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{label}</span>
                <span className={cn("grid size-8 place-items-center rounded-lg", tint)}>
                  <Icon className="size-4" />
                </span>
              </div>
              <div className="mt-3 space-y-0.5">
                {values.map((v, i) => (
                  <div
                    key={v}
                    className={cn(
                      "font-semibold tracking-tight text-navy-950 tabular-nums",
                      i === 0 ? "text-2xl" : "text-base text-navy-800",
                    )}
                  >
                    {v}
                  </div>
                ))}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="gap-0 py-0 xl:col-span-2">
          <CardHeader className="border-b py-5">
            <CardTitle>{t.dashboard.recentInvoices}</CardTitle>
            <CardDescription>{t.dashboard.recentInvoicesDesc}</CardDescription>
            <CardAction>
              <Link href="/dashboard/invoices" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1")}>
                {t.common.viewAll}
                <ArrowRight className="size-3.5" />
              </Link>
            </CardAction>
          </CardHeader>
          {activeInvoices.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">{t.dashboard.noInvoices}</p>
          ) : (
            <InvoiceTable rows={activeInvoices.slice(0, 6)} showIssueDate={false} />
          )}
        </Card>

        <Card className="gap-0 py-0">
          <CardHeader className="border-b py-5">
            <CardTitle>{t.dashboard.overdueTitle}</CardTitle>
            <CardDescription>{t.dashboard.overdueDesc}</CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            {overdue.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">{t.dashboard.noOverdue}</p>
            ) : (
              <ul className="divide-y">
                {overdue.slice(0, 8).map((inv) => {
                  const days = daysOverdue(inv, today);
                  return (
                    <li key={inv.id} className="flex items-center gap-3 px-5 py-3.5">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-navy-950">{inv.customer?.company_name ?? "—"}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono">{inv.invoice_number}</span>
                          <span className={cn("font-medium", days > 30 ? "text-red-600" : "text-amber-600")}>
                            {days} {t.dashboard.daysOverdue}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold tabular-nums">
                          {formatCurrency(inv.amount, locale, inv.currency)}
                        </div>
                        <Link
                          href={`/dashboard/assistant?invoice=${inv.id}`}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          {t.dashboard.remind}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <ReminderAssistant
          onReminded={reload}
        className="mt-6"
        candidates={reminderCandidates(invoices, today)}
        initialInvoiceId={overdue[0]?.id}
      />
    </>
  );
}
