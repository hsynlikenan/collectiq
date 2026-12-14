"use client";

import { createClient } from "@/lib/supabase/client";
import type { Currency, CustomerRow, InvoiceRow, StoredInvoiceStatus } from "@/lib/receivables";

/**
 * Browser-side data access for `public.customers` and `public.invoices`.
 * Row Level Security restricts every query to the signed-in user's rows;
 * `user_id` is set explicitly on insert so it satisfies the insert policy.
 */

const CUSTOMER_COLUMNS = "id, user_id, company_name, contact_name, email, phone, notes, is_archived, created_at";
const INVOICE_COLUMNS =
  "id, user_id, customer_id, invoice_number, amount, currency, issue_date, due_date, status, notes, is_archived, created_at, customer:customers(id, company_name, contact_name, email, is_archived)";
const INVOICE_COLUMNS_WITH_REMINDER = INVOICE_COLUMNS.replace("created_at,", "created_at, last_reminded_at,");

/**
 * Whether `invoices.last_reminded_at` exists (migration 20261214000000 applied).
 * `null` = unknown yet; flips to `false` on the first "column missing" error so
 * later requests skip the failing query.
 */
let hasReminderColumn: boolean | null = null;

/** Postgres "undefined column" (42703) or PostgREST schema-cache miss (PGRST204). */
function isMissingReminderColumn(error: { code?: string; message: string } | null): boolean {
  if (!error) return false;
  return (
    (error.code === "42703" || error.code === "PGRST204" || /column/i.test(error.message)) &&
    /last_reminded_at/.test(error.message)
  );
}

/** Line appended to `notes` when the column is unavailable; parsed back by {@link reminderFromNotes}. */
const REMINDER_NOTE_PREFIX = "[Reminder sent ";
const REMINDER_NOTE_RE = /\[Reminder sent (\d{4}-\d{2}-\d{2}T[0-9:.]+Z)\]/g;

/** Latest reminder timestamp recorded in the notes fallback, if any. */
function reminderFromNotes(notes: string | null): string | null {
  if (!notes) return null;
  let latest: string | null = null;
  for (const m of notes.matchAll(REMINDER_NOTE_RE)) if (!latest || m[1] > latest) latest = m[1];
  return latest;
}

export type CustomerInput = {
  company_name: string;
  contact_name: string;
  email: string;
  phone: string | null;
  notes: string | null;
};

export type InvoiceInput = {
  customer_id: string;
  invoice_number: string;
  amount: number;
  currency: Currency;
  issue_date: string;
  due_date: string;
  status: StoredInvoiceStatus;
  notes: string | null;
};

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

async function requireUserId(): Promise<string> {
  const { data, error } = await createClient().auth.getUser();
  if (error || !data.user) throw new Error(error?.message ?? "Not signed in");
  return data.user.id;
}

function normalizeInvoice(row: Record<string, unknown>): InvoiceRow {
  // Supabase may type a to-one join as an array; normalise it to an object.
  const customer = Array.isArray(row.customer) ? (row.customer[0] ?? null) : (row.customer ?? null);
  const notes = (row.notes as string | null) ?? null;
  const column = typeof row.last_reminded_at === "string" ? row.last_reminded_at : null;
  const fromNotes = reminderFromNotes(notes);
  const last_reminded_at = column && fromNotes ? (column > fromNotes ? column : fromNotes) : (column ?? fromNotes);
  return {
    ...(row as unknown as InvoiceRow),
    amount: Number(row.amount),
    customer: customer as InvoiceRow["customer"],
    last_reminded_at,
  };
}

export async function fetchCustomers(): Promise<CustomerRow[]> {
  const { data, error } = await createClient()
    .from("customers")
    .select(CUSTOMER_COLUMNS)
    .order("company_name", { ascending: true });
  fail(error);
  return (data ?? []) as CustomerRow[];
}

/** Non-archived invoices joined with their customer, newest issue date first. */
export async function fetchInvoices(): Promise<InvoiceRow[]> {
  const query = (columns: string) =>
    createClient()
      .from("invoices")
      .select(columns)
      .eq("is_archived", false)
      .order("issue_date", { ascending: false })
      .order("created_at", { ascending: false });

  let { data, error } = await query(hasReminderColumn === false ? INVOICE_COLUMNS : INVOICE_COLUMNS_WITH_REMINDER);
  if (hasReminderColumn !== false) {
    if (isMissingReminderColumn(error)) {
      hasReminderColumn = false;
      ({ data, error } = await query(INVOICE_COLUMNS));
    } else if (!error) {
      hasReminderColumn = true;
    }
  }
  fail(error);
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(normalizeInvoice);
}

export async function createCustomer(input: CustomerInput): Promise<void> {
  const user_id = await requireUserId();
  const { error } = await createClient().from("customers").insert({ ...input, user_id });
  fail(error);
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<void> {
  const { error } = await createClient().from("customers").update(input).eq("id", id);
  fail(error);
}

export async function setCustomerArchived(id: string, archived: boolean): Promise<void> {
  const { error } = await createClient().from("customers").update({ is_archived: archived }).eq("id", id);
  fail(error);
}

export async function createInvoice(input: InvoiceInput): Promise<void> {
  const user_id = await requireUserId();
  const { error } = await createClient().from("invoices").insert({ ...input, user_id });
  fail(error);
}

export async function updateInvoice(id: string, input: InvoiceInput): Promise<void> {
  const { error } = await createClient().from("invoices").update(input).eq("id", id);
  fail(error);
}

export async function markInvoicePaid(id: string): Promise<void> {
  const { error } = await createClient().from("invoices").update({ status: "paid" }).eq("id", id);
  fail(error);
}

export async function archiveInvoice(id: string): Promise<void> {
  const { error } = await createClient().from("invoices").update({ is_archived: true }).eq("id", id);
  fail(error);
}

/**
 * Record that a payment reminder was sent for an invoice. Writes
 * `last_reminded_at`; if that column has not been migrated yet, appends a
 * timestamped line to the invoice notes instead. Returns the timestamp stored.
 * Amounts, dates and status are never touched.
 */
export async function markInvoiceReminded(id: string): Promise<string> {
  const sentAt = new Date().toISOString();
  const supabase = createClient();

  if (hasReminderColumn !== false) {
    const { data, error } = await supabase
      .from("invoices")
      .update({ last_reminded_at: sentAt })
      .eq("id", id)
      .select("id");
    if (!error) {
      if (!data?.length) throw new Error("Invoice not found");
      hasReminderColumn = true;
      return sentAt;
    }
    if (!isMissingReminderColumn(error)) fail(error);
    hasReminderColumn = false;
  }

  // Fallback: append to notes (read-modify-write on the user's own row).
  const { data: row, error: readError } = await supabase.from("invoices").select("notes").eq("id", id).maybeSingle();
  fail(readError);
  if (!row) throw new Error("Invoice not found");
  const line = `${REMINDER_NOTE_PREFIX}${sentAt}]`;
  const notes = row.notes ? `${String(row.notes).trimEnd()}\n${line}` : line;
  const { error } = await supabase.from("invoices").update({ notes }).eq("id", id);
  fail(error);
  return sentAt;
}
