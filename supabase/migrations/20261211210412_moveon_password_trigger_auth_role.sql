begin;

grant usage on schema private to supabase_auth_admin;
grant execute on function private.moveon_mark_password_setup_complete() to supabase_auth_admin;

commit;
