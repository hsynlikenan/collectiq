/**
 * Local template reminder generator. Used as the offline fallback when the
 * Gemini-powered `/api/reminders/generate` endpoint is unavailable.
 * Every number and date is passed in already formatted — nothing is computed here.
 *
 * Every body has the same four blocks, separated by one blank line (`\n\n`):
 * greeting, invoice details, next step, sign-off.
 */
import type { Locale } from "@/lib/i18n";

export type Tone = "friendly" | "firm" | "final";
export const TONES: Tone[] = ["friendly", "firm", "final"];

export type ReminderInput = {
  customerName: string;
  contactName: string;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
  daysOverdue: number;
  senderCompany: string;
};

export type ReminderDraft = { subject: string; body: string };

type Template = (d: ReminderInput) => ReminderDraft;

/** Joins the four blocks with exactly one blank line between them. */
const paragraphs = (...blocks: string[]) => blocks.map((b) => b.trim()).join("\n\n");

const en = {
  greeting: (d: ReminderInput) =>
    d.contactName.trim()
      ? `Dear ${d.contactName.trim()},`
      : d.customerName.trim()
        ? `Dear ${d.customerName.trim()} team,`
        : "Dear Sir or Madam,",
  signOff: (d: ReminderInput) => `Best regards,\n${d.senderCompany} Team`,
  days: (n: number) => `${n} ${n === 1 ? "day" : "days"}`,
  issuedTo: (d: ReminderInput) => (d.customerName.trim() ? `, issued to ${d.customerName.trim()},` : ""),
  disregard: "If payment has already been remitted, please disregard this notice.",
};

const tr = {
  greeting: (d: ReminderInput) =>
    d.contactName.trim()
      ? `Sayın ${d.contactName.trim()},`
      : d.customerName.trim()
        ? `Sayın ${d.customerName.trim()} yetkilileri,`
        : "Sayın yetkili,",
  signOff: (d: ReminderInput) => `Saygılarımızla,\n${d.senderCompany} Ekibi`,
  issuedTo: (d: ReminderInput) => (d.customerName.trim() ? `${d.customerName.trim()} adına düzenlenen ` : ""),
  /** "… son ödeme tarihi {dueDate} olup fatura {n} gündür gecikmededir." */
  dueClause: (d: ReminderInput) =>
    d.daysOverdue > 0
      ? `son ödeme tarihi ${d.dueDate} olup fatura ${d.daysOverdue} gündür gecikmededir.`
      : `son ödeme tarihi ${d.dueDate} olup ödemesi henüz tarafımıza ulaşmamıştır.`,
  disregard: "Ödemeniz halihazırda gerçekleştirildiyse bu bildirimi dikkate almayınız.",
};

const templates: Record<Locale, Record<Tone, Template[]>> = {
  en: {
    // Friendly: courteous corporate reminder.
    friendly: [
      (d) => ({
        subject: `Payment reminder: Invoice ${d.invoiceNumber}`,
        body: paragraphs(
          en.greeting(d),
          `We would like to bring to your attention that invoice ${d.invoiceNumber} in the amount of ${d.amount}, due on ${d.dueDate}, ${d.daysOverdue > 0 ? `is now ${en.days(d.daysOverdue)} past due` : "remains outstanding"}.`,
          `We would be grateful if you could arrange settlement at your earliest convenience or confirm the scheduled payment date. ${en.disregard}`,
          en.signOff(d),
        ),
      }),
      (d) => ({
        subject: `Invoice ${d.invoiceNumber}: payment status`,
        body: paragraphs(
          en.greeting(d),
          `According to our records, invoice ${d.invoiceNumber} in the amount of ${d.amount}, due on ${d.dueDate}, remains outstanding${d.daysOverdue > 0 ? ` and is now ${en.days(d.daysOverdue)} past due` : ""}.`,
          `Kindly confirm the scheduled payment date. Should you require a copy of the invoice or any supporting documentation, we will be pleased to provide it. ${en.disregard}`,
          en.signOff(d),
        ),
      }),
    ],
    // Firm: formal overdue notice.
    firm: [
      (d) => ({
        subject: `${d.daysOverdue > 0 ? "Overdue notice" : "Payment request"}: Invoice ${d.invoiceNumber}`,
        body: paragraphs(
          en.greeting(d),
          `Invoice ${d.invoiceNumber} in the amount of ${d.amount}${en.issuedTo(d)} was due for payment on ${d.dueDate} and ${d.daysOverdue > 0 ? `is now ${en.days(d.daysOverdue)} past due` : "remains outstanding"}. As of the date of this notice, payment has not been received.`,
          `We request that the outstanding balance be settled, or that a confirmed payment date be provided in writing, within the next few business days. ${en.disregard}`,
          en.signOff(d),
        ),
      }),
    ],
    // Final: formal final payment demand before escalation.
    final: [
      (d) => ({
        subject: `Final notice: Invoice ${d.invoiceNumber}`,
        body: paragraphs(
          en.greeting(d),
          `Despite our previous reminders, invoice ${d.invoiceNumber} in the amount of ${d.amount}, due on ${d.dueDate}, remains unpaid${d.daysOverdue > 0 ? ` and is now ${en.days(d.daysOverdue)} past due` : ""}.`,
          `We hereby request settlement of the outstanding balance in full within 5 business days. Should payment not be received within this period, the account will be escalated for internal review, which may affect ongoing services. ${en.disregard}`,
          en.signOff(d),
        ),
      }),
    ],
  },
  tr: {
    friendly: [
      (d) => ({
        subject: `Ödeme hatırlatması: ${d.invoiceNumber} numaralı fatura`,
        body: paragraphs(
          tr.greeting(d),
          `${tr.issuedTo(d)}${d.invoiceNumber} numaralı, ${d.amount} tutarındaki faturanın ${tr.dueClause(d)}`,
          `Söz konusu tutarın en kısa sürede ödenmesini veya planlanan ödeme tarihinin tarafımıza bildirilmesini rica ederiz. ${tr.disregard}`,
          tr.signOff(d),
        ),
      }),
      (d) => ({
        subject: `${d.invoiceNumber} numaralı fatura: ödeme durumu`,
        body: paragraphs(
          tr.greeting(d),
          `Kayıtlarımıza göre ${d.invoiceNumber} numaralı, ${d.amount} tutarındaki faturanın ${tr.dueClause(d)}`,
          `Planlanan ödeme tarihini teyit etmenizi rica ederiz. Fatura sureti veya ek belge talep etmeniz halinde tarafınıza memnuniyetle iletilecektir. ${tr.disregard}`,
          tr.signOff(d),
        ),
      }),
    ],
    firm: [
      (d) => ({
        subject: `${d.daysOverdue > 0 ? "Vadesi geçmiş ödeme bildirimi" : "Ödeme talebi"}: ${d.invoiceNumber} numaralı fatura`,
        body: paragraphs(
          tr.greeting(d),
          `${tr.issuedTo(d)}${d.invoiceNumber} numaralı, ${d.amount} tutarındaki faturanın ${tr.dueClause(d)}${d.daysOverdue > 0 ? " Bu bildirim tarihi itibarıyla ödeme tarafımıza ulaşmamıştır." : ""}`,
          `Bekleyen bakiyenin önümüzdeki birkaç iş günü içinde ödenmesini veya kesin ödeme tarihinin yazılı olarak tarafımıza bildirilmesini rica ederiz. ${tr.disregard}`,
          tr.signOff(d),
        ),
      }),
    ],
    final: [
      (d) => ({
        subject: `Son uyarı: ${d.invoiceNumber} numaralı fatura`,
        body: paragraphs(
          tr.greeting(d),
          `Önceki hatırlatmalarımıza rağmen ${d.invoiceNumber} numaralı, ${d.amount} tutarındaki faturanın ${tr.dueClause(d)}${d.daysOverdue > 0 ? " Söz konusu ödeme hâlâ tarafımıza ulaşmamıştır." : ""}`,
          `Bekleyen bakiyenin 5 iş günü içinde eksiksiz olarak ödenmesini rica ederiz. Bu süre içinde ödeme alınamaması halinde hesap iç değerlendirmeye alınacak olup bu durum devam eden hizmetleri etkileyebilir. ${tr.disregard}`,
          tr.signOff(d),
        ),
      }),
    ],
  },
};

export function generateReminder(
  input: ReminderInput,
  locale: Locale,
  tone: Tone,
  variant = 0,
): ReminderDraft {
  const list = templates[locale][tone];
  return list[variant % list.length](input);
}
