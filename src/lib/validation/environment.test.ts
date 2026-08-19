import { parseServerEnvironment } from "./environment";

const validEnvironment = {
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "server-only-service-key",
  DATABASE_URL: "postgresql://database.example/classsync",
  DIRECT_URL: "postgresql://database.example/classsync",
  RATE_LIMIT_SECRET: "test-rate-limit-secret-at-least-32-characters",
  CLOUDFLARE_ACCOUNT_ID: "account-id",
  R2_ACCESS_KEY_ID: "access-key",
  R2_SECRET_ACCESS_KEY: "secret-key",
  R2_BUCKET_NAME: "classsync-private",
  R2_ENDPOINT: "https://account-id.r2.cloudflarestorage.com",
};

describe("server environment validation", () => {
  it("applies safe expiry and timezone defaults", () => {
    const environment = parseServerEnvironment(validEnvironment);
    expect(environment.UPLOAD_URL_EXPIRY_SECONDS).toBe(600);
    expect(environment.DOWNLOAD_URL_EXPIRY_SECONDS).toBe(120);
    expect(environment.DEFAULT_TIMEZONE).toBe("Asia/Karachi");
  });

  it("accepts the current Supabase publishable key", () => {
    const environment = parseServerEnvironment({
      ...validEnvironment,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    });
    expect(environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBe(
      "sb_publishable_test",
    );
  });

  it("rejects missing private credentials without exposing their values", () => {
    const invalidEnvironment = {
      ...validEnvironment,
      R2_SECRET_ACCESS_KEY: "",
    };
    expect(() => parseServerEnvironment(invalidEnvironment)).toThrow(
      "Invalid server environment configuration: R2_SECRET_ACCESS_KEY",
    );
  });

  it("rejects insecure remote endpoints", () => {
    const invalidEnvironment = {
      ...validEnvironment,
      R2_ENDPOINT: "http://example.com",
    };
    expect(() => parseServerEnvironment(invalidEnvironment)).toThrow(
      "Invalid server environment configuration: R2_ENDPOINT",
    );
  });
});
