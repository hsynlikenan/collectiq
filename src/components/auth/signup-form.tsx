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

export function SignupForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AuthErrorState>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("passwordTooShort");
      return;
    }
    setLoading(true);
    const cleanEmail = email.trim();
    const { data, error } = await createClient().auth.signUp({
      email: cleanEmail,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
    });
    if (error) {
      setError(error);
      setLoading(false);
      return;
    }
    if (data.session) {
      // Email confirmation is disabled in Supabase: the user is signed in already.
      router.replace("/dashboard");
      router.refresh();
      return;
    }
    // Supabase returns a user with no identities when the email is already registered.
    if (data.user && data.user.identities?.length === 0) {
      setError("userExists");
      setLoading(false);
      return;
    }
    setSentTo(cleanEmail);
    setLoading(false);
  }

  const footer = (
    <>
      {t.auth.haveAccount}{" "}
      <Link href="/login" className={authFooterLinkClass}>
        {t.auth.loginLink}
      </Link>
    </>
  );

  if (sentTo) {
    return (
      <AuthShell title={t.auth.checkEmailTitle} footer={footer}>
        <AuthAlert kind="success">{t.auth.checkEmail.replace("{email}", sentTo)}</AuthAlert>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t.auth.signupTitle} subtitle={t.auth.signupSubtitle} footer={footer}>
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
          hint={t.auth.passwordHint}
          autoComplete="new-password"
          minLength={6}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" size="lg" disabled={loading} className={authSubmitClass}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {loading ? t.auth.signingUp : t.auth.signupButton}
        </Button>
      </form>
    </AuthShell>
  );
}
