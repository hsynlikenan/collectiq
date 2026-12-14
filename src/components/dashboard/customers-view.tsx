"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Archive, MoreHorizontal, Pencil, Plus, RotateCcw, Search, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PageHeader } from "@/components/dashboard/dashboard-shell";
import { DataState } from "@/components/dashboard/data-state";
import { FormField, FormError } from "@/components/dashboard/form-field";
import { useLanguage } from "@/components/language-provider";
import { createCustomer, setCustomerArchived, updateCustomer, type CustomerInput } from "@/lib/data";
import { summarizeByCustomer, todayISO, totalsList, type CustomerRow } from "@/lib/receivables";
import { useReceivables } from "@/lib/use-receivables";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Draft = { company_name: string; contact_name: string; email: string; phone: string; notes: string };
const EMPTY_DRAFT: Draft = { company_name: "", contact_name: "", email: "", phone: "", notes: "" };

function toDraft(c: CustomerRow): Draft {
  return {
    company_name: c.company_name,
    contact_name: c.contact_name,
    email: c.email,
    phone: c.phone ?? "",
    notes: c.notes ?? "",
  };
}

export function CustomersView({ openNew = false }: { openNew?: boolean }) {
  const { t, locale } = useLanguage();
  const tc = t.customers;
  const { customers, invoices, loading, error, reload } = useReceivables();

  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Drawer state. `editing` null + open = creating a new customer.
  const [open, setOpen] = useState(openNew);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const summaries = useMemo(() => summarizeByCustomer(invoices, todayISO()), [invoices]);

  const visible = useMemo(() => customers.filter((c) => c.is_archived === showArchived), [customers, showArchived]);
  const rows = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return visible;
    return visible.filter((c) =>
      [c.company_name, c.contact_name, c.email, c.phone ?? ""].some((v) => v.toLocaleLowerCase().includes(q)),
    );
  }, [visible, query]);

  const startNew = () => {
    setEditing(null);
    setDraft(EMPTY_DRAFT);
    setFormError(null);
    setOpen(true);
  };
  const startEdit = (c: CustomerRow) => {
    setEditing(c);
    setDraft(toDraft(c));
    setFormError(null);
    setOpen(true);
  };

  const set = (key: keyof Draft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input: CustomerInput = {
      company_name: draft.company_name.trim(),
      contact_name: draft.contact_name.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim() || null,
      notes: draft.notes.trim() || null,
    };
    if (!input.company_name || !input.contact_name || !input.email) return setFormError(tc.errors.required);
    if (!EMAIL_RE.test(input.email)) return setFormError(tc.errors.email);

    setSaving(true);
    setFormError(null);
    try {
      if (editing) await updateCustomer(editing.id, input);
      else await createCustomer(input);
      setOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = async (c: CustomerRow) => {
    setActionError(null);
    try {
      await setCustomerArchived(c.id, !c.is_archived);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const header = (
    <PageHeader title={tc.title} subtitle={tc.subtitle}>
      <Button onClick={startNew} className="gap-1.5">
        <Plus className="size-4" />
        {tc.add}
      </Button>
    </PageHeader>
  );

  const emptyText = query ? tc.noMatch : showArchived ? tc.emptyArchived : tc.empty;

  return (
    <>
      {header}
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
                placeholder={tc.searchPlaceholder}
                aria-label={tc.searchPlaceholder}
                className="h-9 pl-9"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground select-none">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="size-4 accent-navy-900"
              />
              {tc.showArchived}
            </label>
          </div>

          {actionError && <FormError className="mx-4 mt-4">{actionError}</FormError>}

          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <Users className="size-8 text-muted-foreground/60" />
              <p className="text-sm text-muted-foreground">{emptyText}</p>
              {!query && !showArchived && (
                <Button variant="outline" size="sm" onClick={startNew} className="gap-1.5">
                  <Plus className="size-3.5" />
                  {tc.add}
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-6">{tc.columns.company}</TableHead>
                  <TableHead>{tc.columns.contact}</TableHead>
                  <TableHead className="hidden md:table-cell">{tc.columns.email}</TableHead>
                  <TableHead className="hidden lg:table-cell">{tc.columns.phone}</TableHead>
                  <TableHead className="text-right">{tc.columns.invoices}</TableHead>
                  <TableHead className="text-right">{tc.columns.outstanding}</TableHead>
                  <TableHead className="w-12 pr-4">
                    <span className="sr-only">{t.common.actions}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => {
                  const summary = summaries.get(c.id);
                  const outstanding = summary ? totalsList(summary.outstanding) : [{ currency: "TRY" as const, amount: 0 }];
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="pl-6">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-navy-950">{c.company_name}</span>
                          {c.is_archived && <Badge variant="secondary">{tc.archived}</Badge>}
                        </div>
                        <div className="text-xs text-muted-foreground md:hidden">{c.email}</div>
                      </TableCell>
                      <TableCell>{c.contact_name}</TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">{c.email}</TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{c.phone ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{summary?.invoiceCount ?? 0}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {outstanding.map(({ currency, amount }) => (
                          <div key={currency}>{formatCurrency(amount, locale, currency)}</div>
                        ))}
                      </TableCell>
                      <TableCell className="pr-4">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={<Button variant="ghost" size="icon-sm" aria-label={t.common.actions} />}
                          >
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => startEdit(c)}>
                              <Pencil />
                              {t.common.edit}
                            </DropdownMenuItem>
                            {c.is_archived ? (
                              <DropdownMenuItem onClick={() => toggleArchive(c)}>
                                <RotateCcw />
                                {t.common.restore}
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem variant="destructive" onClick={() => toggleArchive(c)}>
                                <Archive />
                                {t.common.archive}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
          <div className="border-t px-6 py-3 text-xs text-muted-foreground">
            {rows.length} / {visible.length} {tc.count}
          </div>
        </Card>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <form onSubmit={submit} className="flex min-h-full flex-col" noValidate>
            <SheetHeader>
              <SheetTitle>{editing ? tc.editTitle : tc.newTitle}</SheetTitle>
              <SheetDescription>{tc.formDesc}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-1 flex-col gap-4 px-4">
              <FormField id="c-company" label={tc.fields.company}>
                <Input id="c-company" value={draft.company_name} onChange={(e) => set("company_name")(e.target.value)} required />
              </FormField>
              <FormField id="c-contact" label={tc.fields.contact}>
                <Input id="c-contact" value={draft.contact_name} onChange={(e) => set("contact_name")(e.target.value)} required />
              </FormField>
              <FormField id="c-email" label={tc.fields.email}>
                <Input id="c-email" type="email" value={draft.email} onChange={(e) => set("email")(e.target.value)} required />
              </FormField>
              <FormField id="c-phone" label={tc.fields.phone} optional>
                <Input id="c-phone" type="tel" value={draft.phone} onChange={(e) => set("phone")(e.target.value)} />
              </FormField>
              <FormField id="c-notes" label={tc.fields.notes} optional>
                <Textarea id="c-notes" rows={4} value={draft.notes} onChange={(e) => set("notes")(e.target.value)} />
              </FormField>
              {formError && <FormError>{formError}</FormError>}
            </div>
            <SheetFooter className="flex-row justify-end gap-2 border-t">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {t.common.cancel}
              </Button>
              <Button type="submit" disabled={saving} className={cn(saving && "opacity-80")}>
                {saving ? t.common.saving : t.common.save}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
