/**
 * Verified facts for a payment reminder.
 *
 * Everything here is derived deterministically from the stored invoice with
 * `receivables.ts` and `format.ts`. The AI endpoint and the local template
 * fallback both consume these exact strings — no model ever computes them.
 */
import type { Locale } from "@/lib/i18n";
import { formatAmountExact, formatDate } from "@/lib/format";
import { daysOverdue, effectiveStatus, type InvoiceRow } from "@/lib/receivables";
import type { ReminderInput } from "@/lib/reminder-templates";

/** Sender name shown in the email signature. */
export const SENDER_COMPANY = "CollectIQ";

export type ReminderFacts = ReminderInput & {
  currency: string;
  status: "pending" | "overdue";
};

type FactsInvoice = Pick<InvoiceRow, "invoice_number" | "amount" | "currency" | "due_date" | "status"> & {
  customer: Pick<NonNullable<InvoiceRow["customer"]>, "company_name" | "contact_name"> | null;
};

/** Intl output may contain non-breaking spaces; normalise so text matching is reliable. */
const plain = (s: string) => s.replace(/[  ]/g, " ");

export function buildReminderFacts(invoice: FactsInvoice, locale: Locale, today: string): ReminderFacts {
  const status = effectiveStatus(invoice, today) === "overdue" ? "overdue" : "pending";
  return {
    customerName: invoice.customer?.company_name?.trim() ?? "",
    contactName: invoice.customer?.contact_name?.trim() ?? "",
    invoiceNumber: invoice.invoice_number,
    amount: plain(formatAmountExact(Number(invoice.amount), locale, invoice.currency)),
    currency: invoice.currency,
    dueDate: plain(formatDate(invoice.due_date, locale)),
    daysOverdue: daysOverdue(invoice, today),
    status,
    senderCompany: SENDER_COMPANY,
  };
}
