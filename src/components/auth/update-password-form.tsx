"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/client";
import { authErrorMessage, type AuthErrorState } from "./auth-errors";
import { AuthAlert, AuthField, AuthShell, authFooterLinkClass, authSubmitClass } from "./auth-shell";

export function UpdatePasswordForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<AuthErrorState>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("passwordTooShort");
      return;
    }
    if (password !== confirm) {
      setError("passwordMismatch");
      return;
    }
    setLoading(true);
    const { error } = await createClient().auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError(error);
      return;
    }
    setDone(true);
    setTimeout(() => {
      router.replace("/dashboard");
      router.refresh();
    }, 1500);
  }

  return (
    <AuthShell
      title={t.auth.updateTitle}
      subtitle={t.auth.updateSubtitle}
      footer={
        <Link href="/forgot-password" className={authFooterLinkClass}>
          {t.auth.forgotTitle}
        </Link>
      }
    >
      {done ? (
        <AuthAlert kind="success">{t.auth.passwordUpdated}</AuthAlert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <AuthAlert kind="error">{authErrorMessage(error, t)}</AuthAlert>}
          <AuthField
            id="password"
            type="password"
            label={t.auth.newPassword}
            hint={t.auth.passwordHint}
            autoComplete="new-password"
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <AuthField
            id="confirm"
            type="password"
            label={t.auth.confirmPassword}
            autoComplete="new-password"
            minLength={6}
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <Button type="submit" size="lg" disabled={loading} className={authSubmitClass}>
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? t.auth.updating : t.auth.updateButton}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
