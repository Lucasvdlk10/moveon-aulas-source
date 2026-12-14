# MoveOn technical rules

- Keep the public `moveon-aulas-demo` repository as a visual preview only; never put real learners, privileged credentials, or source-only artifacts there.
- Keep the private source repository and production Supabase project separate from Marketing Core CRM systems.
- Production runtime must fail closed when Supabase configuration or real Auth/data integration is incomplete; never fall back to demo/localStorage in production.
- Trust `auth.uid()` and server-side RLS/RPC checks for identity and access. Never accept a client role, enrollment, student ID, or view counter as authoritative.
- Enforce the two-completed-view cap transactionally on the server. Record that completion is app-reported unless the selected media provider supplies trusted server-verifiable playback evidence.
- Only the Supabase publishable client key may enter the browser bundle. Never place database passwords, service-role/secret keys, PATs, or SMTP secrets in Git, `VITE_*`, browser storage, or chat.
- Create the first admin only through the reviewed operator bootstrap after verifying the correct project and Auth profile; never grant admin from signup metadata or browser code.
- Keep `/admin` administrator-only and `/aluno` student-only. First-access RLS/business operations stay blocked until the actual Supabase Auth password hash changes; clear the flag only via the private Auth trigger, never a client-callable RPC or fixed shared password.
- Do not switch Hostinger from the static demo repository to the private source until Auth-backed UI/data flows, production build settings, correct domain binding, and post-deploy readback are verified.
- Keep all integration work in the isolated private-source branch; do not merge into the dirty canonical checkout without an explicit, reviewed promotion.
