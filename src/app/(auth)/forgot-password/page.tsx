import Link from "next/link";
import { PasswordResetForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <section className="auth-card" aria-labelledby="reset-title">
      <div className="auth-card-heading">
        <span>Account recovery</span>
        <h2 id="reset-title">Reset your password</h2>
        <p>We will send a short-lived recovery link if the account exists.</p>
      </div>
      <PasswordResetForm />
      <p className="auth-switch">
        <Link href="/login">Return to sign in</Link>
      </p>
    </section>
  );
}
