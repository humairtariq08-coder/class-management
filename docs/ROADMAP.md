# Roadmap

| Phase | Status     | Outcome                                                                                | Gate                                          |
| ----- | ---------- | -------------------------------------------------------------------------------------- | --------------------------------------------- |
| 0     | Complete   | Foundation, architecture, strict tooling, PWA metadata                                 | Build, lint, tests, homepage, no secrets      |
| 1     | Complete   | Read-only student dashboard, timetable, courses, resources, announcements, assignments | Key information findable on mobile/desktop    |
| 2     | Complete   | Supabase authentication, roles, enrollment and audit policies                          | Unauthorized access denied                    |
| 3     | Complete   | PostgreSQL migrations, seed and persistent CRUD                                        | Clean migration and enforced constraints      |
| 4     | Complete   | Private R2 upload/download, validation and quotas                                      | No anonymous files or leaked secrets          |
| 5     | Complete   | Submission versions, deadlines, receipts, teacher review and metadata export           | Private, idempotent, server-timed submissions |
| 6     | Complete   | Grading, returns, in-app notifications, reminders and read tracking                    | Teacher-only grading and audited changes      |
| 7     | Code ready | Security, accessibility, performance, E2E and production operations                    | External release evidence pending             |

Push notifications, email reminders, WhatsApp link sharing, multiple sections, and broader university administration remain later enhancements unless pilot evidence makes them necessary.
