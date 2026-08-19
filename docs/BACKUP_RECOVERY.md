# Backup and recovery

## Recovery objectives

- Pilot baseline: recovery point objective (RPO) of 24 hours and recovery time objective (RTO) of 4 hours.
- Recommended production target: enable Supabase Point-in-Time Recovery and target an RPO of 5 minutes and RTO of 2 hours.
- Keep database backups and R2 object backups separate. A PostgreSQL restore does not restore file bytes stored in R2.

## PostgreSQL protection

1. Confirm the Supabase plan's automatic backup retention in **Database → Backups**. Supabase documents daily managed backups for Pro, Team, and Enterprise, while free projects require regular logical exports: <https://supabase.com/docs/guides/platform/backups>.
2. Enable Point-in-Time Recovery before the full-class launch if the selected plan and recovery objective require it.
3. Create an encrypted logical export before every schema migration and at least weekly during the pilot. Use the direct connection from a secured administrator workstation, never the pooled runtime connection.
4. Store exports in an access-controlled location separate from the Supabase project. Do not put exports in the application repository or the public R2 bucket.
5. Record the backup timestamp, migration journal version, operator, encryption location, and successful checksum verification.

Example logical backup from a secured shell:

```bash
pg_dump "$DIRECT_URL" --format=custom --no-owner --file=classsync-YYYYMMDD.dump
```

Do not paste `DIRECT_URL` into tickets, logs, documentation, or command history shared with others.

## R2 object protection

1. Keep the primary bucket private and its API token limited to that bucket.
2. Apply a time-bounded R2 bucket lock to active submission/resource prefixes where the class retention policy permits it. Cloudflare documents that bucket locks prevent deletion and overwriting for the configured retention period: <https://developers.cloudflare.com/r2/buckets/bucket-locks/>.
3. Maintain a scheduled copy of active objects and an export of their PostgreSQL metadata in a separate restricted bucket/account. R2 durability protects against infrastructure loss, but an independent copy protects against operator error and credential compromise.
4. Compare object counts, sizes, and sampled SHA-256 checksums after each backup.
5. Never enable a public development URL or custom public domain for either bucket.

## Restore drill

Run a restore drill before launch and every quarter:

1. Declare a maintenance window and prevent new submissions.
2. Restore the chosen PostgreSQL backup to a separate recovery project first.
3. Apply any later forward migrations needed by the application version being restored.
4. Restore/copy R2 objects and verify that every active database document resolves to an object with matching size and checksum.
5. Verify administrator login, one student receipt, one teacher download, one grade, one notification, and one audit record.
6. Point a preview deployment at the recovery services and run the credentialed E2E suite.
7. Record actual RPO/RTO and obtain the administrator's approval before production cutover.

Never test restoration by overwriting the only production project.
