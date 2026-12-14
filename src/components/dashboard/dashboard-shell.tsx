"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, FileText, LayoutDashboard, Loader2, LogOut, Menu, Settings, Sparkles, Users } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "@/components/logo";
import { LanguageToggle } from "@/components/language-toggle";
import { DemoBadge } from "@/components/demo-badge";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/components/auth/use-user";

function useSignOut() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function signOut() {
    setPending(true);
    try {
      await createClient().auth.signOut();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }
  return { signOut, pending };
}

function LogoutButton({ className, iconOnly = false }: { className?: string; iconOnly?: boolean }) {
  const { t } = useLanguage();
  const { signOut, pending } = useSignOut();
  const label = pending ? t.auth.loggingOut : t.auth.logout;
  return (
    <button
      type="button"
      onClick={signOut}
      disabled={pending}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-60",
        className,
      )}
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const { user } = useUser();
  const email = user?.email ?? null;
  const initials = email ? email.replace(/[^a-z0-9]/gi, "").slice(0, 2) || "U" : "…";
  const items = [
    { href: "/dashboard", label: t.sidebar.overview, icon: LayoutDashboard },
    { href: "/dashboard/invoices", label: t.sidebar.invoices, icon: FileText },
    { href: "/dashboard/customers", label: t.sidebar.customers, icon: Users },
    { href: "/dashboard/assistant", label: t.sidebar.assistant, icon: Sparkles },
  ];
  const soon = [
    { label: t.sidebar.settings, icon: Settings },
  ];

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center px-5">
        <Logo inverted href="/dashboard" />
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-sidebar-accent font-medium text-white"
                  : "text-white/60 hover:bg-sidebar-accent/60 hover:text-white",
              )}
            >
              <Icon className={cn("size-4", active && "text-brand-400")} />
              {label}
            </Link>
          );
        })}
        <div className="my-4 h-px bg-sidebar-border" />
        {soon.map(({ label, icon: Icon }) => (
          <div
            key={label}
            aria-disabled="true"
            className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/35"
          >
            <Icon className="size-4" />
            <span className="flex-1">{label}</span>
            <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] uppercase tracking-wide">
              {t.sidebar.soon}
            </span>
          </div>
        ))}
      </nav>
      <div className="space-y-3 border-t border-sidebar-border p-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2 text-xs text-white/50 transition-colors hover:text-white"
        >
          <ArrowLeft className="size-3.5" />
          {t.common.backToSite}
        </Link>
        <div className="rounded-lg bg-white/5 p-3">
          <div className="flex items-center gap-3">
            <div className="grid size-8 shrink-0 place-items-center rounded-md bg-brand-500 text-xs font-semibold uppercase text-white">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs text-white/50">{t.auth.signedInAs}</div>
              <div className="truncate text-sm font-medium text-white" title={email ?? undefined}>
                {email ?? "…"}
              </div>
            </div>
          </div>
          <LogoutButton className="mt-3 h-8 w-full justify-center border border-white/10 text-white/80 hover:bg-white/10 hover:text-white" />
        </div>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen bg-navy-50/40">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarNav />
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 border-none p-0 sm:max-w-64">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarNav onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="grid size-9 place-items-center rounded-lg text-foreground/70 hover:bg-muted lg:hidden"
            aria-label="Menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="lg:hidden">
            <Logo href="/dashboard" />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <DemoBadge label="demoData" className="hidden sm:inline-flex" />
            <LanguageToggle />
            <LogoutButton className="h-9 px-3 text-foreground/70 hover:bg-muted hover:text-foreground" iconOnly />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-navy-950">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
