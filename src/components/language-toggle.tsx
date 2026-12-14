"use client";

import { useLanguage } from "@/components/language-provider";
import { LOCALES } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function LanguageToggle({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const { locale, setLocale, t } = useLanguage();
  return (
    <div
      role="group"
      aria-label={t.common.language}
      className={cn(
        "inline-flex items-center rounded-lg p-0.5 text-xs font-medium",
        inverted ? "bg-white/10 ring-1 ring-white/10" : "bg-muted ring-1 ring-border",
        className,
      )}
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLocale(l)}
          aria-pressed={locale === l}
          className={cn(
            "rounded-md px-2 py-1 uppercase transition-colors",
            locale === l
              ? inverted
                ? "bg-white text-navy-900 shadow-sm"
                : "bg-background text-foreground shadow-sm"
              : inverted
                ? "text-white/60 hover:text-white"
                : "text-muted-foreground hover:text-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
