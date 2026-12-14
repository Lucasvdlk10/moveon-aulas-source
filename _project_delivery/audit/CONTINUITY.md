# MoveOn source branch — continuity

## Active workspace

- Private source staging worktree: `C:/Users/Lucas/AppData/Local/hermes/cache/scratch/moveon-aulas-source-stage`.
- Local branch: `integration/supabase-hostinger-prep`, based on private remote `main` at `412904f2d40958d6911803d9b1a0efd9d4b64453`.
- The canonical React checkout remains separate and untouched; do not copy the dirty canonical worktree into this branch.
- Current changes are local and uncommitted/unpushed; no production frontend deploy has occurred. The reviewed database migration is now applied to the dedicated live Supabase project and verified by readback.

## Current verified state (2026-12-11)

- The local private source worktree now includes Supabase email/password sign-in, active `profiles` role gating, recovery/password reset, session validation, and separate `/admin` (administrator-only) and `/aluno` (student-only) login routes with show/hide password controls. New profiles default to `password_setup_required=true`; all business data/RPC access remains blocked until Supabase Auth actually changes the password hash. A private trigger on `auth.users.encrypted_password` clears the gate; it is executable only by `supabase_auth_admin`. The original demo/localStorage runtime remains separate and production fails closed without valid config.
- This is local source and mocked-test/build evidence only. No Auth user/admin/student exists in Supabase and no authenticated live-account acceptance has run.
- Four reviewed migrations are applied live; the first-admin bootstrap remains unrun. The code and operator script are present locally; no Auth account/admin or student data exists.
- Local validation: 24 test files/158 tests pass; Vite production build passes; `dist/.htaccess` was verified to include rewrites for `/admin` and `/aluno`; `git diff --check` passes. Tests/build are local, not live Auth/RLS acceptance.
- The four migrations and first-admin bootstrap were executed in an isolated PGlite PostgreSQL engine; checks passed for profile default gate, RLS data denial while pending, password-hash trigger execution by `supabase_auth_admin`, client inability to call the trigger or update the flag, expired-event hiding, resumable attempts, two-completion cap, student reset rejection, and admin bootstrap re-gating. This does not validate Supabase SMTP, Auth emails, or a live user session.
- Live Supabase readback after application: migration history records `20261211124500_moveon_core` (version `20261211183038`), `20261211204337_moveon_password_setup` (`20261211205444`), `20261211205739_moveon_password_trigger` (`20261211210239`), and `20261211210412_moveon_password_trigger_auth_role` (`20261211210607`). `public` has 12 expected tables, all empty. The setup flag defaults true/non-null; authenticated cannot update it; the client RPC was dropped; the Auth trigger function is `SECURITY DEFINER`, owned by `postgres`, locked search path, executable by `supabase_auth_admin` only; no Auth user or profile exists.
- Supabase project `MOVEONPLATAFORMA` / ref `nckxukuevmmxwuygrcxm`, environment labeled `main PRODUCTION`; all four tracked migrations are live and read back. Auth and public app data remain empty; no admin account has been invited or bootstrapped.
- Live hPanel readback on 2026-12-14 confirms the domain's Git deployment is bound to `Lucasvdlk10/moveon-aulas-demo`, branch `main`, with automatic deployment enabled; latest listed commit `54d9b874` at 17:48 BRT. No hosting settings were changed. The deployment view does not show a Vite build command; verify the supported build path before serving React source.

## Release preflight (2026-12-14)

- Lucas explicitly authorized adding the integration to private source repo `Lucasvdlk10/moveon-aulas-source` and requested a live platform. Commit `5dcb4a156516d6148d74ebf176983ebe93269053` was pushed to `integration/supabase-hostinger-prep` and the remote SHA was verified; default `main` is unchanged. No production deployment occurred.
- Current local gates: `npm run test` passed 24 files/158 tests; the package script now limits Vitest to one worker; `npm run build` passed (90 modules); `dist/.htaccess` was copied and contains exact rewrites for `/admin` and `/aluno`; `git diff --check` passed; `npm audit --omit=dev` reported zero vulnerabilities. These are local/mock/build checks, not live Auth/RLS acceptance.
- Supabase readback on 2026-12-14 reports zero Auth users and zero profiles. No SMTP/redirect setup, administrator invite/bootstrap, or real account acceptance has been completed.
- Public HTTPS check at 18:58 BRT resolved the hostname and no longer returned 525; it returned 403 at `/` and 404 at `/admin` and `/aluno` with `Server: cloudflare`. This is not a successful app deployment.
- Packager Pro 2.0 status after the latest run is `partial`, score 68/100, `safe_to_deliver=false`, with zero blocking findings. Static-analysis warnings remain and have not been waived.
- A Supabase API-key listing readback unexpectedly included the legacy `service_role` credential even with reveal disabled. Its value was not recorded in project files, used, or committed. Treat that legacy credential as exposed and rotate/disable it through the secure Supabase dashboard after checking dependencies; do not use it in this deployment.
- Lucas authorized rotation, but no key change occurred: the existing Chrome process has no accessible window, and the separate foreground-restore approval timed out. The credential remains unrotated; keep production blocked until rotation is verified.
- Independent read-only review found no high-confidence source blocker in the auth/profile flow or the RLS/lesson-view migration it inspected, but did not certify all 39 changed paths. It noted lesson completion is app-reported, not verified watch duration; this remains a product limitation, not proof of viewing.
- Release remains blocked on key containment, real Auth setup/account, verified build environment, current Hostinger binding and post-deploy live checks. Do not present the platform as fully functional or admit real learners until those gates pass.

## Resume safely

1. Direct application to `MOVEONPLATAFORMA` labeled `main PRODUCTION` was authorized and completed via the tracked migration API. Readback verified migration history, all 12 empty tables, RLS policies, triggers, function ownership/search paths, and key privilege denials. Do not rerun this migration; add future changes as new reviewed migrations.
2. The initial admin email was provided earlier; do not repeat or store the value. No Auth account/profile exists yet. After SMTP/redirect configuration, invite that address with redirect to `/admin`, immediately run and verify `supabase/operators/bootstrap-first-admin.sql` before the user opens the invitation link, and confirm role plus `password_setup_required=true`. The user then sets/confirms a personal password on `/admin`; do not use a fixed temporary password.
3. The admin/student workspaces are wired to `moveonData.js`, including the audited lesson-view reset. Next, test with controlled synthetic accounts; verify role isolation, course/student RLS, lesson completion caps and reset audit readback live.
4. Configure Auth redirect allowlist, invitation/recovery policy, and a verified SMTP sender in Supabase Dashboard. Secrets are entered directly into the provider dashboard, not chat or repository.
5. Only after end-to-end app tests pass, attach the private source/build to the matching Hostinger domain, set explicit production build env, publish Vite `dist/`, and verify the live artifact/commit.
6. The authorized integration branch is pushed; do not merge it to `main` or deploy until key containment, real Auth/bootstrap and hosting release gates pass. For later changes, re-run checks and update this file plus `AUDIT_CURRENT.md` and `CHANGELOG_AUDIT.md`; commit/push only a reviewed, allowlisted diff after Lucas authorizes that stage.
