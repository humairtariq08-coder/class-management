import "server-only";

import { z } from "zod";

const r2EnvironmentSchema = z.object({
  CLOUDFLARE_ACCOUNT_ID: z.string().trim().min(1),
  R2_ACCESS_KEY_ID: z.string().trim().min(1),
  R2_SECRET_ACCESS_KEY: z.string().trim().min(1),
  R2_BUCKET_NAME: z.string().trim().min(1),
  R2_ENDPOINT: z.url().startsWith("https://"),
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
});

export type R2Environment = z.infer<typeof r2EnvironmentSchema>;

let cachedEnvironment: R2Environment | undefined;

export function isR2Configured() {
  return r2EnvironmentSchema.safeParse(process.env).success;
}

export function getR2Environment(): R2Environment {
  cachedEnvironment ??= r2EnvironmentSchema.parse(process.env);
  return cachedEnvironment;
}
