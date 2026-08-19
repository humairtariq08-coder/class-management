import { z } from "zod";
import {
  assertStorageConfigured,
  assertStorageRateLimit,
  requireStorageProfile,
  storageErrorResponse,
} from "@/lib/http/storage-api";
import { getDatabase } from "@/lib/database/client";
import { getSubmissionMetadataCsv } from "@/server/services/submissions";
import { RATE_LIMIT_POLICIES } from "@/server/services/rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    assertStorageConfigured();
    const profile = await requireStorageProfile();
    await assertStorageRateLimit(
      profile.id,
      "submission_export",
      RATE_LIMIT_POLICIES.download,
    );
    const assignmentId = z
      .uuid()
      .parse(new URL(request.url).searchParams.get("assignmentId"));
    const exportFile = await getSubmissionMetadataCsv(
      getDatabase(),
      profile.id,
      assignmentId,
    );
    return new Response(exportFile.csv, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exportFile.fileName}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return storageErrorResponse(error);
  }
}
