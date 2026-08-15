import { Clock3, MailCheck, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth/session";
import { signOutAction } from "@/server/actions/auth";

export const metadata = { title: "Approval pending" };
export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const profile = await getCurrentProfile();
  if (profile?.emailVerified && profile.accountState === "ACTIVE")
    redirect("/");

  return (
    <section className="auth-card status-card" aria-labelledby="pending-title">
      <span className="status-card-icon warning">
        <Clock3 aria-hidden="true" size={27} />
      </span>
      <div className="auth-card-heading">
        <span>Registration received</span>
        <h2 id="pending-title">Approval is pending</h2>
        <p>
          Class content stays locked until both email verification and roster
          approval are complete.
        </p>
      </div>
      <ol className="approval-steps">
        <li className={profile?.emailVerified ? "complete" : ""}>
          <MailCheck aria-hidden="true" size={19} />
          <div>
            <strong>Verify your email</strong>
            <span>
              {profile?.emailVerified ? "Complete" : "Check your inbox"}
            </span>
          </div>
        </li>
        <li>
          <ShieldCheck aria-hidden="true" size={19} />
          <div>
            <strong>Roster approval</strong>
            <span>Administrator review required</span>
          </div>
        </li>
      </ol>
      {profile ? (
        <form action={signOutAction}>
          <Button variant="outline" type="submit">
            Sign out
          </Button>
        </form>
      ) : (
        <Button asChild>
          <a href="/login">Return to sign in</a>
        </Button>
      )}
    </section>
  );
}
