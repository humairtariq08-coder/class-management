import { uploadAbandonmentSchema } from "@/features/storage/policy";
import { getDatabase } from "@/lib/database/client";
import {
  assertSameOrigin,
  assertStorageConfigured,
  assertStorageRateLimit,
  requireStorageProfile,
  storageErrorResponse,
} from "@/lib/http/storage-api";
import { abandonResourceUpload } from "@/server/services/storage";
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
    const input = uploadAbandonmentSchema.parse(await request.json());
    await abandonResourceUpload(getDatabase(), profile.id, input);
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return storageErrorResponse(error);
  }
}
