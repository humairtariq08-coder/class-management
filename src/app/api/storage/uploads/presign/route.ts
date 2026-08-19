import { resourceUploadRequestSchema } from "@/features/storage/policy";
import { getDatabase } from "@/lib/database/client";
import {
  assertSameOrigin,
  assertStorageConfigured,
  assertStorageRateLimit,
  requireStorageProfile,
  storageErrorResponse,
} from "@/lib/http/storage-api";
import { beginResourceUpload } from "@/server/services/storage";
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
    const input = resourceUploadRequestSchema.parse(await request.json());
    const upload = await beginResourceUpload(getDatabase(), profile.id, input);
    return Response.json(upload, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return storageErrorResponse(error);
  }
}
