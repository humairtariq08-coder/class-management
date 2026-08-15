"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { initialAuthFormState } from "@/features/auth/validation";
import {
  loginAction,
  registerAction,
  requestPasswordResetAction,
  updatePasswordAction,
} from "@/server/actions/auth";

function Feedback({ state }: { state: typeof initialAuthFormState }) {
  if (!state.message) return null;
  return (
    <p
      className={`form-feedback ${state.status}`}
      role={state.status === "error" ? "alert" : "status"}
    >
      {state.message}
    </p>
  );
}

function FieldErrors({ errors }: { errors: string[] | undefined }) {
  return errors?.length ? (
    <ul className="field-errors">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  ) : null;
}

export function LoginForm() {
  const [state, action, pending] = useActionState(
    loginAction,
    initialAuthFormState,
  );
  return (
    <form action={action} className="auth-form">
      <label htmlFor="login-email">Email address</label>
      <Input
        autoComplete="email"
        id="login-email"
        name="email"
        type="email"
        required
      />
      <FieldErrors errors={state.errors?.email} />
      <div className="label-row">
        <label htmlFor="login-password">Password</label>
        <Link href="/forgot-password">Forgot password?</Link>
      </div>
      <Input
        autoComplete="current-password"
        id="login-password"
        name="password"
        type="password"
        required
      />
      <FieldErrors errors={state.errors?.password} />
      <Feedback state={state} />
      <Button disabled={pending} type="submit">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export function RegistrationForm() {
  const [state, action, pending] = useActionState(
    registerAction,
    initialAuthFormState,
  );
  return (
    <form action={action} className="auth-form">
      <label htmlFor="register-name">Full name</label>
      <Input autoComplete="name" id="register-name" name="fullName" required />
      <FieldErrors errors={state.errors?.fullName} />
      <label htmlFor="registration-number">Registration number</label>
      <Input
        autoCapitalize="characters"
        id="registration-number"
        name="registrationNumber"
        required
      />
      <FieldErrors errors={state.errors?.registrationNumber} />
      <label htmlFor="register-email">University email</label>
      <Input
        autoComplete="email"
        id="register-email"
        name="email"
        type="email"
        required
      />
      <FieldErrors errors={state.errors?.email} />
      <label htmlFor="register-password">Password</label>
      <Input
        aria-describedby="password-help"
        autoComplete="new-password"
        id="register-password"
        name="password"
        type="password"
        required
      />
      <small id="password-help">
        At least 10 characters with uppercase, lowercase, and a number.
      </small>
      <FieldErrors errors={state.errors?.password} />
      <Feedback state={state} />
      <Button disabled={pending || state.status === "success"} type="submit">
        {pending ? "Requesting access…" : "Request class access"}
      </Button>
    </form>
  );
}

export function PasswordResetForm() {
  const [state, action, pending] = useActionState(
    requestPasswordResetAction,
    initialAuthFormState,
  );
  return (
    <form action={action} className="auth-form">
      <label htmlFor="reset-email">Email address</label>
      <Input
        autoComplete="email"
        id="reset-email"
        name="email"
        type="email"
        required
      />
      <FieldErrors errors={state.errors?.email} />
      <Feedback state={state} />
      <Button disabled={pending} type="submit">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

export function UpdatePasswordForm() {
  const [state, action, pending] = useActionState(
    updatePasswordAction,
    initialAuthFormState,
  );
  return (
    <form action={action} className="auth-form">
      <label htmlFor="new-password">New password</label>
      <Input
        autoComplete="new-password"
        id="new-password"
        name="password"
        type="password"
        required
      />
      <FieldErrors errors={state.errors?.password} />
      <label htmlFor="confirm-password">Confirm password</label>
      <Input
        autoComplete="new-password"
        id="confirm-password"
        name="confirmation"
        type="password"
        required
      />
      <FieldErrors errors={state.errors?.confirmation} />
      <Feedback state={state} />
      <Button disabled={pending} type="submit">
        {pending ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}
