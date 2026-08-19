import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase } from "@/lib/database/client";
import { assertSameOrigin } from "@/lib/http/storage-api";
import { syncDeadlineReminders } from "@/server/services/notifications";
import { reportServerError } from "@/lib/observability/server";
import {
  assertRateLimit,
  RATE_LIMIT_POLICIES,
  RateLimitExceededError,
} from "@/server/services/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireActiveProfile();
    const db = getDatabase();
    await assertRateLimit(db, {
      identifier: actor.id,
      operation: "notification_sync",
      policy: RATE_LIMIT_POLICIES.notificationSync,
    });
    const created = await syncDeadlineReminders(db, actor.id);
    return Response.json(
      { created },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof RateLimitExceededError) {
      return Response.json(
        { error: error.message },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(error.retryAfterSeconds),
          },
        },
      );
    }
    reportServerError(error, {
      source: "notification_sync",
      route: "/api/notifications/sync",
      method: "POST",
    });
    return Response.json(
      { error: "Notification reminders could not be synchronized." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
}
