begin;

create or replace function private.moveon_mark_password_setup_complete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update public.profiles
    set password_setup_required = false
    where id = new.id and password_setup_required;
  end if;
  return new;
end;
$$;

revoke all on function private.moveon_mark_password_setup_complete() from public, anon, authenticated;

drop trigger if exists moveon_password_setup_complete on auth.users;
create trigger moveon_password_setup_complete
after update of encrypted_password on auth.users
for each row
when (old.encrypted_password is distinct from new.encrypted_password)
execute function private.moveon_mark_password_setup_complete();

revoke all on function public.complete_password_setup() from public, anon, authenticated;
drop function if exists public.complete_password_setup();

comment on function private.moveon_mark_password_setup_complete() is 'Clears the MoveOn first-access gate only after Supabase Auth changes the user password hash.';

commit;
