import { ShieldX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Access denied" };

export default function UnauthorizedPage() {
  return (
    <section className="auth-card status-card" aria-labelledby="denied-title">
      <span className="status-card-icon danger">
        <ShieldX aria-hidden="true" size={28} />
      </span>
      <div className="auth-card-heading">
        <span>Access denied</span>
        <h2 id="denied-title">You do not have permission for that area</h2>
        <p>
          ClassSync checks your current role and enrollment on the server. Ask
          an administrator if you believe your access is incorrect.
        </p>
      </div>
      <Button asChild>
        <Link href="/">Return to your dashboard</Link>
      </Button>
    </section>
  );
}
