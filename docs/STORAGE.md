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

Phase 4 implements this contract for course resources at `/api/storage/uploads/presign`, `/api/storage/uploads/complete`, `/api/storage/uploads/abandon`, and `/api/storage/documents/:documentId/download`. Phase 5 adds assignment submissions at `/api/submissions/uploads/presign`, `/api/submissions/uploads/complete`, and `/api/submissions/uploads/abandon`. Presign and completion require an active server-validated identity, a same-origin mutation request, and an exact UUID scope match. Completion is idempotent because each document can belong to only one resource or submission version.

Submission presigning and completion both verify active enrollment, publication state, assignment-specific formats and size, multi-file permission, replacement permission, maximum versions, and the server clock. Completion rechecks the deadline after the object transfer; a file uploaded before the deadline but confirmed after it is late or rejected according to the stored rule. The transaction serializes each student, creates the immutable receipt/version, links all verified files, updates the active submission, and appends its audit event together.

Students can open receipts and download only their own submission documents. Assigned course teachers and administrators can review receipt metadata and download files. Teacher CSV export at `/api/submissions/export?assignmentId=...` contains metadata and checksums but never signed URLs or file contents.

The completion service performs an R2 `HEAD`, validates size and declared content type, checks SHA-256 when the browser supports Web Crypto, and reads only the first 512 bytes to validate the file signature. Large bytes never pass through Vercel. A resource becomes visible only after the metadata transaction marks its document `ACTIVE`.

## Validation and quotas

Extension, declared MIME type, detected signature where practical, size, ownership, assignment rules, and quota must all pass. Executables, scripts, HTML, and disguised files are rejected or quarantined. Defaults are 2 MB profile images, 10 MB syllabi, 20 MB assignment questions, 30 MB submissions, 50 MB resources, 500 MB per student/semester, 5 GB per course, and three submission versions. Warnings appear at 80% and 95%; 100% rejects new uploads.

R2 credentials are server-only. The bucket has no public origin, submissions never become public, and CORS allows only deployed ClassSync origins and required methods.

## Cloudflare configuration

Create a private `classsync-private` bucket with no public development URL or custom public domain. Create an R2 API token limited to Object Read & Write for that bucket. Add its S3 credentials, endpoint, and bucket name only to server-side Vercel variables.

Configure bucket CORS for the exact production and local origins:

```json
[
  {
    "AllowedOrigins": [
      "https://class-management-phi-lake.vercel.app",
      "http://localhost:3000"
    ],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type", "x-amz-checksum-sha256"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Do not use `*` for production origins. Add a new exact origin when the production domain changes.

## Failure recovery and lifecycle

Pending uploads use `QUARANTINED/PENDING_UPLOAD` metadata and count against the relevant course or student-semester quota. Cancelled or interrupted attempts become `PENDING_DELETION/UPLOAD_ABANDONED` and release the logical reservation; failed signature, size, MIME, or checksum verification remains private and quarantined for administrative review. No automated permanent deletion runs in the MVP. Signed URLs are short-lived and are never stored in PostgreSQL, logs, or client state after the active upload request.
