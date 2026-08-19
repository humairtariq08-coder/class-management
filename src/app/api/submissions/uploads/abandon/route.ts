import { submissionUploadAbandonmentSchema } from "@/features/submissions/policy";
import {
  assertSameOrigin,
  assertStorageConfigured,
  assertStorageRateLimit,
  requireStorageProfile,
  storageErrorResponse,
} from "@/lib/http/storage-api";
import { getDatabase } from "@/lib/database/client";
import { abandonSubmissionUpload } from "@/server/services/submissions";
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
    const input = submissionUploadAbandonmentSchema.parse(await request.json());
    await abandonSubmissionUpload(getDatabase(), profile.id, input);
    return Response.json(
      { abandoned: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return storageErrorResponse(error);
  }
}
