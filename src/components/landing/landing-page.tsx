"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BellRing,
  Check,
  FileText,
  Languages,
  LineChart,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { LanguageToggle } from "@/components/language-toggle";
import { useLanguage } from "@/components/language-provider";
import { StatusBadge } from "@/components/status-badge";
import { DemoBadge } from "@/components/demo-badge";
import { formatCurrency } from "@/lib/format";
import { getKpis, invoices, getCustomer } from "@/lib/demo-data";
import { cn } from "@/lib/utils";
import { useUser } from "@/components/auth/use-user";

const featureIcons = [FileText, Sparkles, BellRing, Languages, LineChart, ShieldCheck];

export function LandingPage() {
  const { user } = useUser();
  const signedIn = Boolean(user);
  const ctaHref = signedIn ? "/dashboard" : "/signup";
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader signedIn={signedIn} />
      <main className="flex-1">
        <Hero ctaHref={ctaHref} />
        <Features />
        <HowItWorks />
        <Pricing ctaHref={ctaHref} />
        <FinalCta ctaHref={ctaHref} />
      </main>
      <SiteFooter />
    </div>
  );
}

function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const links = [
    { href: "#features", label: t.nav.features },
    { href: "#how-it-works", label: t.nav.howItWorks },
    { href: "#pricing", label: t.nav.pricing },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-950/85 backdrop-blur supports-[backdrop-filter]:bg-navy-950/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo inverted />
        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-sm text-white/70 transition-colors hover:text-white">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          <LanguageToggle inverted />
          {signedIn ? (
            <Link
              href="/dashboard"
              className={cn(buttonVariants({ size: "lg" }), "gap-1.5 bg-white px-4 text-navy-900 hover:bg-white/90")}
            >
              {t.auth.dashboard}
              <ArrowRight className="size-4" />
            </Link>
          ) : (
            <>
              <Link href="/login" className="text-sm text-white/70 transition-colors hover:text-white">
                {t.nav.signIn}
              </Link>
              <Link
                href="/signup"
                className={cn(buttonVariants({ size: "lg" }), "bg-white px-4 text-navy-900 hover:bg-white/90")}
              >
                {t.nav.getStarted}
              </Link>
            </>
          )}
        </div>
        <button
          type="button"
          className="grid size-9 place-items-center rounded-lg text-white/80 hover:bg-white/10 md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Menu"
          aria-expanded={open}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-white/10 px-4 pb-4 md:hidden">
          <nav className="flex flex-col py-2">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-2.5 text-sm text-white/80 hover:bg-white/5 hover:text-white"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center justify-between gap-3 pt-2">
            <LanguageToggle inverted />
            <div className="flex items-center gap-3">
              {!signedIn && (
                <Link href="/login" className="text-sm text-white/70 transition-colors hover:text-white">
                  {t.nav.signIn}
                </Link>
              )}
              <Link
                href={signedIn ? "/dashboard" : "/signup"}
                className={cn(buttonVariants({ size: "lg" }), "bg-white px-4 text-navy-900 hover:bg-white/90")}
              >
                {signedIn ? t.auth.dashboard : t.nav.getStarted}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function Hero({ ctaHref }: { ctaHref: string }) {
  const { t } = useLanguage();
  return (
    <section className="relative overflow-hidden bg-navy-950 text-white">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/25 blur-[120px]" />
      <div className="relative mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-28">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/80">
            <Sparkles className="size-3.5 text-brand-400" />
            {t.hero.badge}
          </span>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            {t.hero.title}{" "}
            <span className="bg-gradient-to-r from-brand-400 to-sky-300 bg-clip-text text-transparent">
              {t.hero.titleAccent}
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-pretty text-white/65 sm:text-lg">{t.hero.subtitle}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={ctaHref}
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 w-full gap-2 bg-brand-500 px-5 text-white shadow-lg shadow-brand-500/25 hover:bg-brand-600 sm:w-auto",
              )}
            >
              {t.hero.primaryCta}
              <ArrowRight className="size-4" />
            </Link>
            <a
              href="#how-it-works"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 w-full border-white/15 bg-white/5 px-5 text-white hover:bg-white/10 hover:text-white sm:w-auto",
              )}
            >
              {t.hero.secondaryCta}
            </a>
          </div>
          <p className="mt-4 text-xs text-white/45">{t.hero.note}</p>
        </div>
        <HeroPreview />
        <div className="mx-auto mt-14 grid max-w-3xl grid-cols-3 gap-4 border-t border-white/10 pt-8 text-center">
          {[
            ["%38", t.hero.stat1],
            ["%72", t.hero.stat2],
            ["2", t.hero.stat3],
          ].map(([value, label]) => (
            <div key={label}>
              <div className="text-2xl font-semibold sm:text-3xl">{value}</div>
              <div className="mt-1 text-xs text-white/50 sm:text-sm">{label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HeroPreview() {
  const { t, locale } = useLanguage();
  const kpis = getKpis();
  const rows = invoices.slice(1, 5);
  return (
    <div className="relative mx-auto mt-16 max-w-5xl">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-2 shadow-2xl shadow-black/40 backdrop-blur">
        <div className="overflow-hidden rounded-xl bg-background text-foreground">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-red-400/80" />
              <span className="size-2.5 rounded-full bg-amber-400/80" />
              <span className="size-2.5 rounded-full bg-emerald-400/80" />
            </div>
            <DemoBadge />
          </div>
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
            {[
              [t.dashboard.kpi.outstanding, kpis.outstanding.amount],
              [t.dashboard.kpi.overdue, kpis.overdue.amount],
              [t.dashboard.kpi.paid, kpis.paid.amount],
            ].map(([label, amount]) => (
              <div key={label} className="rounded-lg border p-3">
                <div className="text-[11px] text-muted-foreground">{label}</div>
                <div className="mt-1 text-sm font-semibold tabular-nums sm:text-base">
                  {formatCurrency(amount as number, locale)}
                </div>
              </div>
            ))}
            <div className="rounded-lg border p-3">
              <div className="text-[11px] text-muted-foreground">{t.dashboard.kpi.customers}</div>
              <div className="mt-1 text-sm font-semibold sm:text-base">{kpis.customers}</div>
            </div>
          </div>
          <div className="hidden border-t sm:block">
            {rows.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between border-b px-4 py-2.5 text-sm last:border-0">
                <span className="w-36 font-mono text-xs text-muted-foreground">{inv.number}</span>
                <span className="flex-1 truncate">{getCustomer(inv.customerId).name}</span>
                <span className="w-32 text-right font-medium tabular-nums">{formatCurrency(inv.amount, locale)}</span>
                <span className="flex w-28 justify-end">
                  <StatusBadge status={inv.status} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold text-brand-600">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance text-navy-950 sm:text-4xl">{title}</h2>
      {subtitle && <p className="mt-4 text-pretty text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function Features() {
  const { t } = useLanguage();
  return (
    <section id="features" className="scroll-mt-16 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow={t.features.eyebrow} title={t.features.title} subtitle={t.features.subtitle} />
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {t.features.items.map((f, i) => {
            const Icon = featureIcons[i];
            return (
              <div key={f.title} className="bg-background p-7 transition-colors hover:bg-navy-50/50">
                <div className="grid size-10 place-items-center rounded-lg bg-navy-900 text-white shadow-sm">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-5 font-semibold text-navy-950">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const { t } = useLanguage();
  return (
    <section id="how-it-works" className="scroll-mt-16 border-y bg-navy-50/60 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow={t.how.eyebrow} title={t.how.title} />
        <ol className="mt-14 grid gap-6 md:grid-cols-3">
          {t.how.steps.map((s, i) => (
            <li key={s.title} className="relative rounded-2xl border bg-background p-7 shadow-sm">
              <span className="font-mono text-sm font-semibold text-brand-600">0{i + 1}</span>
              <h3 className="mt-3 text-lg font-semibold text-navy-950">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Pricing({ ctaHref }: { ctaHref: string }) {
  const { t } = useLanguage();
  return (
    <section id="pricing" className="scroll-mt-16 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow={t.pricing.eyebrow} title={t.pricing.title} subtitle={t.pricing.subtitle} />
        <p className="mx-auto mt-6 max-w-2xl text-center text-sm font-medium text-pretty text-foreground/80">{t.pricing.note}</p>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {t.pricing.plans.map((plan, i) => {
            const featured = i === 1;
            return (
              <div
                key={plan.name}
                className={cn(
                  "relative flex flex-col rounded-2xl border p-7",
                  featured ? "border-navy-900 bg-navy-950 text-white shadow-xl shadow-navy-900/20 ring-2 ring-brand-500/60 ring-offset-2 ring-offset-background" : "bg-background shadow-sm",
                )}
              >
                {featured && (
                  <span className="absolute -top-3 left-7 rounded-full bg-brand-500 px-3 py-1 text-xs font-medium text-white">
                    {t.pricing.popular}
                  </span>
                )}
                <h3 className="font-semibold">{plan.name}</h3>
                <p className={cn("mt-1 text-sm", featured ? "text-white/60" : "text-muted-foreground")}>
                  {plan.description}
                </p>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold tracking-tight">{plan.price}</span>
                  <span className={cn("text-sm", featured ? "text-white/60" : "text-muted-foreground")}>
                    {t.pricing.perMonth}
                  </span>
                </div>
                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className={cn("mt-0.5 size-4 shrink-0", featured ? "text-brand-400" : "text-brand-600")} />
                      <span className={featured ? "text-white/85" : undefined}>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={ctaHref}
                  className={cn(
                    buttonVariants({ variant: featured ? "default" : "outline", size: "lg" }),
                    "mt-8 h-10 w-full",
                    featured && "bg-brand-500 text-white hover:bg-brand-600",
                  )}
                >
                  {t.pricing.cta}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function FinalCta({ ctaHref }: { ctaHref: string }) {
  const { t } = useLanguage();
  return (
    <section className="px-4 pb-24 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-navy-950 px-6 py-16 text-center text-white sm:px-16">
        <div className="pointer-events-none absolute -bottom-32 left-1/2 h-72 w-[700px] -translate-x-1/2 rounded-full bg-brand-500/30 blur-[100px]" />
        <div className="relative">
          <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t.cta.title}</h2>
          <p className="mx-auto mt-4 max-w-xl text-white/65">{t.cta.subtitle}</p>
          <Link
            href={ctaHref}
            className={cn(
              buttonVariants({ size: "lg" }),
              "mt-8 h-11 gap-2 bg-white px-5 text-navy-900 hover:bg-white/90",
            )}
          >
            {t.cta.button}
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  const { t } = useLanguage();
  const columns = [
    {
      title: t.footer.product,
      links: [
        { label: t.nav.features, href: "#features" },
        { label: t.nav.howItWorks, href: "#how-it-works" },
        { label: t.nav.pricing, href: "#pricing" },
      ],
    },
    {
      title: t.footer.company,
      links: [
        { label: t.footer.about, href: "#" },
        { label: t.footer.contact, href: "#" },
      ],
    },
    {
      title: t.footer.legal,
      links: [
        { label: t.footer.privacy, href: "#" },
        { label: t.footer.terms, href: "#" },
      ],
    },
  ];
  return (
    <footer className="border-t bg-navy-950 text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-5">
        <div className="md:col-span-2">
          <Logo inverted />
          <p className="mt-4 max-w-xs text-sm text-white/55">{t.footer.tagline}</p>
          <LanguageToggle inverted className="mt-6" />
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h4 className="text-sm font-semibold">{col.title}</h4>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((l) => (
                <li key={l.label}>
                  <a href={l.href} className="text-sm text-white/55 transition-colors hover:text-white">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>
            © 2026 CollectIQ. {t.footer.rights}
          </span>
          <span>{t.footer.demoNotice}</span>
        </div>
      </div>
    </footer>
  );
}
