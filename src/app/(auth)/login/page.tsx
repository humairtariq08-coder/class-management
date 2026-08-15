import Link from "next/link";
import { LoginForm } from "@/components/auth/auth-forms";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export const metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const { message } = await searchParams;
  const configured = Boolean(getSupabasePublicConfig());
  return (
    <section className="auth-card" aria-labelledby="login-title">
      <div className="auth-card-heading">
        <span>Welcome back</span>
        <h2 id="login-title">Sign in to ClassSync</h2>
        <p>Use the verified email connected to your class registration.</p>
      </div>
      {message ? <p className="form-feedback error">{message}</p> : null}
      {!configured ? (
        <p className="form-feedback warning" role="status">
          Supabase credentials are not configured in this environment. The
          protected class area remains securely unavailable.
        </p>
      ) : null}
      <LoginForm />
      <p className="auth-switch">
        Need class access? <Link href="/register">Request an account</Link>
      </p>
    </section>
  );
}
