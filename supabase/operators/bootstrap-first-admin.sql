-- One-time first-admin bootstrap. Run only in the intended project’s SQL Editor.
-- First create/confirm an Auth account so its profile row exists; replace the
-- email below with that account. This file contains no credentials.
-- The script refuses placeholders, missing/inactive users, and any project
-- that already has an admin. The role column is not writable by app clients.

begin;

do $bootstrap_first_admin$
declare
  v_admin_email text := lower(trim('REPLACE_WITH_ADMIN_EMAIL'));
  v_admin_id uuid;
  v_admin_count integer;
begin
  if v_admin_email = '' or v_admin_email = 'replace_with_admin_email' then
    raise exception 'Replace the placeholder with the verified administrator email';
  end if;

  lock table public.profiles in exclusive mode;

  select count(*) into v_admin_count
  from public.profiles
  where role = 'admin';
  if v_admin_count <> 0 then
    raise exception 'An admin already exists; use the approved operator process instead';
  end if;

  update public.profiles
  set role = 'admin',
      password_setup_required = true
  where lower(email) = v_admin_email
    and role = 'student'
    and is_active
  returning id into v_admin_id;

  if not found then
    raise exception 'No active student profile matched the email; no admin was promoted';
  end if;

  raise notice 'First admin assigned to profile %', v_admin_id;
end
$bootstrap_first_admin$;

commit;
