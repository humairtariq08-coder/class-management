"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="offline-shell">
      <section className="offline-card" aria-labelledby="error-title">
        <span className="offline-icon">
          <AlertTriangle aria-hidden="true" />
        </span>
        <p className="eyebrow">Something went wrong</p>
        <h1 id="error-title">ClassSync could not load this page.</h1>
        <p>
          Please try again. If the problem continues, share the time it happened
          with the class representative.
        </p>
        <Button onClick={reset}>
          <RotateCcw aria-hidden="true" size={18} /> Try again
        </Button>
      </section>
    </main>
  );
}
