import { resourceUploadCompletionSchema } from "@/features/storage/policy";
import { getDatabase } from "@/lib/database/client";
import {
  assertSameOrigin,
  assertStorageConfigured,
  assertStorageRateLimit,
  requireStorageProfile,
  storageErrorResponse,
} from "@/lib/http/storage-api";
import { completeResourceUpload } from "@/server/services/storage";
import { RATE_LIMIT_POLICIES } from "@/server/services/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertStorageConfigured();
    const profile = await requireStorageProfile();
    await assertStorageRateLimit(
      profile.id,
      "resource_upload",
      RATE_LIMIT_POLICIES.upload,
    );
    const input = resourceUploadCompletionSchema.parse(await request.json());
    const completed = await completeResourceUpload(
      getDatabase(),
      profile.id,
      input,
    );
    return Response.json(completed, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return storageErrorResponse(error);
  }
}
