"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, BellRing, Check, Copy, FileText, Mail, MailCheck, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SegmentedControl } from "@/components/segmented-control";
import { useLanguage } from "@/components/language-provider";
import { todayISO, type InvoiceRow } from "@/lib/receivables";
import { markInvoiceReminded } from "@/lib/data";
import { formatTimestampDate } from "@/lib/format";
import { buildReminderFacts, type ReminderFacts } from "@/lib/reminder-facts";
import { generateReminder, type Tone } from "@/lib/reminder-templates";
import type { Dictionary, Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const MAX_NOTE = 300;

type ErrorCode = keyof Dictionary["assistant"]["errors"];
type Draft = { subject: string; body: string; source: "ai" | "fallback"; needsReview?: boolean };
type ApiResult =
  | { ok: true; subject: string; body: string; warnings: string[] }
  | { ok: false; error: ErrorCode; detail?: string; facts?: ReminderFacts };

const KNOWN_ERRORS: ErrorCode[] = [
  "invalid_request",
  "unauthorized",
  "not_found",
  "not_payable",
  "not_configured",
  "rate_limited",
  "generation_failed",
  "network",
  "timeout",
];
/** Hard client-side cap so the UI can never stay in the "Generating…" state. */
const REQUEST_TIMEOUT_MS = 30_000;
/** Errors where a local template would not help (bad session, invoice gone or already paid). */
const NO_FALLBACK: ErrorCode[] = ["unauthorized", "not_found", "not_payable"];

/** The later of two ISO timestamps (either may be missing). */
function latestTimestamp(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b) > Date.parse(a) ? b : a;
}

async function requestDraft(
  payload: { invoiceId: string; tone: Tone; language: Locale; customContext?: string },
  signal: AbortSignal,
): Promise<ApiResult> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const timedOut = (): ApiResult => ({
    ok: false,
    error: "timeout",
    detail: `Request timed out after ${REQUEST_TIMEOUT_MS / 1000} s.`,
  });
  let res: Response;
  try {
    res = await fetch("/api/reminders/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      signal: AbortSignal.any([signal, timeout]),
    });
  } catch (err) {
    // Only a user/unmount cancel is rethrown; a timeout becomes a normal error result.
    if (signal.aborted) throw err;
    if (timeout.aborted) return timedOut();
    return { ok: false, error: "network", detail: err instanceof Error ? err.message : undefined };
  }
  const data: Record<string, unknown> = await res.json().catch(() => ({}));
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  if (timeout.aborted) return timedOut();
  if (res.ok && typeof data.subject === "string" && typeof data.body === "string") {
    const warnings = Array.isArray(data.warnings) ? data.warnings.filter((w): w is string => typeof w === "string") : [];
    return { ok: true, subject: data.subject, body: data.body, warnings };
  }
  const code = KNOWN_ERRORS.includes(data.error as ErrorCode) ? (data.error as ErrorCode) : "generation_failed";
  const detail = typeof data.detail === "string" && data.detail ? data.detail : `HTTP ${res.status} ${res.statusText}`.trim();
  return { ok: false, error: code, detail, facts: data.facts as ReminderFacts | undefined };
}

export function ReminderAssistant({
  candidates,
  initialInvoiceId,
  compact = false,
  className,
  onReminded,
}: {
  /** Unpaid (pending or overdue) invoices, already computed deterministically. */
  candidates: InvoiceRow[];
  initialInvoiceId?: string;
  compact?: boolean;
  className?: string;
  /** Called after a reminder was recorded, so the parent can reload invoice data. */
  onReminded?: () => void;
}) {
  const { t, locale } = useLanguage();
  const [pickedId, setInvoiceId] = useState<string | null>(null);
  // Resolve the selection during render so it stays valid as live data changes.
  const invoiceId =
    (pickedId && candidates.some((i) => i.id === pickedId) && pickedId) ||
    (initialInvoiceId && candidates.some((i) => i.id === initialInvoiceId) && initialInvoiceId) ||
    candidates[0]?.id ||
    null;
  const [draftLocale, setDraftLocale] = useState<Locale>(locale);
  // Follow the UI language by default (it is restored from storage after mount);
  // a manual choice sticks until the UI language changes again.
  const [syncedLocale, setSyncedLocale] = useState<Locale>(locale);
  const [tone, setTone] = useState<Tone>("friendly");
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<{ code: ErrorCode; detail?: string; facts?: ReminderFacts } | null>(null);
  const [variant, setVariant] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  // Email handoff + tracking: the email app is external, so "sent" is confirmed by the user.
  const [emailOpened, setEmailOpened] = useState(false);
  const [markState, setMarkState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  // Optimistic timestamp shown until the reloaded invoice data catches up.
  const [recorded, setRecorded] = useState<{ id: string; at: string } | null>(null);
  if (locale !== syncedLocale) {
    setSyncedLocale(locale);
    setDraftLocale(locale);
    setDraft(null);
    setError(null);
    setGenerating(false);
    setVariant(0);
    setCopied(false);
    setEmailOpened(false);
    setMarkState("idle");
  }

  // Responses for an invoice/language/tone that is no longer selected are ignored.
  const requestKey = `${invoiceId}|${draftLocale}|${tone}`;
  const latestKey = useRef(requestKey);
  const controller = useRef<AbortController | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    latestKey.current = requestKey;
  }, [requestKey]);
  useEffect(
    () => () => {
      controller.current?.abort();
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );

  const selectItems = useMemo(
    () =>
      candidates.map((inv) => ({
        value: inv.id,
        label: `${inv.invoice_number} — ${inv.customer?.company_name ?? "—"}`,
      })),
    [candidates],
  );
  const invoice = candidates.find((i) => i.id === invoiceId) ?? null;
  const invoiceLabel = selectItems.find((i) => i.value === invoiceId)?.label ?? null;

  async function generate() {
    if (!invoice) return;
    const key = requestKey;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setGenerating(true);
    setError(null);
    setCopied(false);
    try {
      const result = await requestDraft(
        { invoiceId: invoice.id, tone, language: draftLocale, customContext: note.trim() || undefined },
        ctrl.signal,
      );
      if (ctrl.signal.aborted || latestKey.current !== key) return;
      if (result.ok) {
        setDraft({ subject: result.subject, body: result.body, source: "ai", needsReview: result.warnings.length > 0 });
      } else {
        setError({ code: result.error, detail: result.detail, facts: result.facts });
      }
    } catch {
      // Aborted: a newer request, a reset or unmount superseded this one.
    } finally {
      // Clear the spinner unless a newer request now owns it (also covers a
      // switched invoice/tone/language, whose stale result is ignored above).
      if (controller.current === ctrl) {
        controller.current = null;
        setGenerating(false);
      }
    }
  }

  /** Local template filled with the same deterministic facts (server-provided when available). */
  function applyFallback() {
    if (!invoice) return;
    const facts = error?.facts ?? buildReminderFacts(invoice, draftLocale, todayISO());
    const next = draft?.source === "fallback" ? variant + 1 : 0;
    const out = generateReminder(facts, draftLocale, tone, next);
    setDraft({ subject: out.subject, body: out.body, source: "fallback" });
    setVariant(next);
    setError(null);
    setCopied(false);
  }

  function resetDraft() {
    controller.current?.abort();
    setGenerating(false);
    setDraft(null);
    setError(null);
    setVariant(0);
    setCopied(false);
    setEmailOpened(false);
    setMarkState("idle");
  }

  const customerEmail = invoice?.customer?.email?.trim() ?? "";
  const lastRemindedAt = latestTimestamp(
    invoice?.last_reminded_at ?? null,
    recorded && recorded.id === invoice?.id ? recorded.at : null,
  );

  function openEmail() {
    if (!draft || !customerEmail) return;
    // Outlook (desktop and web) collapses bare LF in mailto bodies; CRLF keeps
    // every paragraph break. The subject must stay on a single line.
    const body = draft.body.replace(/\r\n|\r|\n/g, "\r\n");
    const subject = draft.subject.replace(/[\r\n]+/g, " ").trim();
    const href = `mailto:${encodeURIComponent(customerEmail)}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;
    window.location.href = href;
    setEmailOpened(true);
    if (markState !== "saving") setMarkState("idle");
  }

  async function markSent() {
    if (!invoice || markState === "saving") return;
    const id = invoice.id;
    setMarkState("saving");
    try {
      const at = await markInvoiceReminded(id);
      setRecorded({ id, at });
      // Ignore the result if the user already switched to another invoice.
      if (latestKey.current.startsWith(`${id}|`)) setMarkState("saved");
      onReminded?.();
    } catch {
      if (latestKey.current.startsWith(`${id}|`)) setMarkState("error");
    }
  }

  async function copy() {
    if (!draft) return;
    const text = `${t.assistant.subject}: ${draft.subject}\n\n${draft.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const editDraft = (patch: Partial<Pick<Draft, "subject" | "body">>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d));
    setCopied(false);
  };

  return (
    <Card className={cn("gap-0 py-0", className)}>
      <CardHeader className="border-b py-5">
        <div className="flex items-start gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-navy-800 text-white">
            <Sparkles className="size-4" />
          </div>
          <div>
            <CardTitle>{t.assistant.title}</CardTitle>
            <CardDescription className="mt-1">{t.assistant.subtitle}</CardDescription>
          </div>
        </div>
      </CardHeader>
      {candidates.length === 0 ? (
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          <Sparkles className="mx-auto mb-2 size-5 text-brand-500/60" />
          {t.assistant.noInvoices}
        </CardContent>
      ) : (
        <CardContent className={cn("grid gap-6 py-5", !compact && "lg:grid-cols-[minmax(0,340px)_1fr]")}>
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">{t.assistant.invoice}</label>
              <Select
                items={selectItems}
                value={invoiceId}
                onValueChange={(v) => {
                  if (v) {
                    setInvoiceId(v as string);
                    resetDraft();
                  }
                }}
              >
                <SelectTrigger className="w-full" aria-label={t.assistant.invoice}>
                  <SelectValue placeholder={t.assistant.selectInvoice}>
                    {/* Always render a formatted label, never the raw invoice id. */}
                    {() =>
                      invoiceLabel ?? (invoiceId ? t.common.loading : t.assistant.selectInvoice)
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {selectItems.map((item) => (
                    <SelectItem key={item.value} value={item.value} label={item.label}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <BellRing className="size-3" />
                {lastRemindedAt
                  ? `${t.assistant.lastReminded}: ${formatTimestampDate(lastRemindedAt, locale)}`
                  : t.assistant.neverReminded}
              </p>
            </div>
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">{t.assistant.language}</span>
              <SegmentedControl
                ariaLabel={t.assistant.language}
                value={draftLocale}
                onChange={(v) => {
                  setDraftLocale(v);
                  resetDraft();
                }}
                options={[
                  { value: "tr", label: "Türkçe" },
                  { value: "en", label: "English" },
                ]}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground">{t.assistant.tone}</span>
              <SegmentedControl
                ariaLabel={t.assistant.tone}
                value={tone}
                onChange={(v) => {
                  setTone(v);
                  resetDraft();
                }}
                options={[
                  { value: "friendly", label: t.assistant.tones.friendly },
                  { value: "firm", label: t.assistant.tones.firm },
                  { value: "final", label: t.assistant.tones.final },
                ]}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="reminder-note" className="text-xs font-medium text-muted-foreground">
                  {t.assistant.note}
                </label>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {note.length}/{MAX_NOTE}
                </span>
              </div>
              <Textarea
                id="reminder-note"
                value={note}
                maxLength={MAX_NOTE}
                rows={3}
                onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE))}
                placeholder={t.assistant.notePlaceholder}
                className="min-h-20 resize-none"
              />
            </div>
            <Button
              onClick={generate}
              disabled={generating || !invoiceId}
              size="lg"
              className="h-10 w-full gap-2 bg-navy-900 text-white hover:bg-navy-800"
            >
              {generating ? (
                <RefreshCw className="size-4 animate-spin" />
              ) : draft?.source === "ai" ? (
                <RefreshCw className="size-4" />
              ) : (
                <Wand2 className="size-4" />
              )}
              {generating ? t.assistant.generating : draft?.source === "ai" ? t.assistant.regenerate : t.assistant.generate}
            </Button>
          </div>

          <div className="flex min-h-72 flex-col rounded-xl border bg-navy-50/50">
            <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
              <span className="text-xs font-medium text-muted-foreground">{t.assistant.draftLabel}</span>
              <div className="flex items-center gap-1">
                {draft?.source === "fallback" && !generating && (
                  <Button variant="ghost" size="sm" onClick={applyFallback} className="gap-1.5">
                    <RefreshCw className="size-3.5" />
                    {t.assistant.regenerate}
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={copy} disabled={!draft || generating} className="gap-1.5">
                  {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                  {copied ? t.assistant.copied : t.assistant.copy}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={openEmail}
                  disabled={!draft || generating || !customerEmail}
                  title={draft && !customerEmail ? t.assistant.noEmail : undefined}
                  className="gap-1.5"
                >
                  <Mail className="size-3.5" />
                  {t.assistant.openEmail}
                </Button>
              </div>
            </div>
            <div className="flex flex-1 flex-col gap-3 p-4" aria-live="polite" aria-busy={generating}>
              {error && !generating && (
                <div
                  role="alert"
                  className="flex flex-col gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0 space-y-1">
                      <p>{t.assistant.errors[error.code]}</p>
                      {error.detail && (
                        <p className="break-words font-mono text-xs text-amber-800/90">{error.detail}</p>
                      )}
                    </div>
                  </div>
                  {!NO_FALLBACK.includes(error.code) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={applyFallback}
                      className="shrink-0 gap-1.5 border-amber-300 bg-white"
                    >
                      <FileText className="size-3.5" />
                      {t.assistant.useFallback}
                    </Button>
                  )}
                </div>
              )}
              {generating ? (
                <div className="space-y-3">
                  {[70, 100, 92, 85, 60].map((w, i) => (
                    <div key={i} className="h-3 animate-pulse rounded bg-navy-100" style={{ width: `${w}%` }} />
                  ))}
                </div>
              ) : draft ? (
                <div className="flex flex-1 flex-col gap-3 text-sm">
                  <div className="space-y-1.5">
                    <label htmlFor="reminder-subject" className="text-xs font-medium text-muted-foreground">
                      {t.assistant.subject}
                    </label>
                    <Input
                      id="reminder-subject"
                      value={draft.subject}
                      onChange={(e) => editDraft({ subject: e.target.value })}
                      className="bg-white font-medium text-navy-950"
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5">
                    <label htmlFor="reminder-body" className="text-xs font-medium text-muted-foreground">
                      {t.assistant.body}
                    </label>
                    <Textarea
                      id="reminder-body"
                      value={draft.body}
                      onChange={(e) => editDraft({ body: e.target.value })}
                      className="min-h-56 flex-1 bg-white leading-relaxed"
                    />
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {draft.source === "ai" ? <Sparkles className="size-3.5" /> : <FileText className="size-3.5" />}
                    {draft.source === "ai" ? t.assistant.aiNotice : t.assistant.fallbackNotice}
                  </p>
                  {draft.source === "ai" && draft.needsReview && (
                    <p className="flex items-center gap-1.5 text-xs text-amber-700">
                      <AlertTriangle className="size-3.5 shrink-0" />
                      {t.assistant.verifyNotice}
                    </p>
                  )}
                  {!customerEmail && (
                    <p className="flex items-center gap-1.5 text-xs text-amber-700">
                      <AlertTriangle className="size-3.5 shrink-0" />
                      {t.assistant.noEmail}
                    </p>
                  )}
                  <div
                    className={cn(
                      "flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between",
                      emailOpened && markState !== "saved" ? "border-brand-500/40 bg-white" : "bg-white/60",
                    )}
                  >
                    <p
                      className={cn(
                        "text-xs",
                        markState === "error"
                          ? "text-red-700"
                          : markState === "saved"
                            ? "text-emerald-700"
                            : "text-muted-foreground",
                      )}
                      role={markState === "error" ? "alert" : undefined}
                    >
                      {markState === "error"
                        ? t.assistant.markFailed
                        : markState === "saved"
                          ? t.assistant.markedSent
                          : t.assistant.markPrompt}
                    </p>
                    <Button
                      size="sm"
                      variant={emailOpened && markState !== "saved" ? "default" : "outline"}
                      onClick={markSent}
                      disabled={markState === "saving" || markState === "saved"}
                      className={cn(
                        "shrink-0 gap-1.5",
                        emailOpened && markState !== "saved" && "bg-navy-900 text-white hover:bg-navy-800",
                      )}
                    >
                      {markState === "saving" ? (
                        <RefreshCw className="size-3.5 animate-spin" />
                      ) : markState === "saved" ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <MailCheck className="size-3.5" />
                      )}
                      {markState === "saving"
                        ? t.assistant.marking
                        : markState === "saved"
                          ? t.assistant.markedSent
                          : t.assistant.markSent}
                    </Button>
                  </div>
                </div>
              ) : (
                !error && (
                  <div className="grid h-full min-h-48 flex-1 place-items-center text-center text-sm text-muted-foreground">
                    <div>
                      <Sparkles className="mx-auto mb-2 size-5 text-brand-500/60" />
                      {t.assistant.placeholder}
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
