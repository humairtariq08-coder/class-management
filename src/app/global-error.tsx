"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/observability/client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => reportClientError(error), [error]);
  return (
    <html lang="en">
      <body>
        <main className="offline-shell">
          <section
            className="offline-card"
            aria-labelledby="global-error-title"
          >
            <p className="eyebrow">Service interruption</p>
            <h1 id="global-error-title">ClassSync needs to reload.</h1>
            <p>
              The error was recorded without your files, credentials, or class
              content.
            </p>
            <button type="button" onClick={reset}>
              Reload ClassSync
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
