import { ArrowLeft, SearchX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="offline-shell">
      <section className="offline-card" aria-labelledby="not-found-title">
        <span className="offline-icon">
          <SearchX aria-hidden="true" />
        </span>
        <p className="eyebrow">Page not found</p>
        <h1 id="not-found-title">That ClassSync page does not exist.</h1>
        <p>The link may be out of date, or the page may have moved.</p>
        <Button asChild>
          <Link href="/">
            <ArrowLeft aria-hidden="true" size={18} /> Return home
          </Link>
        </Button>
      </section>
    </main>
  );
}
