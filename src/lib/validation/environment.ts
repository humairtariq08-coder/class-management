import { z } from "zod";

const url = z
  .url()
  .refine(
    (value) =>
      value.startsWith("https://") || value.startsWith("http://localhost"),
    {
      message: "Must use HTTPS, except for localhost development URLs",
    },
  );

export const serverEnvironmentSchema = z
  .object({
    NEXT_PUBLIC_APP_URL: url,
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
    DATABASE_URL: z.string().min(1),
    DIRECT_URL: z.string().min(1),
    RATE_LIMIT_SECRET: z.string().min(32),
    CLOUDFLARE_ACCOUNT_ID: z.string().min(1),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_BUCKET_NAME: z.string().min(1),
    R2_ENDPOINT: url,
    UPLOAD_URL_EXPIRY_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .max(3600)
      .default(600),
    DOWNLOAD_URL_EXPIRY_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .max(600)
      .default(120),
    DEFAULT_TIMEZONE: z.string().default("Asia/Karachi"),
  })
  .refine(
    (environment) =>
      Boolean(
        environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
        environment.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      ),
    {
      path: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
      message: "A Supabase publishable or legacy anon key is required",
    },
  );

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;

export function parseServerEnvironment(
  input: Record<string, string | undefined>,
): ServerEnvironment {
  const result = serverEnvironmentSchema.safeParse(input);

  if (!result.success) {
    const fields = result.error.issues
      .map((issue) => issue.path.join("."))
      .filter(Boolean)
      .join(", ");
    throw new Error(`Invalid server environment configuration: ${fields}`);
  }

  return result.data;
}

let cachedEnvironment: ServerEnvironment | undefined;

export function getServerEnvironment(): ServerEnvironment {
  cachedEnvironment ??= parseServerEnvironment(process.env);
  return cachedEnvironment;
}
