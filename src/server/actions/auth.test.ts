// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consumeRateLimit: vi.fn(),
  createClient: vi.fn(),
  reportServerError: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ "x-forwarded-for": "192.0.2.1" })),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/database/client", () => ({
  getDatabase: vi.fn(() => ({})),
  isDatabaseConfigured: vi.fn(() => true),
}));
vi.mock("@/lib/observability/server", () => ({
  reportServerError: mocks.reportServerError,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));
vi.mock("@/server/services/audit", () => ({ writeAuditEvent: vi.fn() }));
vi.mock("@/server/services/rate-limit", () => ({
  consumeRateLimit: mocks.consumeRateLimit,
  requestIdentifier: vi.fn(() => "hashed-request-identifier"),
  RATE_LIMIT_POLICIES: {
    authLogin: { limit: 5, windowSeconds: 900 },
    authRegistration: { limit: 5, windowSeconds: 3600 },
    authRecovery: { limit: 3, windowSeconds: 3600 },
  },
}));

import { registerAction } from "./auth";

describe("authentication actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns an inline service error when the rate-limit database is unavailable", async () => {
    mocks.consumeRateLimit.mockRejectedValueOnce(
      new Error("database connection unavailable"),
    );
    const formData = new FormData();
    formData.set("fullName", "Test Student");
    formData.set("registrationNumber", "FA22-BCS-999");
    formData.set("email", "student@example.edu");
    formData.set("password", "StrongPass123");

    await expect(registerAction({ status: "idle" }, formData)).resolves.toEqual(
      {
        status: "error",
        message:
          "ClassSync is temporarily unavailable. Please try again shortly.",
      },
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.reportServerError).toHaveBeenCalledWith(expect.any(Error), {
      source: "auth_rate_limit",
      metadata: { operation: "auth_registration" },
    });
  });
});
