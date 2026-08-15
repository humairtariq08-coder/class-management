import Link from "next/link";
import { RegistrationForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Request access" };

export default function RegisterPage() {
  return (
    <section className="auth-card" aria-labelledby="register-title">
      <div className="auth-card-heading">
        <span>BSCS Semester 5</span>
        <h2 id="register-title">Request class access</h2>
        <p>
          Registration never grants immediate access. Your email and
          registration number must be verified and approved.
        </p>
      </div>
      <RegistrationForm />
      <p className="auth-switch">
        Already registered? <Link href="/login">Sign in</Link>
      </p>
    </section>
  );
}
