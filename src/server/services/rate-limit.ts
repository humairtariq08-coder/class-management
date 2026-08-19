import "server-only";

import { createHmac } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import type { ClassSyncDatabase } from "@/lib/database/connection";
import { rateLimitBuckets } from "@/lib/database/schema";

export type RateLimitPolicy = {
  limit: number;
  windowSeconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export class RateLimitExceededError extends Error {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("Too many requests. Please wait and try again.");
    this.name = "RateLimitExceededError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

function secret() {
  const configured = process.env.RATE_LIMIT_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("RATE_LIMIT_SECRET is required in production.");
  }
  return "classsync-local-rate-limit";
}

export function rateLimitKey(identifier: string) {
  return createHmac("sha256", secret()).update(identifier).digest("hex");
}

export function requestIdentifier(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const value =
    forwarded ||
    headers.get("x-real-ip") ||
    headers.get("cf-connecting-ip") ||
    "unknown-client";
  return rateLimitKey(`request:${value}`);
}

export async function consumeRateLimit(
  db: ClassSyncDatabase,
  input: {
    key: string;
    operation: string;
    policy: RateLimitPolicy;
    now?: Date;
  },
): Promise<RateLimitResult> {
  const now = input.now ?? new Date();
  const windowMilliseconds = input.policy.windowSeconds * 1_000;
  const windowStart = new Date(
    Math.floor(now.getTime() / windowMilliseconds) * windowMilliseconds,
  );
  const expiresAt = new Date(windowStart.getTime() + windowMilliseconds * 2);
  const [bucket] = await db
    .insert(rateLimitBuckets)
    .values({
      bucketKey: input.key,
      operation: input.operation,
      windowStart,
      hits: 1,
      expiresAt,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        rateLimitBuckets.bucketKey,
        rateLimitBuckets.operation,
        rateLimitBuckets.windowStart,
      ],
      set: {
        hits: sql`${rateLimitBuckets.hits} + 1`,
        expiresAt,
        updatedAt: now,
      },
    })
    .returning({ hits: rateLimitBuckets.hits });
  const hits = bucket?.hits ?? input.policy.limit + 1;
  if (hits === 1) {
    await db
      .delete(rateLimitBuckets)
      .where(lt(rateLimitBuckets.expiresAt, now));
  }
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil(
      (windowStart.getTime() + windowMilliseconds - now.getTime()) / 1_000,
    ),
  );
  return {
    allowed: hits <= input.policy.limit,
    remaining: Math.max(0, input.policy.limit - hits),
    retryAfterSeconds,
  };
}

export async function assertRateLimit(
  db: ClassSyncDatabase,
  input: {
    identifier: string;
    operation: string;
    policy: RateLimitPolicy;
  },
) {
  const result = await consumeRateLimit(db, {
    key: rateLimitKey(input.identifier),
    operation: input.operation,
    policy: input.policy,
  });
  if (!result.allowed) {
    throw new RateLimitExceededError(result.retryAfterSeconds);
  }
  return result;
}

export const RATE_LIMIT_POLICIES = {
  authLogin: { limit: 5, windowSeconds: 15 * 60 },
  authRegistration: { limit: 5, windowSeconds: 60 * 60 },
  authRecovery: { limit: 3, windowSeconds: 60 * 60 },
  mutation: { limit: 60, windowSeconds: 5 * 60 },
  upload: { limit: 30, windowSeconds: 5 * 60 },
  download: { limit: 120, windowSeconds: 60 },
  notificationSync: { limit: 12, windowSeconds: 60 },
  telemetry: { limit: 30, windowSeconds: 60 },
} satisfies Record<string, RateLimitPolicy>;
