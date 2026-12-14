"use client";

import { FlaskConical } from "lucide-react";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/utils";

export function DemoBadge({ className, label }: { className?: string; label?: "demo" | "demoData" }) {
  const { t } = useLanguage();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-brand-500/10 px-2 py-0.5 text-[11px] font-medium text-brand-600 ring-1 ring-inset ring-brand-500/20 whitespace-nowrap",
        className,
      )}
    >
      <FlaskConical className="size-3" />
      {label === "demo" ? t.common.demo : t.common.demoData}
    </span>
  );
}
