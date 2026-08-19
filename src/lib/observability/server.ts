import "server-only";

type ErrorContext = {
  source: string;
  route?: string;
  method?: string;
  digest?: string;
  metadata?: Record<string, string | number | boolean | null>;
};

function errorName(error: unknown) {
  return error instanceof Error ? error.name : typeof error;
}

function safeDevelopmentMessage(error: unknown) {
  if (process.env.NODE_ENV === "production" || !(error instanceof Error)) {
    return undefined;
  }
  return error.message.slice(0, 300);
}

export function reportServerError(error: unknown, context: ErrorContext) {
  const record = {
    event: "classsync.server_error",
    occurredAt: new Date().toISOString(),
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
    errorName: errorName(error),
    message: safeDevelopmentMessage(error),
    source: context.source,
    route: context.route?.split("?")[0],
    method: context.method,
    digest: context.digest,
    metadata: context.metadata,
  };
  console.error(JSON.stringify(record));
}

export function reportOperationalEvent(
  event: string,
  metadata?: Record<string, string | number | boolean | null>,
) {
  console.info(
    JSON.stringify({
      event,
      occurredAt: new Date().toISOString(),
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "unknown",
      metadata,
    }),
  );
}
