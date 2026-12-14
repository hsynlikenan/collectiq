"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { Archive, CheckCircle2, FilePlus2, FileSearch, MoreHorizontal, Pencil, Search, UserPlus, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { DataState } from "@/components/dashboard/data-state";
import { FormError, FormField } from "@/components/dashboard/form-field";
import { InvoiceTable } from "@/components/dashboard/invoice-table";
import { useLanguage } from "@/components/language-provider";
import { archiveInvoice, createInvoice, markInvoicePaid, updateInvoice, type InvoiceInput } from "@/lib/data";
import {
  CURRENCIES,
  DISPLAY_STATUSES,
  EDITABLE_STATUSES,
  effectiveStatus,
  todayISO,
  type Currency,
  type InvoiceRow,
  type InvoiceStatus,
  type StoredInvoiceStatus,
} from "@/lib/receivables";
import { useReceivables } from "@/lib/use-receivables";
import { cn } from "@/lib/utils";

type Filter = InvoiceStatus | "all";

type Draft = {
  customer_id: string;
  invoice_number: string;
  amount: string;
  currency: Currency;
  issue_date: string;
  due_date: string;
  status: StoredInvoiceStatus;
  notes: string;
};

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

function newDraft(): Draft {
  const today = todayISO();
  return {
    customer_id: "",
    invoice_number: "",
    amount: "",
    currency: "TRY",
    issue_date: today,
    due_date: addDays(today, 30),
    status: "pending",
    notes: "",
  };
}

function toDraft(inv: InvoiceRow): Draft {
  return {
    customer_id: inv.customer_id,
    invoice_number: inv.invoice_number,
    amount: String(inv.amount),
    currency: inv.currency,
    issue_date: inv.issue_date,
    due_date: inv.due_date,
    // "overdue" is derived from the due date, so it is edited as "pending".
    status: inv.status === "overdue" ? "pending" : inv.status,
    notes: inv.notes ?? "",
  };
}

/** Small typed wrapper around the base-ui Select used throughout the form. */
function SimpleSelect<T extends string>({
  id,
  value,
  onChange,
  items,
  placeholder,
  ariaLabel,
  className,
}: {
  id?: string;
  value: T | "";
  onChange: (v: T) => void;
  items: { value: T; label: string; hint?: string }[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  // Derive the trigger label from our own `value` prop so the trigger always shows the
  // human-readable label (e.g. the company name) and never the raw id.
  const selected = value === "" ? undefined : items.find((i) => i.value === value);
  return (
    <Select
      items={items}
      value={value === "" ? null : value}
      onValueChange={(v) => {
        if (v) onChange(v as T);
      }}
    >
      <SelectTrigger id={id} className={cn("h-9 w-full", className)} aria-label={ariaLabel}>
        <SelectValue>
          {() =>
            selected ? (
              <span className="truncate">
                {selected.label}
                {selected.hint && <span className="text-muted-foreground"> · {selected.hint}</span>}
              </span>
            ) : (
              <span className="text-muted-foreground">{placeholder}</span>
            )
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value} label={item.label}>
            <span className="truncate">
              {item.label}
              {item.hint && <span className="text-muted-foreground"> · {item.hint}</span>}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function InvoicesView({ openNew = false }: { openNew?: boolean }) {
  const { t } = useLanguage();
  const ti = t.invoices;
  const { customers, invoices, loading, error, reload } = useReceivables();

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Filter>("all");
  const [actionError, setActionError] = useState<string | null>(null);

  const [open, setOpen] = useState(openNew);
  const [editing, setEditing] = useState<InvoiceRow | null>(null);
  const [draft, setDraft] = useState<Draft>(newDraft);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeCustomers = useMemo(() => customers.filter((c) => !c.is_archived), [customers]);
  const customerItems = useMemo(() => {
    const items: { value: string; label: string; hint?: string }[] = activeCustomers.map((c) => ({
      value: c.id,
      label: c.company_name,
      hint: c.contact_name || undefined,
    }));
    // Keep an invoice's current (possibly archived) customer selectable while editing it.
    if (editing?.customer && editing.customer.is_archived) {
      items.push({ value: editing.customer.id, label: `${editing.customer.company_name} (${t.customers.archived})`,
        hint: editing.customer.contact_name || undefined,
      });
    }
    return items;
  }, [activeCustomers, editing, t.customers.archived]);

  const statusFilterItems: { value: Filter; label: string }[] = [
    { value: "all", label: ti.allStatuses },
    ...DISPLAY_STATUSES.map((s) => ({ value: s, label: t.status[s] })),
  ];
  const editableStatusItems = EDITABLE_STATUSES.map((s) => ({ value: s, label: t.status[s] }));
  const currencyItems = CURRENCIES.map((c) => ({ value: c, label: c }));

  const rows = useMemo(() => {
    const today = todayISO();
    const q = query.trim().toLocaleLowerCase();
    return invoices.filter((inv) => {
      if (status !== "all" && effectiveStatus(inv, today) !== status) return false;
      if (!q) return true;
      return [inv.invoice_number, inv.customer?.company_name ?? "", inv.customer?.contact_name ?? ""].some((v) =>
        v.toLocaleLowerCase().includes(q),
      );
    });
  }, [invoices, query, status]);

  const filtered = query !== "" || status !== "all";
  const clear = () => {
    setQuery("");
    setStatus("all");
  };

  const startNew = () => {
    setEditing(null);
    setDraft(newDraft());
    setFormError(null);
    setOpen(true);
  };
  const startEdit = (inv: InvoiceRow) => {
    setEditing(inv);
    setDraft(toDraft(inv));
    setFormError(null);
    setOpen(true);
  };

  const set = <K extends keyof Draft>(key: K) => (value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const amount = Number(draft.amount.replace(",", "."));
    const input: InvoiceInput = {
      customer_id: draft.customer_id,
      invoice_number: draft.invoice_number.trim(),
      amount: Math.round(amount * 100) / 100,
      currency: draft.currency,
      issue_date: draft.issue_date,
      due_date: draft.due_date,
      status: draft.status,
      notes: draft.notes.trim() || null,
    };
    if (!input.customer_id || !input.invoice_number || !draft.amount.trim() || !input.issue_date || !input.due_date) {
      return setFormError(ti.errors.required);
    }
    if (!Number.isFinite(amount) || amount <= 0) return setFormError(ti.errors.amount);
    if (input.due_date < input.issue_date) return setFormError(ti.errors.dates);

    setSaving(true);
    setFormError(null);
    try {
      if (editing) await updateInvoice(editing.id, input);
      else await createInvoice(input);
      setOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (fn: () => Promise<void>) => {
    setActionError(null);
    try {
      await fn();
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const rowActions = (inv: InvoiceRow): ReactNode => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.common.actions} />}>
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => startEdit(inv)}>
          <Pencil />
          {t.common.edit}
        </DropdownMenuItem>
        {inv.status !== "paid" && (
          <DropdownMenuItem onClick={() => runAction(() => markInvoicePaid(inv.id))}>
            <CheckCircle2 />
            {ti.markPaid}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => runAction(() => archiveInvoice(inv.id))}>
          <Archive />
          {t.common.archive}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const noActiveCustomers = activeCustomers.length === 0;

  return (
    <>
      <PageHeader title={ti.title} subtitle={ti.subtitle}>
        <Button onClick={startNew} className="gap-1.5" disabled={loading}>
          <FilePlus2 className="size-4" />
          {ti.newInvoice}
        </Button>
      </PageHeader>

      {loading || error ? (
        <DataState error={error} onRetry={reload} />
      ) : (
        <Card className="gap-0 py-0">
          <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={ti.searchPlaceholder}
                aria-label={ti.searchPlaceholder}
                className="h-9 pl-9"
              />
            </div>
            <SimpleSelect
              value={status}
              onChange={setStatus}
              items={statusFilterItems}
              ariaLabel={ti.columns.status}
              className="sm:w-48"
            />
            {filtered && (
              <Button variant="ghost" size="sm" onClick={clear} className="gap-1">
                <X className="size-3.5" />
                {ti.clear}
              </Button>
            )}
          </div>

          {actionError && <FormError className="mx-4 mt-4">{actionError}</FormError>}

          {invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <FilePlus2 className="size-8 text-muted-foreground/60" />
              <p className="text-sm text-muted-foreground">{ti.emptyAll}</p>
              <Button variant="outline" size="sm" onClick={startNew} className="gap-1.5">
                <FilePlus2 className="size-3.5" />
                {ti.newInvoice}
              </Button>
            </div>
          ) : rows.length > 0 ? (
            <InvoiceTable rows={rows} actions={rowActions} />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <FileSearch className="size-8 text-muted-foreground/60" />
              <p className="text-sm text-muted-foreground">{ti.empty}</p>
              <Button variant="outline" size="sm" onClick={clear}>
                {ti.clear}
              </Button>
            </div>
          )}
          <div className="border-t px-6 py-3 text-xs text-muted-foreground">
            {rows.length} / {invoices.length} {ti.count}
          </div>
        </Card>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
            <SheetHeader>
              <SheetTitle>{editing ? ti.editTitle : ti.newTitle}</SheetTitle>
              <SheetDescription>{ti.formDesc}</SheetDescription>
            </SheetHeader>
            {!editing && noActiveCustomers && !loading ? (
              <div className="flex flex-1 flex-col items-start gap-3 px-4">
                <p className="text-sm text-muted-foreground">{ti.needCustomer}</p>
                <Link href="/dashboard/customers?new=1" className={cn(buttonVariants({ size: "sm" }), "gap-1.5")}>
                  <UserPlus className="size-3.5" />
                  {t.dashboard.addFirstCustomer}
                </Link>
              </div>
            ) : (
              <>
                <div className="flex flex-1 flex-col gap-4 px-4">
                  <FormField id="i-customer" label={ti.fields.customer}>
                    <SimpleSelect
                      id="i-customer"
                      value={draft.customer_id}
                      onChange={set("customer_id")}
                      items={customerItems}
                      placeholder={ti.fields.selectCustomer}
                    />
                  </FormField>
                  <FormField id="i-number" label={ti.fields.number}>
                    <Input
                      id="i-number"
                      value={draft.invoice_number}
                      onChange={(e) => set("invoice_number")(e.target.value)}
                      placeholder="INV-2026-001"
                      className="font-mono"
                    />
                  </FormField>
                  <div className="grid grid-cols-[1fr_7rem] gap-3">
                    <FormField id="i-amount" label={ti.fields.amount}>
                      <Input
                        id="i-amount"
                        inputMode="decimal"
                        value={draft.amount}
                        onChange={(e) => set("amount")(e.target.value)}
                        placeholder="0.00"
                        className="tabular-nums"
                      />
                    </FormField>
                    <FormField id="i-currency" label={ti.fields.currency}>
                      <SimpleSelect id="i-currency" value={draft.currency} onChange={set("currency")} items={currencyItems} />
                    </FormField>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <FormField id="i-issue" label={ti.fields.issueDate}>
                      <Input
                        id="i-issue"
                        type="date"
                        value={draft.issue_date}
                        onChange={(e) => set("issue_date")(e.target.value)}
                      />
                    </FormField>
                    <FormField id="i-due" label={ti.fields.dueDate}>
                      <Input
                        id="i-due"
                        type="date"
                        value={draft.due_date}
                        min={draft.issue_date || undefined}
                        onChange={(e) => set("due_date")(e.target.value)}
                      />
                    </FormField>
                  </div>
                  <FormField id="i-status" label={ti.fields.status}>
                    <SimpleSelect id="i-status" value={draft.status} onChange={set("status")} items={editableStatusItems} />
                  </FormField>
                  <FormField id="i-notes" label={ti.fields.notes} optional>
                    <Textarea id="i-notes" rows={3} value={draft.notes} onChange={(e) => set("notes")(e.target.value)} />
                  </FormField>
                  {formError && <FormError>{formError}</FormError>}
                </div>
                <SheetFooter className="flex-row justify-end gap-2 border-t">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    {t.common.cancel}
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? t.common.saving : t.common.save}
                  </Button>
                </SheetFooter>
              </>
            )}
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
