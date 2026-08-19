import { submissionUploadRequestSchema } from "@/features/submissions/policy";
import {
  assertSameOrigin,
  assertStorageConfigured,
  assertStorageRateLimit,
  requireStorageProfile,
  storageErrorResponse,
} from "@/lib/http/storage-api";
import { getDatabase } from "@/lib/database/client";
import { beginSubmissionUpload } from "@/server/services/submissions";
import { RATE_LIMIT_POLICIES } from "@/server/services/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertStorageConfigured();
    const profile = await requireStorageProfile();
    await assertStorageRateLimit(
      profile.id,
      "submission_upload",
      RATE_LIMIT_POLICIES.upload,
    );
    const input = submissionUploadRequestSchema.parse(await request.json());
    const upload = await beginSubmissionUpload(
      getDatabase(),
      profile.id,
      input,
    );
    return Response.json(upload, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return storageErrorResponse(error);
  }
}
