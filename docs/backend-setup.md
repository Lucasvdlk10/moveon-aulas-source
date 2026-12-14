# MoveOn backend and deployment status

## Current architecture

The dedicated Supabase project has four tracked migrations applied and verified. Live readback confirms the RLS-protected schema, 12 empty public tables, first-access gate column, and a private Auth password-change trigger that clears that gate only when the Supabase Auth password hash changes. The local branch now includes role-specific `/admin` and `/aluno` routes, login password visibility controls, recovery/password update, and admin/student workspaces wired to RLS-scoped reads/mutations and lesson RPCs. These changes have local mocked-test, build, and isolated PGlite evidence only; no authenticated live-account acceptance has run, so the app is not ready for real users.

The public Pages repository is a separate static visual artifact. Do not use it for production data, credentials, or real student access.

## Supabase project

Expected project URL: `https://nckxukuevmmxwuygrcxm.supabase.co`.

The database migration creates profile, course, lesson, enrollment, class, calendar, lesson-attempt, and audit tables with RLS. Users get a student profile from Auth signup metadata; metadata cannot assign admin. Lesson attempt rows cannot be directly written by browser roles. `start_lesson_view` returns an existing unfinished attempt instead of adding duplicate rows; a partial unique index prevents multiple active attempts per student/lesson. `complete_lesson_view` and `admin_reset_lesson_views` use authenticated identity and transaction locks to limit recorded completions to two per enrolled student and lesson. The reset RPC requires an active admin and a reason and preserves an audit row.

The first admin is deliberately not created by signup or app metadata. After SMTP and redirects are configured, invite the intended Auth account with redirect to `/admin`; do not ask the user to use or share a fixed temporary password. After the profile exists, the operator runs and verifies `supabase/operators/bootstrap-first-admin.sql` in the Supabase SQL Editor, replacing the email placeholder. The script refuses to run if an admin already exists or the account is missing/inactive; it promotes the intended profile and sets `password_setup_required=true`. The user then opens the invitation link and defines/confirms a personal password on `/admin`; only the Auth password-hash update clears the gate. Read back the role and verify the flag is false before using the workspace.

Calendar events are visible to directly targeted students or active class members until `expires_at`; association rows are filtered the same way. Future events are intentionally visible in advance so learners can see upcoming sessions.

A client-reported playback completion is not proof that a learner watched the full media. Stronger completion evidence depends on the final video host/player and its supported server verification.

### Secrets and client setup

- The browser can receive only the project's publishable key as `VITE_SUPABASE_PUBLISHABLE_KEY`; the client validates the exact MoveOn project URL and `sb_publishable_` key type.
- Never put a database password, `service_role`, `sb_secret_`, Supabase PAT, or SMTP credential in this repository, `VITE_*` variables, a browser bundle, screenshots, or chat.
- Rotate the database password that was pasted into the earlier project document. Store the replacement in a password manager; do not create a Desktop text file.
- `.env.example` is a template, not a production credential store. For a local developer copy, use an ignored `.env.local` file and leave the publishable key blank until deliberately configured.

### Operator gates before real accounts

1. Verify the project name/ref in Supabase Dashboard; migration/list-table readback works through the `moveon` connector, but a prior Management API configuration read returned 403, so do not assume broad project-admin scope.
2. **Complete:** migration is applied and live-verified; do not rerun it. Use new reviewed migrations for future changes.
3. Configure invitation-only signup, a verified SMTP sender and redirect allowlist, then invite the controlled first Auth account with redirect to `/admin`. After the Auth user/profile is created, the operator runs and verifies `supabase/operators/bootstrap-first-admin.sql` through the trusted operator flow **before the user opens the invitation link**. Bootstrap marks the profile as admin and resets `password_setup_required=true`. When the user opens the link, the first authenticated visit displays password and confirmation fields; only the Auth password-hash update clears the gate. No fixed temporary password is stored or sent.
4. After first-admin bootstrap and password setup are verified, invite one controlled test student, run acceptance with synthetic records, then delete/clean them with a verified readback.
5. Do not add real student data until privacy/retention and support-owner decisions are documented.

## Hostinger target

Desired subdomain: `https://plataformamoveon.marketingcore.com.br/`.

Target login routes: `https://plataformamoveon.marketingcore.com.br/admin` (administrator only) and `/aluno` (student only). `public/.htaccess` rewrites both paths to the Vite SPA entry so direct visits/refreshes work on Apache hosting; confirm the built `dist/.htaccess` is deployed.

The source integration is pushed to private branch `integration/supabase-hostinger-prep` at commit `5dcb4a156516d6148d74ebf176983ebe93269053`; it is not merged to `main` or deployed. The existing public Pages artifact repository is separate and does not contain the full source. A live hPanel readback on 2026-12-14 confirms the subdomain's Git deployment is bound to `Lucasvdlk10/moveon-aulas-demo`, branch `main`, automatic deployment enabled; the latest listed deployment is commit `54d9b874` at 17:48 BRT. The standard Git deployment view shows no Vite build command, so verify the hosting build path and do not send the Vite source tree directly to `public_html`. A public HTTPS check at 18:58 BRT resolved the hostname, no longer returned 525, and returned HTTP 403 at `/` and 404 at `/admin` and `/aluno`. Once key containment, live Auth/data acceptance and release gates are complete, set `VITE_MOVEON_RUNTIME=production`, the exact Supabase URL and publishable key in the build environment; verify the deployed artifact/commit and all routes.

Do not point Hostinger at the artifact repo's nested `site/` unless hPanel's configured deploy mode explicitly expects that path; verify the live domain and every asset after deployment.

## Remaining implementation slices

- Supabase Auth login, active-profile/role gate, `/admin` and `/aluno` route isolation, password visibility, recovery, and forced first-access password confirmation are implemented locally. A private Supabase Auth trigger releases data access only after the Auth password hash changes. SMTP, redirects, invitation and live-account acceptance remain pending.
- Admin/student workspaces now call the RLS-scoped data boundary for courses, lessons, profiles, enrollments, classes, event targets, notes and lesson attempts. Course/lesson creation and publication, enrollment, class membership, targeted events, student notes and lesson start/completion/reset are represented in the UI. Local mocked tests/build pass; live RLS behavior for these screens is not yet verified.
- The student invite/admin-account operation is deliberately not exposed to the browser because it requires server-side credentials. Use Supabase Dashboard or a separately reviewed least-privilege operator function; never ship service-role keys to the browser.
- Configure Storage only after the video/media provider and privacy controls are chosen.
- Configure Auth site URL, redirect allowlist, and SMTP before testing the real invitation/recovery flow.
- Verify Hostinger build/deploy settings and run end-to-end browser checks on the real subdomain. Do not call the platform production-ready until these gates pass.
