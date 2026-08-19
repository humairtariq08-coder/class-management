# End-to-end tests

Playwright runs the production-readiness suite in desktop Chromium and an Android-sized Chrome profile. Credential-free checks cover protected-route redirects, accessible sign-in, mobile overflow, offline safety copy, health, and response headers.

`pnpm test:e2e` creates an optimized build and launches `next start`, so the suite exercises production behavior rather than the development server.

Set `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` to enable the protected coursework flow against an approved test student. Never use a real student's password in local files or source control.
