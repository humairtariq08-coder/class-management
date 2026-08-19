import "server-only";

import { ZodError } from "zod";
import { activeAccountDecision } from "@/features/auth/policy";
import { getCurrentProfile } from "@/lib/auth/session";
import { isDatabaseConfigured } from "@/lib/database/client";
import { getDatabase } from "@/lib/database/client";
import { isR2Configured } from "@/lib/r2/environment";
import { reportServerError } from "@/lib/observability/server";
import { StorageServiceError } from "@/server/services/storage";
import {
  assertRateLimit,
  type RateLimitPolicy,
  RateLimitExceededError,
} from "@/server/services/rate-limit";

export class StorageApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "StorageApiError";
    this.status = status;
    this.code = code;
  }
}

export function assertStorageConfigured() {
  if (!isDatabaseConfigured() || !isR2Configured()) {
    throw new StorageApiError(
      503,
      "STORAGE_NOT_CONFIGURED",
      "Private storage is not configured.",
    );
  }
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    throw new StorageApiError(
      403,
      "ORIGIN_REJECTED",
      "The upload request origin was rejected.",
    );
  }
}

export async function requireStorageProfile() {
  const profile = await getCurrentProfile();
  if (!profile) {
    throw new StorageApiError(401, "AUTH_REQUIRED", "Sign in to continue.");
  }
  if (!activeAccountDecision(profile).allowed) {
    throw new StorageApiError(
      403,
      "ACTIVE_ACCOUNT_REQUIRED",
      "An active account is required.",
    );
  }
  return profile;
}

export async function assertStorageRateLimit(
  profileId: string,
  operation: string,
  policy: RateLimitPolicy,
) {
  return assertRateLimit(getDatabase(), {
    identifier: profileId,
    operation,
    policy,
  });
}

export function storageErrorResponse(error: unknown) {
  if (error instanceof StorageApiError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (error instanceof StorageServiceError) {
    if (error.status >= 500) {
      reportServerError(error, { source: "storage_api" });
    }
    return Response.json(
      { error: error.message, code: error.code },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (error instanceof RateLimitExceededError) {
    return Response.json(
      { error: error.message, code: "RATE_LIMITED" },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(error.retryAfterSeconds),
        },
      },
    );
  }
  if (error instanceof ZodError) {
    return Response.json(
      {
        error: "Review the selected file and resource details.",
        code: "INVALID_INPUT",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  reportServerError(error, { source: "storage_api" });
  return Response.json(
    {
      error: "Private storage is temporarily unavailable.",
      code: "STORAGE_ERROR",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
