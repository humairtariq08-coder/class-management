import { z } from "zod";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { assertSameOrigin } from "@/lib/http/storage-api";
import {
  reportOperationalEvent,
  reportServerError,
} from "@/lib/observability/server";
import {
  consumeRateLimit,
  RATE_LIMIT_POLICIES,
  requestIdentifier,
} from "@/server/services/rate-limit";

const clientErrorSchema = z.object({
  name: z.string().trim().min(1).max(100),
  digest: z.string().trim().max(200).optional(),
  path: z.string().startsWith("/").max(500),
});

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    if (isDatabaseConfigured()) {
      let result;
      try {
        result = await consumeRateLimit(getDatabase(), {
          key: requestIdentifier(request.headers),
          operation: "client_error_report",
          policy: RATE_LIMIT_POLICIES.telemetry,
        });
      } catch (error) {
        reportServerError(error, { source: "client_error_rate_limit" });
        return new Response(null, { status: 204 });
      }
      if (!result.allowed) return new Response(null, { status: 429 });
    }
    const input = clientErrorSchema.parse(await request.json());
    reportOperationalEvent("classsync.client_error", {
      name: input.name,
      digest: input.digest ?? null,
      path: input.path.split("?")[0]!,
    });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
