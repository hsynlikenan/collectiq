"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";

/** Loading / error placeholder shared by the live dashboard pages. */
export function DataState({ error, onRetry }: { error?: string | null; onRetry?: () => void }) {
  const { t } = useLanguage();
  if (error) {
    return (
      <div className="grid place-items-center rounded-xl border border-red-200 bg-red-50/60 px-6 py-12 text-center">
        <AlertCircle className="mb-2 size-6 text-red-500" />
        <p className="font-medium text-navy-950">{t.common.loadError}</p>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">{error}</p>
        {onRetry && (
          <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
            {t.common.retry}
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="grid place-items-center rounded-xl border bg-white px-6 py-16 text-sm text-muted-foreground">
      <span className="flex items-center gap-2">
        <Loader2 className="size-4 animate-spin" />
        {t.common.loading}
      </span>
    </div>
  );
}
