# Deployment

The production target is Vercel with Supabase and Cloudflare R2 as managed dependencies.

1. Connect the repository to Vercel and select pnpm.
2. Set `pnpm build` as the build command and use the supported Node.js runtime.
3. Add public Supabase values and all server-only secrets to Preview/Production with appropriate separation.
4. Restrict Supabase database access and R2 API tokens to least privilege.
5. From Phase 3 onward, apply reviewed database migrations as an explicit release step before deploying compatible application code.
6. Verify the manifest, service worker scope, offline fallback, security headers, sign-in, protected reads, and signed upload/download flows on the deployed HTTPS origin.

## Supabase Auth checklist

1. Enable email/password authentication and require email verification.
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and the deployed `NEXT_PUBLIC_APP_URL` in Vercel. Legacy projects may temporarily use `NEXT_PUBLIC_SUPABASE_ANON_KEY` instead of a publishable key.
3. Add `http://localhost:3000/auth/callback` and the deployed HTTPS `/auth/callback` URL to the Supabase redirect allowlist.
4. Configure production SMTP; Supabase's trial sender is not a production mail service.
5. Bootstrap the first verified administrator using the trusted `app_metadata` documented in [Authorization](AUTHORIZATION.md), then use the in-app administration workspace for later approvals.
6. Keep the service-role key server-only and rotate it immediately if it is ever exposed.

Never put production credentials in `.env.example`, source control, client logs, build output, or screenshots. Rollback uses Vercel deployment rollback plus a forward database migration; destructive schema rollback is avoided.

Production backup, monitoring, incident response, performance, and readiness checklists are completed in Phase 7.
