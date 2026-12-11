# MoveOn Platform — source preview

Private source repository for the MoveOn course-platform frontend. The current UI is a synthetic local demonstration; it is not an operational platform.

## Current state

- React + Vite frontend, with local-only demo records and `localStorage` state.
- No Supabase client, backend, production authentication, migrations, or persistent multi-user data is configured yet.
- Do not enter real student, account, or confidential data in the current app.
- The public GitHub Pages repository remains a separate artifact-only visual demo.

## Local development

1. Install the pinned dependencies with `npm ci`.
2. Run `npm run test -- --maxWorkers=1`.
3. Run `npm run dev` for the local Vite preview.
4. Run `npm run build` for a static build.

## Environment

Copy `.env.example` to `.env.local` for local configuration. Never commit `.env.local`, database passwords, Supabase secret/service-role keys, or credentials. The Supabase browser integration is not implemented in this source snapshot; only a publishable client key may be used in the browser, with server-side authorization enforced by reviewed RLS.

## Deployment

This repository is not connected to a production hosting deployment. The public Pages preview uses `Lucasvdlk10/moveon-aulas-demo` and is for visual evaluation only. Production hosting, Supabase Auth/RLS/schema, migrations, video hosting, and acceptance tests are pending.
