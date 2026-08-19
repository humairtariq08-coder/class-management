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

const webVitalSchema = z.object({
  id: z.string().max(200),
  name: z.enum(["CLS", "FCP", "INP", "LCP", "TTFB"]),
  value: z.number().finite().nonnegative(),
  rating: z.enum(["good", "needs-improvement", "poor"]),
  navigationType: z.string().max(80),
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
          operation: "web_vitals_report",
          policy: RATE_LIMIT_POLICIES.telemetry,
        });
      } catch (error) {
        reportServerError(error, { source: "web_vitals_rate_limit" });
        return new Response(null, { status: 204 });
      }
      if (!result.allowed) return new Response(null, { status: 429 });
    }
    const input = webVitalSchema.parse(await request.json());
    reportOperationalEvent("classsync.web_vital", input);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
