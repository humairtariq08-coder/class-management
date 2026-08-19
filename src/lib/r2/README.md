# R2 library

Server-only Cloudflare R2 client configuration, presigned URL generation, and
object verification live in this directory. Object-key construction is kept in
the client-safe `src/features/storage/object-keys.ts` module so its binding rules
can be tested without importing server credentials.

The bucket must remain private. Browser uploads receive only a short-lived,
single-object PUT URL, and downloads pass through an authorization route before
receiving a short-lived GET URL. See `docs/STORAGE.md` for the required CORS and
environment configuration.
