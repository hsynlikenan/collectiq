/**
 * DEMO DATA — realistic but entirely fictional sample data used to showcase
 * the CollectIQ interface. No real companies, people or transactions.
 */

export type InvoiceStatus = "paid" | "pending" | "overdue" | "draft";

export type Customer = {
  id: string;
  name: string;
  contact: string;
  email: string;
};

export type Invoice = {
  id: string;
  number: string;
  customerId: string;
  amount: number;
  currency: "TRY";
  issueDate: string; // ISO date
  dueDate: string; // ISO date
  status: InvoiceStatus;
};

/** Fixed reference date so demo numbers are stable across visits. */
export const DEMO_TODAY = "2026-12-10";

export const customers: Customer[] = [
  { id: "c1", name: "Anadolu Lojistik A.Ş.", contact: "Elif Yılmaz", email: "elif@anadolu-lojistik.demo" },
  { id: "c2", name: "Bosphorus Digital Ltd.", contact: "Can Demir", email: "can@bosphorusdigital.demo" },
  { id: "c3", name: "Ege Tekstil San.", contact: "Zeynep Kaya", email: "zeynep@egetekstil.demo" },
  { id: "c4", name: "Northwind Consulting", contact: "Sarah Mitchell", email: "sarah@northwind.demo" },
  { id: "c5", name: "Kapadokya Turizm", contact: "Mehmet Arslan", email: "mehmet@kapadokyaturizm.demo" },
  { id: "c6", name: "Lumen Architecture", contact: "Daniel Brooks", email: "daniel@lumenarch.demo" },
  { id: "c7", name: "Marmara Gıda A.Ş.", contact: "Ayşe Çelik", email: "ayse@marmaragida.demo" },
  { id: "c8", name: "Pixelwave Studio", contact: "Emre Şahin", email: "emre@pixelwave.demo" },
  { id: "c9", name: "Toros Enerji", contact: "Burak Öztürk", email: "burak@torosenerji.demo" },
  { id: "c10", name: "Atlas Legal Partners", contact: "Olivia Grant", email: "olivia@atlaslegal.demo" },
];

export const invoices: Invoice[] = [
  { id: "i1", number: "INV-2026-1048", customerId: "c2", amount: 48500, currency: "TRY", issueDate: "2026-12-08", dueDate: "2027-01-07", status: "draft" },
  { id: "i2", number: "INV-2026-1047", customerId: "c1", amount: 126000, currency: "TRY", issueDate: "2026-12-05", dueDate: "2027-01-04", status: "pending" },
  { id: "i3", number: "INV-2026-1046", customerId: "c6", amount: 72400, currency: "TRY", issueDate: "2026-12-02", dueDate: "2026-12-17", status: "pending" },
  { id: "i4", number: "INV-2026-1045", customerId: "c4", amount: 93750, currency: "TRY", issueDate: "2026-11-28", dueDate: "2026-12-12", status: "paid" },
  { id: "i5", number: "INV-2026-1044", customerId: "c7", amount: 214300, currency: "TRY", issueDate: "2026-11-20", dueDate: "2026-12-05", status: "overdue" },
  { id: "i6", number: "INV-2026-1043", customerId: "c8", amount: 36900, currency: "TRY", issueDate: "2026-11-18", dueDate: "2026-12-18", status: "pending" },
  { id: "i7", number: "INV-2026-1042", customerId: "c3", amount: 158200, currency: "TRY", issueDate: "2026-11-10", dueDate: "2026-11-25", status: "overdue" },
  { id: "i8", number: "INV-2026-1041", customerId: "c9", amount: 310000, currency: "TRY", issueDate: "2026-11-06", dueDate: "2026-12-06", status: "paid" },
  { id: "i9", number: "INV-2026-1040", customerId: "c5", amount: 64800, currency: "TRY", issueDate: "2026-10-30", dueDate: "2026-11-14", status: "overdue" },
  { id: "i10", number: "INV-2026-1039", customerId: "c10", amount: 88000, currency: "TRY", issueDate: "2026-10-28", dueDate: "2026-11-27", status: "paid" },
  { id: "i11", number: "INV-2026-1038", customerId: "c2", amount: 52300, currency: "TRY", issueDate: "2026-10-22", dueDate: "2026-11-21", status: "paid" },
  { id: "i12", number: "INV-2026-1037", customerId: "c4", amount: 41200, currency: "TRY", issueDate: "2026-10-15", dueDate: "2026-10-30", status: "overdue" },
  { id: "i13", number: "INV-2026-1036", customerId: "c1", amount: 119500, currency: "TRY", issueDate: "2026-10-09", dueDate: "2026-11-08", status: "paid" },
  { id: "i14", number: "INV-2026-1035", customerId: "c6", amount: 27600, currency: "TRY", issueDate: "2026-10-02", dueDate: "2026-12-31", status: "pending" },
  { id: "i15", number: "INV-2026-1034", customerId: "c8", amount: 19800, currency: "TRY", issueDate: "2026-09-25", dueDate: "2026-10-25", status: "paid" },
  { id: "i16", number: "INV-2026-1033", customerId: "c7", amount: 176400, currency: "TRY", issueDate: "2026-09-18", dueDate: "2026-10-18", status: "paid" },
];

const customerById = new Map(customers.map((c) => [c.id, c]));

export function getCustomer(id: string): Customer {
  const c = customerById.get(id);
  if (!c) throw new Error(`Unknown demo customer: ${id}`);
  return c;
}

const DAY_MS = 86_400_000;

export function daysOverdue(invoice: Invoice, today = DEMO_TODAY): number {
  return Math.max(0, Math.round((Date.parse(today) - Date.parse(invoice.dueDate)) / DAY_MS));
}

export function getKpis() {
  const sum = (list: Invoice[]) => list.reduce((acc, i) => acc + i.amount, 0);
  const open = invoices.filter((i) => i.status === "pending" || i.status === "overdue");
  const overdue = invoices.filter((i) => i.status === "overdue");
  const paid = invoices.filter((i) => i.status === "paid");
  return {
    outstanding: { amount: sum(open), count: open.length },
    overdue: { amount: sum(overdue), count: overdue.length },
    paid: { amount: sum(paid), count: paid.length },
    customers: customers.length,
  };
}

export function getOverdueInvoices() {
  return invoices
    .filter((i) => i.status === "overdue")
    .sort((a, b) => daysOverdue(b) - daysOverdue(a));
}
