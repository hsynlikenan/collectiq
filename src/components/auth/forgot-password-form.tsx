"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/client";
import { authErrorMessage, type AuthErrorState } from "./auth-errors";
import { AuthAlert, AuthField, AuthShell, authFooterLinkClass, authSubmitClass } from "./auth-shell";

export function ForgotPasswordForm() {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<AuthErrorState>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const cleanEmail = email.trim();
    const { error } = await createClient().auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/auth/callback?next=/update-password`,
    });
    setLoading(false);
    if (error) {
      setError(error);
      return;
    }
    setSentTo(cleanEmail);
  }

  return (
    <AuthShell
      title={t.auth.forgotTitle}
      subtitle={t.auth.forgotSubtitle}
      footer={
        <Link href="/login" className={`inline-flex items-center gap-1.5 ${authFooterLinkClass}`}>
          <ArrowLeft className="size-4" />
          {t.auth.backToLogin}
        </Link>
      }
    >
      {sentTo ? (
        <AuthAlert kind="success">{t.auth.resetSent.replace("{email}", sentTo)}</AuthAlert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <AuthAlert kind="error">{authErrorMessage(error, t)}</AuthAlert>}
          <AuthField
            id="email"
            type="email"
            label={t.auth.email}
            placeholder={t.auth.emailPlaceholder}
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" size="lg" disabled={loading} className={authSubmitClass}>
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? t.auth.sending : t.auth.sendReset}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
