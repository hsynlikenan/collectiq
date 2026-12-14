"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/language-provider";
import { createClient } from "@/lib/supabase/client";
import { authErrorMessage, type AuthErrorState } from "./auth-errors";
import { AuthAlert, AuthField, AuthShell, authFooterLinkClass, authLinkClass, authSubmitClass } from "./auth-shell";

function safeNext(value: string | null | undefined) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/dashboard";
}

export function LoginFormWithParams() {
  const params = useSearchParams();
  return <LoginForm next={params.get("next")} callbackError={params.get("error") === "auth_callback"} />;
}

export function LoginForm({ next, callbackError = false }: { next?: string | null; callbackError?: boolean }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AuthErrorState>(callbackError ? "callback" : null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setError(error);
      setLoading(false);
      return;
    }
    router.replace(safeNext(next));
    router.refresh();
  }

  return (
    <AuthShell
      title={t.auth.loginTitle}
      subtitle={t.auth.loginSubtitle}
      footer={
        <>
          {t.auth.noAccount}{" "}
          <Link href="/signup" className={authFooterLinkClass}>
            {t.auth.signupLink}
          </Link>
        </>
      }
    >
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
        <AuthField
          id="password"
          type="password"
          label={t.auth.password}
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aside={
            <Link href="/forgot-password" className={`text-xs ${authLinkClass}`}>
              {t.auth.forgotLink}
            </Link>
          }
        />
        <Button type="submit" size="lg" disabled={loading} className={authSubmitClass}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {loading ? t.auth.signingIn : t.auth.loginButton}
        </Button>
      </form>
    </AuthShell>
  );
}
