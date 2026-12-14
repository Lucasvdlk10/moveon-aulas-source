# MoveOn Platform — source preview

Private source repository for the MoveOn course-platform frontend. It contains the original synthetic demo and a local production integration; it is not yet an operational service for real learners.

## Current state

- React + Vite frontend; the original student/admin prototype remains a separate local demo using synthetic records and browser storage.
- The local branch includes Supabase Auth email/password login, verified database-profile role gating, session validation, sign-out, recovery/password update, and Supabase-backed admin/student workspaces. `/admin` is administrator-only; `/aluno` is student-only. Both login screens include a password-visibility toggle, and first access requires confirmation of a personal password before any course data is available. The user-chosen Auth password change flips the setup gate via a private trigger on `auth.users.encrypted_password` changes; no fixed temporary password is shipped or stored.
- The workspaces query/mutate RLS-scoped courses, lessons, enrollments, classes, events, notes and lesson attempts; progress reset uses the audited server RPC. These are local changes with mocked tests and isolated PGlite validation, not yet verified against an authenticated live account or deployed.
- Production runtime is fail-closed: it never falls back to demo/localStorage when production configuration is absent or invalid.
- Four tracked migrations are applied to the dedicated `MOVEONPLATAFORMA` production project and verified by live readback. They create the RLS-protected schema, first-access password gate, Auth password-change trigger and limited Auth-service execution grant. Live readback confirms 12 expected public tables, all empty; no Auth user, administrator, or student records exist. The one-time first-admin bootstrap remains pending.
- Do not enter real student, account, or confidential data in the current app.
- The public GitHub Pages repository remains a separate artifact-only visual demo.

## Local development

1. Install the pinned dependencies with `npm ci`.
2. For local demo, copy `.env.example` to `.env.local` and set `VITE_MOVEON_RUNTIME=demo`; do not use real data.
3. Run `npm run test` (the project script limits Vitest to one worker).
4. Run `npm run dev` for the local Vite preview.
5. Run `npm run build` for a static build. Production builds default to the fail-closed gate; do not set demo mode on the Hostinger production domain.

## Environment

Copy `.env.example` to `.env.local` for local configuration. Never commit `.env.local`, database passwords, Supabase secret/service-role keys, or credentials. Only the publishable client key may be used in the browser, with server-side authorization enforced by reviewed RLS. See `docs/backend-setup.md` for current integration status and operator gates.

## Deployment

The public Pages preview uses `Lucasvdlk10/moveon-aulas-demo` and is only a visual artifact. A live hPanel readback on 2026-12-14 confirms the subdomain's Git deployment is bound to that demo repository, branch `main`, with automatic deployment enabled; the latest listed deployment was commit `54d9b874` at 17:48 BRT. A public HTTPS check at 18:58 BRT resolved the hostname, no longer returned 525, and returned HTTP 403 at `/` and 404 at `/admin` and `/aluno` (server header: Cloudflare). Do not disconnect the current repository until a reviewed static build and secure backend configuration are ready.

The source integration is committed on private branch `integration/supabase-hostinger-prep` (commit `5dcb4a1`); it is not merged to `main` and is not deployed. Supabase SMTP/redirect configuration, first-admin invitation/bootstrap, live Auth/RLS acceptance, video privacy decisions and production build environment remain pending. The required URLs are `/admin` (admin) and `/aluno` (student); `public/.htaccess` supplies the Hostinger SPA rewrite and was confirmed in the local `dist/` build. Packager Pro reports partial (68/100), safe-to-deliver false, with zero blocking findings; static-analysis warnings remain. Do not call the platform production-ready until the live routes, real account flow and backend gates pass.
