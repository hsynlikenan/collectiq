import type { AuthError } from "@supabase/supabase-js";
import type { Dictionary } from "@/lib/i18n";

export type AuthErrorKey = keyof Dictionary["auth"]["errors"];
/** Stored un-translated so the message follows the TR/EN toggle. */
export type AuthErrorState = AuthError | Error | AuthErrorKey | null;

/** Map Supabase Auth error codes to localized, user-friendly messages. */
export function authErrorMessage(error: Exclude<AuthErrorState, null>, t: Dictionary): string {
  const e = t.auth.errors;
  if (typeof error === "string") return e[error];
  const code = "code" in error ? (error as AuthError).code : undefined;
  switch (code) {
    case "invalid_credentials":
      return e.invalidCredentials;
    case "email_not_confirmed":
      return e.emailNotConfirmed;
    case "user_already_exists":
    case "email_exists":
      return e.userExists;
    case "weak_password":
      return e.weakPassword;
    case "same_password":
      return e.samePassword;
    case "session_not_found":
    case "session_expired":
      return e.sessionMissing;
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return e.rateLimit;
  }
  if (error.name === "AuthSessionMissingError") return e.sessionMissing;
  return error.message || e.generic;
}
