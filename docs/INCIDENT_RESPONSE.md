# Incident response

## Severity

- **SEV-1:** unauthorized data access, leaked credential, widespread submission loss, or production unavailable during an active deadline.
- **SEV-2:** major workflow unavailable with a workaround, repeated upload failures, or incorrect grades/notifications affecting multiple users.
- **SEV-3:** isolated user failure, cosmetic/accessibility regression, or non-critical degradation.

## Response

1. Name an incident lead and record the start time, affected roles/courses, and observed symptoms.
2. Contain first: revoke exposed keys, suspend affected accounts, disable a risky endpoint with Vercel Firewall, or roll back the application deployment.
3. Preserve structured logs and audit records. Do not copy private submissions or secrets into the incident record.
4. Communicate a factual status and next update time through the approved class channel. Do not speculate about cause or expose another student's data.
5. Recover using a forward database migration or the documented backup procedure.
6. Verify authorization, data integrity, uploads, receipts, grades, and notifications before closing.
7. Complete a blameless review with corrective actions, owners, and dates.

For suspected credential exposure, rotate the Supabase service-role key, database credentials, R2 token, and rate-limit secret as applicable, then redeploy all environments that held the old values.
