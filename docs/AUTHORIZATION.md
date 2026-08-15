# Authorization

Authentication identifies a user; authorization is decided on the server for every protected read and mutation. The session-refresh proxy is not the security boundary: protected layouts, course reads, workspaces, and administrative Server Actions all revalidate the user with Supabase Auth.

## Trusted profile metadata

ClassSync reads authorization only from Supabase `app_metadata`, which browser users cannot edit. Display-only name and registration requests may come from `user_metadata`, but roles, account state, section membership, course enrollment, and teaching assignments never do.

```json
{
  "account_status": "ACTIVE",
  "roles": ["STUDENT"],
  "section_ids": ["bscs-5-a"],
  "course_ids": ["software-engineering", "database-systems"],
  "teaching_course_ids": []
}
```

Valid roles are `STUDENT`, `CR`, `TEACHER`, and `ADMIN`. Valid account states are `PENDING`, `ACTIVE`, `SUSPENDED`, `GRADUATED`, and `ARCHIVED`. New self-registered users default to pending with no roles or enrollment, even if they submit fabricated role fields.

## Bootstrap administrator

Create the first Auth user through the Supabase dashboard, verify its email, and set its `app_metadata` to an active `ADMIN` record. This is the only manual bootstrap. Subsequent approvals and role changes use `/admin`, require a freshly validated administrator session, write through the server-only service-role client, prevent self-removal of the administrator role, and emit an audit event. Never put roles in `user_metadata` or expose the service-role key with a `NEXT_PUBLIC_` prefix.

## Policy summary

- Students and CRs can read only their assigned section and enrolled courses.
- CRs inherit student access and enter the CR workspace, but do not gain submission or grading access.
- Teachers enter the teacher workspace and pass course-management checks only for `teaching_course_ids`.
- Administrators can review pending registrations and assign account state, roles, sections, enrollments, and teaching assignments.
- Suspended, graduated, archived, unverified, and pending accounts cannot open protected academic routes.

UI visibility is convenience only. Direct requests and Server Actions repeat the same server policy checks. Phase 3 moves profiles, memberships, and audit events into normalized PostgreSQL tables and adds Row Level Security as defense in depth.
