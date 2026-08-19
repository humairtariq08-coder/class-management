import { z } from "zod";
import { getDatabase } from "@/lib/database/client";
import {
  assertStorageConfigured,
  assertStorageRateLimit,
  requireStorageProfile,
  storageErrorResponse,
} from "@/lib/http/storage-api";
import { authorizeDocumentDownload } from "@/server/services/storage";
import { RATE_LIMIT_POLICIES } from "@/server/services/rate-limit";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    assertStorageConfigured();
    const profile = await requireStorageProfile();
    await assertStorageRateLimit(
      profile.id,
      "document_download",
      RATE_LIMIT_POLICIES.download,
    );
    const documentId = z.uuid().parse((await params).documentId);
    const url = await authorizeDocumentDownload(
      getDatabase(),
      profile.id,
      documentId,
    );
    return Response.redirect(url, 302);
  } catch (error) {
    return storageErrorResponse(error);
  }
}
