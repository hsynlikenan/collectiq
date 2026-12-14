"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchCustomers, fetchInvoices } from "@/lib/data";
import type { CustomerRow, InvoiceRow } from "@/lib/receivables";

type State = {
  customers: CustomerRow[];
  invoices: InvoiceRow[];
  loading: boolean;
  error: string | null;
};

/** Loads the signed-in user's customers and (non-archived) invoices from Supabase. */
export function useReceivables() {
  const [state, setState] = useState<State>({ customers: [], invoices: [], loading: true, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchCustomers(), fetchInvoices()]).then(
      ([customers, invoices]) => {
        if (!cancelled) setState({ customers, invoices, loading: false, error: null });
      },
      (err: unknown) => {
        if (!cancelled) {
          setState((s) => ({ ...s, loading: false, error: err instanceof Error ? err.message : String(err) }));
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [version]);

  /** Re-fetch after a mutation. Existing rows stay visible while reloading. */
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { ...state, reload };
}
