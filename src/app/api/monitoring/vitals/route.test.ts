// @vitest-environment node

import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  consumeRateLimit: vi.fn(),
  reportOperationalEvent: vi.fn(),
  reportServerError: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/database/client", () => ({
  getDatabase: vi.fn(() => ({})),
  isDatabaseConfigured: vi.fn(() => true),
}));
vi.mock("@/lib/observability/server", () => ({
  reportOperationalEvent: mocks.reportOperationalEvent,
  reportServerError: mocks.reportServerError,
}));
vi.mock("@/server/services/rate-limit", () => ({
  consumeRateLimit: mocks.consumeRateLimit,
  requestIdentifier: vi.fn(() => "hashed-request-identifier"),
  RATE_LIMIT_POLICIES: {
    telemetry: { limit: 30, windowSeconds: 60 },
  },
}));

import { POST } from "./route";

describe("Web Vitals endpoint", () => {
  it("quietly drops telemetry when its rate-limit database is unavailable", async () => {
    mocks.consumeRateLimit.mockRejectedValueOnce(
      new Error("database connection unavailable"),
    );
    const response = await POST(
      new Request("https://classsync.test/api/monitoring/vitals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://classsync.test",
        },
        body: JSON.stringify({
          id: "v4-test",
          name: "LCP",
          value: 1_250,
          rating: "good",
          navigationType: "navigate",
        }),
      }),
    );

    expect(response.status).toBe(204);
    expect(mocks.reportOperationalEvent).not.toHaveBeenCalled();
    expect(mocks.reportServerError).toHaveBeenCalledWith(expect.any(Error), {
      source: "web_vitals_rate_limit",
    });
  });
});
