"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { LanguageToggle } from "@/components/language-toggle";
import { useLanguage } from "@/components/language-provider";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-navy-950 text-white">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand-500/25 blur-[120px]" />

      <header className="relative mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo inverted />
        <LanguageToggle inverted />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <div className="rounded-2xl bg-white p-6 text-navy-950 shadow-2xl shadow-black/40 ring-1 ring-white/10 sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-navy-500">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-6 text-center text-sm text-white/65">{footer}</div>}
        </div>
      </main>

      <footer className="relative pb-6 text-center text-xs text-white/40">{t.auth.tagline}</footer>
    </div>
  );
}

export function AuthField({
  id,
  label,
  hint,
  aside,
  ...props
}: React.ComponentProps<"input"> & { id: string; label: string; hint?: string; aside?: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-navy-900">
          {label}
        </label>
        {aside}
      </div>
      <Input id={id} name={id} className="h-10 bg-white px-3 text-navy-950" {...props} />
      {hint && <p className="text-xs text-navy-500">{hint}</p>}
    </div>
  );
}

export function AuthAlert({ kind, children }: { kind: "error" | "success"; children: React.ReactNode }) {
  const Icon = kind === "error" ? AlertCircle : CheckCircle2;
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
        kind === "error"
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-800",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

export const authSubmitClass =
  "h-10 w-full bg-brand-500 text-white shadow-lg shadow-brand-500/25 hover:bg-brand-600 disabled:opacity-60";
export const authLinkClass = "font-medium text-brand-600 hover:text-brand-500 hover:underline";
export const authFooterLinkClass = "font-medium text-white hover:underline";
