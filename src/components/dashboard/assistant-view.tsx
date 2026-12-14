"use client";

import { Lightbulb } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { ReminderAssistant } from "@/components/dashboard/reminder-assistant";
import { DataState } from "@/components/dashboard/data-state";
import { useLanguage } from "@/components/language-provider";
import { reminderCandidates } from "@/lib/receivables";
import { useReceivables } from "@/lib/use-receivables";

export function AssistantView({ initialInvoiceId }: { initialInvoiceId?: string }) {
  const { t } = useLanguage();
  const { invoices, loading, error, reload } = useReceivables();
  return (
    <>
      <PageHeader title={t.sidebar.assistant} subtitle={t.assistant.pageSubtitle} />
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        {loading || error ? (
          <DataState error={error} onRetry={reload} />
        ) : (
          <ReminderAssistant
          onReminded={reload}
            candidates={reminderCandidates(invoices)}
            initialInvoiceId={initialInvoiceId}
            compact={false}
          />
        )}
        <Card size="sm" className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="size-4 text-amber-500" />
              {t.assistant.tipsTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm text-muted-foreground">
              {t.assistant.tips.map((tip) => (
                <li key={tip} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand-500" />
                  {tip}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
