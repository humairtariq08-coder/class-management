# Deployment

The production target is Vercel with Supabase and Cloudflare R2 as managed dependencies.

1. Connect the repository to Vercel and select pnpm.
2. Set `pnpm build` as the build command and use the supported Node.js runtime.
3. Add public Supabase values and all server-only secrets to Preview/Production with appropriate separation.
4. Restrict Supabase database access and R2 API tokens to least privilege.
5. From Phase 3 onward, apply reviewed database migrations as an explicit release step before deploying compatible application code.
6. Verify the manifest, service worker scope, offline fallback, security headers, sign-in, protected reads, and signed upload/download flows on the deployed HTTPS origin.
7. Generate a unique `RATE_LIMIT_SECRET` of at least 32 random characters for each environment. Keep it server-only and stable across deployments so rate-limit identities remain consistent.
8. Apply the complete migration history through `0006_steady_micromacro.sql` with `DIRECT_URL` before deploying the Phase 7 application.
9. Configure an external monitor for `/api/health`, enable Vercel Observability/Runtime Logs, and review mobile Core Web Vitals after launch.
10. Review a Vercel Firewall rate-limit rule for broad automated abuse in addition to the application's account/operation-specific database limits.

## Cloudflare R2 checklist

1. Create a private bucket with its public development URL and custom public domains disabled.
2. Create an R2 S3 API token scoped to Object Read & Write for only that bucket.
3. Set `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_ENDPOINT` as server-only Vercel variables.
4. Apply the exact-origin `PUT` CORS policy from [Storage](STORAGE.md); include the checksum header.
5. Set `UPLOAD_URL_EXPIRY_SECONDS=600` and `DOWNLOAD_URL_EXPIRY_SECONDS=120`, or keep their validated defaults.
6. Redeploy after changing environment variables, then verify a course-resource upload, a student submission and receipt, an assigned-teacher download/export, an anonymous 401 response, another student's denial, and a blocked executable.

## Supabase Auth checklist

1. Enable email/password authentication and require email verification.
2. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and the deployed `NEXT_PUBLIC_APP_URL` in Vercel. Legacy projects may temporarily use `NEXT_PUBLIC_SUPABASE_ANON_KEY` instead of a publishable key.
3. Add `http://localhost:3000/auth/callback` and the deployed HTTPS `/auth/callback` URL to the Supabase redirect allowlist.
4. Configure production SMTP; Supabase's trial sender is not a production mail service.
5. Bootstrap the first verified administrator using the trusted `app_metadata` documented in [Authorization](AUTHORIZATION.md), then use the in-app administration workspace for later approvals.
6. Keep the service-role key server-only and rotate it immediately if it is ever exposed.

Never put production credentials in `.env.example`, source control, client logs, build output, or screenshots. Rollback uses Vercel deployment rollback plus a forward database migration; destructive schema rollback is avoided.

Before promotion, complete [Production readiness](PRODUCTION_READINESS.md), [Backup and recovery](BACKUP_RECOVERY.md), [Monitoring and operations](OPERATIONS.md), and [Incident response](INCIDENT_RESPONSE.md). Deployment is not approved while an external checklist item lacks evidence.
