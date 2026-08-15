# Storage

ClassSync uses a private Cloudflare R2 bucket for bytes and PostgreSQL for metadata. Supabase Storage is not the primary document store.

## Object layout

```text
syllabi/{semesterId}/{courseId}/{syllabusId}/{fileId}.pdf
resources/{semesterId}/{courseId}/{resourceId}/{fileId}.pdf
assignments/{semesterId}/{courseId}/{assignmentId}/{fileId}.pdf
submissions/{semesterId}/{courseId}/{assignmentId}/{studentId}/{submissionId}/{version}/{fileId}.pdf
archives/{semesterId}/...
```

Original filenames never form object keys. Metadata records provider, bucket, object key, original name, MIME type, size, checksum, uploader, lifecycle status, and timestamps. Signed URLs are not persisted.

## Direct upload contract

The server authenticates the user, checks enrollment, assignment rules, server time, type, size, quota, and version limit, then issues a UUID-keyed 10-minute presigned upload. The browser uploads directly to R2 and confirms. The server verifies the object before a transaction records document and submission version data and returns a receipt. A 2-minute authorized URL is used for downloads.

## Validation and quotas

Extension, declared MIME type, detected signature where practical, size, ownership, assignment rules, and quota must all pass. Executables, scripts, HTML, and disguised files are rejected or quarantined. Defaults are 2 MB profile images, 10 MB syllabi, 20 MB assignment questions, 30 MB submissions, 50 MB resources, 500 MB per student/semester, 5 GB per course, and three submission versions. Warnings appear at 80% and 95%; 100% rejects new uploads.

R2 credentials are server-only. The bucket has no public origin, submissions never become public, and CORS allows only deployed ClassSync origins and required methods.
