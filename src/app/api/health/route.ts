import { sql } from "drizzle-orm";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  let database: "ok" | "unconfigured" | "unavailable" = "unconfigured";
  if (isDatabaseConfigured()) {
    try {
      await Promise.race([
        getDatabase().execute(sql`select 1 as healthy`),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("health check timeout")), 2_000),
        ),
      ]);
      database = "ok";
    } catch {
      database = "unavailable";
    }
  }
  const healthy = database !== "unavailable";
  return Response.json(
    {
      status: healthy ? "ok" : "degraded",
      database,
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
