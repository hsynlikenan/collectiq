import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm, LoginFormWithParams } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in · CollectIQ" };

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginFormWithParams />
    </Suspense>
  );
}
