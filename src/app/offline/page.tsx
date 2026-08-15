import { CloudOff, RotateCcw } from "lucide-react";
import Link from "next/link";

export const metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <main className="offline-shell">
      <section className="offline-card" aria-labelledby="offline-title">
        <span className="offline-icon">
          <CloudOff aria-hidden="true" />
        </span>
        <p className="eyebrow">You are offline</p>
        <h1 id="offline-title">ClassSync cannot reach the network.</h1>
        <p>
          Previously viewed information may still be available. Uploads and
          submissions are never marked complete until the server confirms them.
        </p>
        <Link className="primary-action" href="/">
          <RotateCcw aria-hidden="true" size={18} /> Try again
        </Link>
      </section>
    </main>
  );
}
