import type { Instrumentation } from "next";

export function register() {
  console.info(
    JSON.stringify({
      event: "classsync.runtime_started",
      occurredAt: new Date().toISOString(),
      runtime: process.env.NEXT_RUNTIME ?? "unknown",
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
    }),
  );
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportServerError } = await import("@/lib/observability/server");
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String(error.digest)
      : undefined;
  reportServerError(error, {
    source: context.routeType,
    route: request.path,
    method: request.method,
    ...(digest ? { digest } : {}),
    metadata: { routePath: context.routePath },
  });
};
