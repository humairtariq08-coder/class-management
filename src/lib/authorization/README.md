# Authorization library

Pure role, account-state, section, course, and workspace policies live in `src/features/auth/policy.ts`. Server layouts, pages, and actions call the guards in `src/lib/auth/session.ts`; client-side navigation visibility is never treated as authorization.
