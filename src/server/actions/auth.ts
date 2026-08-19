"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  loginSchema,
  registrationSchema,
  resetRequestSchema,
  updatePasswordSchema,
  type AuthFormState,
} from "@/features/auth/validation";
import { profileFromSupabaseUser } from "@/features/auth/profile";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { reportServerError } from "@/lib/observability/server";
import { createClient } from "@/lib/supabase/server";
import { writeAuditEvent } from "@/server/services/audit";
import {
  consumeRateLimit,
  type RateLimitPolicy,
  RATE_LIMIT_POLICIES,
  requestIdentifier,
} from "@/server/services/rate-limit";

function fieldErrors(error: { flatten(): { fieldErrors: unknown } }) {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

async function appBaseUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the current trusted request host.
    }
  }
  const requestOrigin = (await headers()).get("origin");
  if (requestOrigin) {
    try {
      return new URL(requestOrigin).origin;
    } catch {
      // Invalid origins are ignored and never copied into an email link.
    }
  }
  return "http://localhost:3000";
}

function configurationError(): AuthFormState {
  return {
    status: "error",
    message: "Sign-in is not configured for this environment yet.",
  };
}

async function authRateLimit(
  operation: string,
  policy: RateLimitPolicy,
): Promise<AuthFormState | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const requestHeaders = new Headers(await headers());
    const result = await consumeRateLimit(getDatabase(), {
      key: requestIdentifier(requestHeaders),
      operation,
      policy,
    });
    return result.allowed
      ? null
      : {
          status: "error",
          message: `Too many requests. Try again in ${result.retryAfterSeconds} seconds.`,
        };
  } catch (error) {
    reportServerError(error, {
      source: "auth_rate_limit",
      metadata: { operation },
    });
    return {
      status: "error",
      message:
        "ClassSync is temporarily unavailable. Please try again shortly.",
    };
  }
}

export async function loginAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { status: "error", errors: fieldErrors(parsed.error) };
  }
  const limited = await authRateLimit(
    "auth_login",
    RATE_LIMIT_POLICIES.authLogin,
  );
  if (limited) return limited;

  const supabase = await createClient();
  if (!supabase) return configurationError();

  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return {
      status: "error",
      message: "The email or password is incorrect.",
    };
  }

  const profile = profileFromSupabaseUser(data.user);
  writeAuditEvent({
    eventType: "AUTH_SIGNED_IN",
    actorId: profile.id,
    targetId: profile.id,
  });

  redirect(profile.accountState === "ACTIVE" ? "/" : "/pending");
}

export async function registerAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = registrationSchema.safeParse({
    fullName: formData.get("fullName"),
    registrationNumber: formData.get("registrationNumber"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { status: "error", errors: fieldErrors(parsed.error) };
  }
  const limited = await authRateLimit(
    "auth_registration",
    RATE_LIMIT_POLICIES.authRegistration,
  );
  if (limited) return limited;

  const supabase = await createClient();
  if (!supabase) return configurationError();

  const baseUrl = await appBaseUrl();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${baseUrl}/auth/callback?next=/pending`,
      data: {
        full_name: parsed.data.fullName,
        registration_number: parsed.data.registrationNumber,
      },
    },
  });
  if (error) {
    return {
      status: "error",
      message: "Registration could not be completed. Please try again later.",
    };
  }

  writeAuditEvent({
    eventType: "REGISTRATION_REQUESTED",
    actorId: data.user?.id ?? null,
    targetId: data.user?.id ?? null,
    metadata: { source: "self_service" },
  });

  return {
    status: "success",
    message:
      "Check your email to verify the account. Class access remains pending until an administrator approves your registration.",
  };
}

export async function requestPasswordResetAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resetRequestSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { status: "error", errors: fieldErrors(parsed.error) };
  }
  const limited = await authRateLimit(
    "auth_recovery",
    RATE_LIMIT_POLICIES.authRecovery,
  );
  if (limited) return limited;

  const supabase = await createClient();
  if (!supabase) return configurationError();

  const baseUrl = await appBaseUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    { redirectTo: `${baseUrl}/auth/callback?next=/update-password` },
  );
  if (error) {
    return {
      status: "error",
      message: "The reset email could not be sent. Please try again later.",
    };
  }

  return {
    status: "success",
    message:
      "If an account exists for that email, a password reset link is on its way.",
  };
}

export async function updatePasswordAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = updatePasswordSchema.safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) {
    return { status: "error", errors: fieldErrors(parsed.error) };
  }

  const supabase = await createClient();
  if (!supabase) return configurationError();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    return {
      status: "error",
      message: "Your password could not be updated. Request a new reset link.",
    };
  }
  return { status: "success", message: "Password updated. You can continue." };
}

export async function signOutAction() {
  const supabase = await createClient();
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    await supabase.auth.signOut();
    writeAuditEvent({
      eventType: "AUTH_SIGNED_OUT",
      actorId: data.user?.id ?? null,
      targetId: data.user?.id ?? null,
    });
  }
  redirect("/login");
}
