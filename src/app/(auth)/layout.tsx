import type { ReactNode } from "react";
import { Brand } from "@/components/shared/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-shell">
      <header className="auth-header">
        <Brand />
        <ThemeToggle />
      </header>
      <div className="auth-stage">
        <section className="auth-promise" aria-label="ClassSync introduction">
          <span>Private class workspace</span>
          <h1>Your class, finally organized.</h1>
          <p>
            Verified BSCS students and teaching staff get one reliable place for
            schedules, coursework, and updates.
          </p>
          <ul>
            <li>Server-verified sessions</li>
            <li>Administrator-approved membership</li>
            <li>Role and enrollment checks on every protected area</li>
          </ul>
        </section>
        {children}
      </div>
    </main>
  );
}
