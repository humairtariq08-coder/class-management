import { buildContentSecurityPolicy, buildSecurityHeaders } from "./headers";

describe("production security headers", () => {
  it("denies embedding and active mixed content", () => {
    const headers = new Map(
      buildSecurityHeaders(false).map(({ key, value }) => [key, value]),
    );
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Strict-Transport-Security")).toContain("max-age=");
    expect(headers.get("Content-Security-Policy")).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers.get("Content-Security-Policy")).toContain(
      "upgrade-insecure-requests",
    );
  });

  it("allows only the required Supabase and R2 connection origins", () => {
    const policy = buildContentSecurityPolicy(false);
    expect(policy).toContain("https://*.supabase.co");
    expect(policy).toContain("https://*.r2.cloudflarestorage.com");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toContain("'unsafe-eval'");
  });
});
