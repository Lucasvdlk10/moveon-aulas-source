# Changelog da auditoria — MoveOn source preparation

## 2026-12-14 — Release preflight and live endpoint check

- Lucas authorized updating private source repo `Lucasvdlk10/moveon-aulas-source` and requested the platform live. Commit `5dcb4a156516d6148d74ebf176983ebe93269053` was pushed to `integration/supabase-hostinger-prep` and verified on remote; default `main` is unchanged and no deployment was made.
- Re-ran local gates: Vitest 24 files/158 passed with one worker; Vite build passed; `dist/.htaccess` contains `/admin` and `/aluno` rewrite rules; `git diff --check` passed; `npm audit --omit=dev` reported zero vulnerabilities.
- Read back the dedicated Supabase project: zero Auth users and zero profiles. SMTP/redirect configuration, first-admin invitation/bootstrap and live Auth/RLS acceptance remain pending.
- Public HTTPS readback at 18:58 BRT no longer returned 525; it returned 403 for `/` and 404 for `/admin` and `/aluno` with `Server: cloudflare`. Live hPanel readback confirmed deployment connected to public `moveon-aulas-demo` / `main`, automatic deployment enabled, latest listed commit `54d9b874` at 17:48 BRT; no settings changed.
- Packager Pro 2.0 returned partial (68/100), `safe_to_deliver=false`, zero blocking findings; its remaining static-analysis warnings have not been waived.
- API-key listing unexpectedly returned the legacy `service_role` credential in tool output despite reveal disabled. The value was not stored, used, or committed. Treat it as exposed; rotate/disable it through Supabase's secure dashboard after checking dependencies.
- Lucas approved the rotation, but no key change was made because the existing Chrome window was inaccessible in the background and foreground restoration was not authorized before the prompt timed out. Production remains blocked until a verified rotation.
- Independent read-only review found no high-confidence blocker in the auth/profile flow or reviewed RLS/lesson-view migration, but did not certify the entire 39-path diff. It confirmed the lesson completion limit is app-reported rather than watch-duration verified; this limitation remains explicit.

## 2026-12-11 — Role routes and enforced first-access password setup

- Added administrator-only `/admin` and student-only `/aluno` login routes, separate link targets, and show/hide controls for login and new-password fields. Added an Apache rewrite in `public/.htaccess`; the Vite build copied it to `dist/.htaccess`.
- Implemented a first-access profile gate that defaults to true, blocks RLS-backed business operations, and is re-armed by the guarded first-admin bootstrap. A private `SECURITY DEFINER` trigger clears the flag only when Supabase Auth changes `auth.users.encrypted_password`; only `supabase_auth_admin` can execute the trigger function. Removed the client-callable setup RPC in a follow-up migration.
- Applied and read back four migrations on production project `nckxukuevmmxwuygrcxm`; 12 public tables remain empty and there are zero Auth users/profiles. The initial admin invitation/bootstrap has not been run.
- Isolated PGlite validation passed for the full migration chain, RLS gating, trigger permissions and hash-change behavior; local suite passed 24 files/158 tests; Vite build and `git diff --check` passed. `dist/.htaccess` contains both SPA routes.
- No password was embedded in code or stored in Git. SMTP/redirect setup, Auth invitation, first-admin bootstrap, live acceptance, Hostinger binding verification, and deployment remain pending. The source branch is still local pending independent review and authorized Git update.

## 2026-12-11 — Supabase-backed workspace integration

- Recreated `src/ProductionWorkspace.jsx` and added `ProductionWorkspace.css` in the private scratch worktree; the production Auth gate now routes to role-specific admin/student workspaces backed by `moveonData.js`, without localStorage/demo fallback.
- Added admin course/lesson creation/publication, enrollment management, class/member management, student-targeted calendar events, progress display and audited lesson-view reset with a required reason. Student workspace loads only the signed-in student's active courses, published lessons, notes, targeted events and server-managed view attempts.
- Extended data tests to cover admin attempt reads and the audited reset RPC; fixed an incomplete RLS-query fixture. Updated test selectors for the approved sign-in copy and eliminated duplicate module navigation controls.
- Verification on 2026-12-11: 21 test files/145 tests passed; `npm run build` passed; `git diff --check` passed. Build artifacts are local only. Changes remain uncommitted/unpushed; no Hostinger settings changed.
- Release still blocked on real Auth user/admin creation, SMTP/redirect allowlist, live authenticated RLS/RPC acceptance, chosen video privacy, and explicit deploy authorization. Live DB remains empty.

## 2026-12-11 — Backend scaffold, security fixes, and live-hosting inspection

- Workspace: private source worktree `integration/supabase-hostinger-prep`, based on `412904f2d40958d6911803d9b1a0efd9d4b64453`; canonical checkout untouched. Changes remain local/uncommitted/unpushed.
- Added fail-closed production gate, Supabase client boundary, schema/RLS/RPC migration, tests, setup documentation and guarded first-admin operator SQL.
- Review findings addressed: class-targeted event joins now filter expired events; lesson start RPC returns a current open attempt and a partial unique index limits each student/lesson to one active attempt; one-time admin bootstrap refuses placeholders, existing admins and missing/inactive profiles.
- Verification: Vitest 17 files/116 passed; Vite production build passed; SQL migration and admin bootstrap executed in isolated PGlite with focused RLS/trigger/role/view-cap checks passing; `git diff --check` and known marker scan passed. Independent read-only reviewer found no current-file blocker.
- Live validation boundary: migration applied and read back from the dedicated Supabase project; 12 empty public tables, RLS/policies, expected triggers, function ownership/search paths, and privilege denials were inspected. PGlite remains separate local test evidence.
- Browser/connector readback: Supabase project `MOVEONPLATAFORMA`, ref `nckxukuevmmxwuygrcxm`, labeled `main PRODUCTION`; tracked migration `20261211124500_moveon_core` applied and appears in history as version `20261211183038`. `public` has 12 empty tables with RLS and policies; 8 expected triggers exist; client role escalation and direct lesson-attempt writes are denied. No Auth account/admin/student records were created. Hostinger target still points to the public demo repo, branch `main`, `public_html`; preview shows 403; automatic-trigger state remains unconfirmed.
- Production remains blocked: real Supabase Auth and app data flows are absent, SMTP is unset, and Hostinger must not switch to private source before integration. Lucas explicitly authorized applying the reviewed migration to `main PRODUCTION`; the tracked migration is now applied and its live schema/security readback is verified. Initial admin email was provided, value intentionally not recorded; no account or admin profile has been created. Continue with real Auth UI, verified SMTP/redirects, guarded admin bootstrap, end-to-end RLS tests, then private-source Hostinger build/deploy.
