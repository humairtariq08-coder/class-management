export function reportClientError(error: Error & { digest?: string }) {
  void fetch("/api/monitoring/errors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: error.name,
      digest: error.digest,
      path: window.location.pathname,
    }),
    keepalive: true,
  }).catch(() => undefined);
}
