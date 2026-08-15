import Link from "next/link";
import { UpdatePasswordForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Choose a new password" };
export const dynamic = "force-dynamic";

export default function UpdatePasswordPage() {
  return (
    <section className="auth-card" aria-labelledby="update-password-title">
      <div className="auth-card-heading">
        <span>Secure recovery</span>
        <h2 id="update-password-title">Choose a new password</h2>
        <p>Use a password you do not use for another service.</p>
      </div>
      <UpdatePasswordForm />
      <p className="auth-switch">
        <Link href="/login">Return to sign in</Link>
      </p>
    </section>
  );
}
