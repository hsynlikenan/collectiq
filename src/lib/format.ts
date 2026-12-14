import type { Locale } from "@/lib/i18n";

const intlLocale = (locale: Locale) => (locale === "tr" ? "tr-TR" : "en-US");

export function formatCurrency(amount: number, locale: Locale, currency = "TRY") {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

/** Calendar date of a full timestamp (e.g. `last_reminded_at`) in the viewer's local time zone. */
export function formatTimestampDate(iso: string, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

/**
 * Exact money string for customer-facing text (reminder emails): keeps the
 * currency's minor units (e.g. "₺12.450,50") instead of rounding to whole units.
 */
export function formatAmountExact(amount: number, locale: Locale, currency = "TRY") {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Today's calendar date (YYYY-MM-DD) in an IANA time zone; falls back to UTC. */
export function todayInTimeZone(timeZone?: string, now: Date = new Date()): string {
  const make = (tz: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  if (timeZone) {
    try {
      return make(timeZone);
    } catch {
      // Invalid zone name — fall through to UTC.
    }
  }
  return make("UTC");
}
