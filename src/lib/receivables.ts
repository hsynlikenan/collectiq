/**
 * Deterministic receivables logic.
 *
 * Overdue status, days overdue and every receivables total are calculated
 * here with plain TypeScript — never by an AI model. All helpers are pure:
 * pass the same rows and the same `today` and you get the same answer.
 */

/** Status values that can be stored in `public.invoices.status`. */
export type StoredInvoiceStatus = "draft" | "pending" | "paid" | "overdue";
/** Status shown in the UI after applying the due-date rule. */
export type InvoiceStatus = "paid" | "pending" | "overdue" | "draft";
export type Currency = "TRY" | "USD" | "EUR";

export const CURRENCIES: Currency[] = ["TRY", "USD", "EUR"];
/** Statuses a user may pick in the invoice form ("overdue" is derived, never chosen). */
export const EDITABLE_STATUSES: StoredInvoiceStatus[] = ["draft", "pending", "paid"];
export const DISPLAY_STATUSES: InvoiceStatus[] = ["paid", "pending", "overdue", "draft"];

export type CustomerRow = {
  id: string;
  user_id: string;
  company_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  notes: string | null;
  is_archived: boolean;
  created_at: string;
};

export type InvoiceRow = {
  id: string;
  user_id: string;
  customer_id: string;
  invoice_number: string;
  amount: number;
  currency: Currency;
  issue_date: string; // YYYY-MM-DD
  due_date: string; // YYYY-MM-DD
  status: StoredInvoiceStatus;
  notes: string | null;
  is_archived: boolean;
  created_at: string;
  /** When a reminder was last marked as sent (ISO timestamp); absent until the migration is applied. */
  last_reminded_at?: string | null;
  customer: Pick<CustomerRow, "id" | "company_name" | "contact_name" | "email" | "is_archived"> | null;
};

const DAY_MS = 86_400_000;

/** Today's calendar date in the user's local timezone, as YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toUTCDay(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

type StatusInput = Pick<InvoiceRow, "status" | "due_date">;

/**
 * A pending or overdue invoice whose due date is before today is overdue;
 * otherwise the stored status is shown as-is. ISO dates compare lexically.
 */
export function effectiveStatus(inv: StatusInput, today: string = todayISO()): InvoiceStatus {
  if ((inv.status === "pending" || inv.status === "overdue") && inv.due_date.slice(0, 10) < today) {
    return "overdue";
  }
  return inv.status;
}

/** Whole calendar days past the due date; 0 unless the invoice is overdue. */
export function daysOverdue(inv: StatusInput, today: string = todayISO()): number {
  if (effectiveStatus(inv, today) !== "overdue") return 0;
  return Math.max(0, Math.round((toUTCDay(today) - toUTCDay(inv.due_date)) / DAY_MS));
}

export type Totals = Record<Currency, number>;
export type Bucket = { count: number; totals: Totals };

function emptyBucket(): Bucket {
  return { count: 0, totals: { TRY: 0, USD: 0, EUR: 0 } };
}

function add(bucket: Bucket, inv: InvoiceRow) {
  bucket.count += 1;
  bucket.totals[inv.currency] = roundMoney(bucket.totals[inv.currency] + Number(inv.amount));
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

export type Kpis = {
  /** pending + overdue */
  outstanding: Bucket;
  overdue: Bucket;
  paid: Bucket;
  activeCustomerCount: number;
};

const isActiveInvoice = (inv: InvoiceRow) => !inv.is_archived && !inv.customer?.is_archived;

/** KPIs over non-archived invoices and customers. Amounts are kept per currency. */
export function computeKpis(invoices: InvoiceRow[], customers: CustomerRow[], today: string = todayISO()): Kpis {
  const kpis: Kpis = {
    outstanding: emptyBucket(),
    overdue: emptyBucket(),
    paid: emptyBucket(),
    activeCustomerCount: customers.filter((c) => !c.is_archived).length,
  };
  for (const inv of invoices) {
    if (!isActiveInvoice(inv)) continue;
    const status = effectiveStatus(inv, today);
    if (status === "pending" || status === "overdue") add(kpis.outstanding, inv);
    if (status === "overdue") add(kpis.overdue, inv);
    if (status === "paid") add(kpis.paid, inv);
  }
  return kpis;
}

/** Non-zero currency totals, TRY first; always at least one entry. */
export function totalsList(totals: Totals): { currency: Currency; amount: number }[] {
  const list = CURRENCIES.filter((c) => totals[c] !== 0).map((currency) => ({ currency, amount: totals[currency] }));
  return list.length > 0 ? list : [{ currency: "TRY", amount: 0 }];
}

export type CustomerSummary = { invoiceCount: number; outstanding: Totals };

/** Per-customer invoice count and outstanding (pending + overdue) amount. */
export function summarizeByCustomer(invoices: InvoiceRow[], today: string = todayISO()): Map<string, CustomerSummary> {
  const map = new Map<string, CustomerSummary>();
  for (const inv of invoices) {
    if (inv.is_archived) continue;
    let s = map.get(inv.customer_id);
    if (!s) {
      s = { invoiceCount: 0, outstanding: { TRY: 0, USD: 0, EUR: 0 } };
      map.set(inv.customer_id, s);
    }
    s.invoiceCount += 1;
    const status = effectiveStatus(inv, today);
    if (status === "pending" || status === "overdue") {
      s.outstanding[inv.currency] = roundMoney(s.outstanding[inv.currency] + Number(inv.amount));
    }
  }
  return map;
}

/** Overdue invoices, most days overdue first. */
export function overdueInvoices(invoices: InvoiceRow[], today: string = todayISO()): InvoiceRow[] {
  return invoices
    .filter((inv) => isActiveInvoice(inv) && effectiveStatus(inv, today) === "overdue")
    .sort((a, b) => daysOverdue(b, today) - daysOverdue(a, today));
}

/** Unpaid (pending or overdue) invoices for the reminder assistant; overdue first. */
export function reminderCandidates(invoices: InvoiceRow[], today: string = todayISO()): InvoiceRow[] {
  return invoices
    .filter((inv) => {
      if (!isActiveInvoice(inv)) return false;
      const s = effectiveStatus(inv, today);
      return s === "pending" || s === "overdue";
    })
    .sort((a, b) => daysOverdue(b, today) - daysOverdue(a, today) || a.due_date.localeCompare(b.due_date));
}
