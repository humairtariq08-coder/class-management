# Authentication library

`session.ts` is the server-only data-access boundary for the current Supabase user. It uses a fresh Auth user lookup, derives authorization only from trusted `app_metadata`, deduplicates checks per request with React cache, and redirects anonymous, pending, restricted, or unauthorized users to explicit states.
