import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/server/actions/auth";

export const metadata = { title: "Account restricted" };

export default function AccountRestrictedPage() {
  return (
    <section
      className="auth-card status-card"
      aria-labelledby="restricted-title"
    >
      <span className="status-card-icon danger">
        <LockKeyhole aria-hidden="true" size={28} />
      </span>
      <div className="auth-card-heading">
        <span>Account restricted</span>
        <h2 id="restricted-title">Class access is currently unavailable</h2>
        <p>
          Suspended, graduated, and archived accounts cannot open protected
          class records. Contact the ClassSync administrator for review.
        </p>
      </div>
      <form action={signOutAction}>
        <Button variant="outline" type="submit">
          Sign out
        </Button>
      </form>
    </section>
  );
}
