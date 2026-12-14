# Current audit — MoveOn Supabase/Hostinger preparation

## Scope and baseline

- Scope: private source worktree for the MoveOn React course platform; frontend Hostinger, backend Supabase project `nckxukuevmmxwuygrcxm`.
- Source remote baseline: private repository `Lucasvdlk10/moveon-aulas-source`, `main` at `412904f2d40958d6911803d9b1a0efd9d4b64453`.
- Worktree: local-only branch `integration/supabase-hostinger-prep`; no commit/push/deploy after baseline. Canonical React checkout is not modified by this worktree. The reviewed database migration is applied live; frontend source remains local and unpushed.
- Public repo `moveon-aulas-demo` is only a static visual demo and must not become production student service.

## Implemented in the private worktree

- Added separate `/admin` (administrator-only) and `/aluno` (student-only) login routes and show/hide password controls. First access requires user confirmation of a personal password; the server gate remains active until Supabase Auth changes the password hash. A locked `SECURITY DEFINER` trigger updates the profile flag only after that hash changes and is executable only by `supabase_auth_admin.
- Added local Supabase-backed admin/student workspace screens for courses/lessons, enrollments, classes/members, targeted calendar events, student notes, lesson-view RPCs and audited progress reset. All code changes remain local and have not been pushed or deployed.
- Four schema/security migrations are applied to the dedicated live project: core RLS backend, first-access gate, Auth password-change trigger, and trusted Auth-service execute grant. The operator bootstrap sets the first admin role and re-arms the password gate; no Auth user/profile was created.
- Added a one-time operator SQL bootstrap for the first admin. Signup metadata cannot assign admin; browser roles cannot update profile role or write view attempts directly.
- Tightened class event association visibility to respect event expiration and prevent repeated open attempt rows by resuming the existing attempt under a transaction lock.
- Updated README and backend/deployment setup notes to identify all unimplemented integration and hosting steps.

## Evidence

- `npm run test` with the package script limited to one worker: 24 files, 158 tests passed.
- `npm run build`: Vite production build passed; build output contains `dist/.htaccess` rewriting `/admin` and `/aluno` to the SPA entry.
- `git diff --check`: passed.
- All four migrations and the updated first-admin bootstrap executed in isolated PGlite; password gate, hash-trigger completion, Auth-service role and existing RLS/RPC protections passed.
- Independent review is still required before the integration branch is committed/pushed. Local verification does not prove Auth email delivery, live role login, or Hostinger rewrites.

## Live environment readback

- Supabase project `MOVEONPLATAFORMA`, ref `nckxukuevmmxwuygrcxm`, environment `main PRODUCTION`. Four migration history entries are confirmed: `20261211124500_moveon_core` (`20261211183038`), `20261211204337_moveon_password_setup` (`20261211205444`), `20261211205739_moveon_password_trigger` (`20261211210239`), and `20261211210412_moveon_password_trigger_auth_role` (`20261211210607`). Readback confirms 12 empty `public` tables; setup flag default true/non-null; no `authenticated` update privilege; no client-callable setup RPC; trigger function owned by `postgres`, security-definer with locked search path and executable by `supabase_auth_admin` only; zero Auth users and profiles.
- Live hPanel readback on 2026-12-14 confirms the Git deployment is on the public `moveon-aulas-demo` repository, branch `main`, automatic deployment enabled, latest listed commit `54d9b874` at 17:48 BRT. No hosting settings were changed. The deployment view does not display a Vite build command; verify the supported build path before serving the React source.

## Current release preflight (2026-12-14)

- GitHub readback confirms `Lucasvdlk10/moveon-aulas-source` is private with default branch `main`. Commit `5dcb4a156516d6148d74ebf176983ebe93269053` is pushed and verified on `integration/supabase-hostinger-prep`; `main` is unchanged. Lucas authorized the source-repository update and requested a live platform; no production deployment occurred.
- Local verification today: 24 test files/158 tests passed with one worker; Vite build passed for 90 modules; `dist/.htaccess` includes the `/admin` and `/aluno` SPA routes; `git diff --check` passed; production dependency audit found zero vulnerabilities. This does not prove live Supabase Auth/RLS or Hostinger deployment.
- Current Supabase readback: zero Auth users and zero public profiles. SMTP/redirects, first-admin invite/bootstrap and live-account testing remain unconfigured/unverified.
- Public HTTPS check at 18:58 BRT resolved the hostname and no longer returned 525; the root returned HTTP 403 and `/admin` and `/aluno` returned HTTP 404 with `Server: cloudflare`.
- Packager Pro 2.0 latest status: partial, 68/100, `safe_to_deliver=false`, zero blocking findings. Static-analysis warnings remain and have not been waived.
- The Supabase key-list connector unexpectedly exposed the legacy `service_role` credential in its tool result despite reveal disabled. The value was not placed in files or used; it must be treated as exposed and rotated/disabled through the secure dashboard after reviewing dependencies.
- Lucas authorized rotation, but no key change occurred because the existing Chrome process has no accessible window and the separate foreground-restore approval timed out. The legacy credential remains unrotated; production stays blocked.
- Independent read-only review found no high-confidence source blocker in the auth/profile flow or reviewed RLS/lesson-view migration, but its scope did not cover all 39 changed paths and it is not a full security sign-off. Lesson completion records an app-reported event, not verified watch duration.

## Release decision

**Not production-ready. Do not switch Hostinger to private source or admit real learners yet.** Auth and data workspaces are now present in local source and pass mocked tests/build, but no Auth account/admin exists and the flows have not been tested against a live authenticated user. SMTP/redirects, first-admin bootstrap, invitation operation, video privacy, Hostinger configuration, and end-to-end production acceptance remain pending.

## Next gates

1. **Complete:** all four reviewed migrations are applied and live-verified on `main PRODUCTION`; do not rerun them. Future schema changes require a new reviewed migration.
2. The initial admin email was provided earlier; do not repeat or store the value. No Auth user/profile exists. After SMTP/redirect setup, invite it with redirect to `/admin`, run and verify `bootstrap-first-admin.sql` before the user opens the invitation link, and read back admin role plus `password_setup_required=true`; the user's Auth password change triggers the verified gate reset.
3. **Next:** create controlled synthetic accounts after Auth/SMTP setup, run the app against live RLS/RPCs, verify `/admin` vs `/aluno` isolation, first-password trigger, enrollment, lesson caps and reset audit; clean test rows with readback.
4. Configure redirect URLs and verified SMTP in Supabase; do not send secret credentials in chat.
5. After live app acceptance and explicit production release approval, verify hPanel's bound repository/branch/build settings, then publish the `dist/` artifact and read back the deployed commit and both routes.
