import "server-only";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const adminConfigSchema = z.object({
  url: z.url(),
  serviceRoleKey: z.string().min(1),
});

export function createAdminClient() {
  const parsed = adminConfigSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
  if (!parsed.success) return null;

  return createClient(parsed.data.url, parsed.data.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
