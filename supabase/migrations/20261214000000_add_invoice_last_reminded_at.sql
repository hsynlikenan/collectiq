-- Stage 6: track when a payment reminder was last sent for an invoice.
-- Nullable and additive: existing rows stay untouched and the app falls back
-- to a timestamped note in `invoices.notes` until this migration is applied.
alter table public.invoices
  add column if not exists last_reminded_at timestamptz;

comment on column public.invoices.last_reminded_at is
  'When the user last marked a payment reminder as sent (set by the app, never by AI).';
