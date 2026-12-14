begin;

alter table public.profiles
  add column if not exists password_setup_required boolean not null default true;

create or replace function private.is_moveon_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.is_active
      and not p.password_setup_required
  );
$$;

create or replace function private.is_moveon_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active
      and not p.password_setup_required
  );
$$;

create or replace function private.can_read_calendar_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.calendar_events ce
    join public.calendar_event_students es on es.event_id = ce.id
    join public.profiles p on p.id = es.student_id
    where ce.id = p_event_id
      and (ce.expires_at is null or ce.expires_at >= now())
      and es.student_id = (select auth.uid())
      and p.is_active
      and not p.password_setup_required
  ) or exists (
    select 1
    from public.calendar_events ce
    join public.calendar_event_classes ec on ec.event_id = ce.id
    join public.class_members cm on cm.class_id = ec.class_id
    join public.classes c on c.id = cm.class_id and c.status = 'active'
    join public.profiles p on p.id = cm.student_id
    where ce.id = p_event_id
      and (ce.expires_at is null or ce.expires_at >= now())
      and cm.student_id = (select auth.uid())
      and p.is_active
      and not p.password_setup_required
  );
$$;

create or replace function public.start_lesson_view(p_lesson_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid := auth.uid();
  v_course_id uuid;
  v_completed integer;
  v_attempt_id uuid;
begin
  if v_student_id is null or not private.is_moveon_active_user() then
    raise exception using errcode = '42501', message = 'Active account and password setup required';
  end if;

  select l.course_id into v_course_id
  from public.lessons l
  join public.courses c on c.id = l.course_id
  where l.id = p_lesson_id and l.is_published and c.status = 'published';
  if v_course_id is null then
    raise exception using errcode = '42501', message = 'Lesson is not available';
  end if;

  if not exists (
    select 1 from public.profiles p
    join public.enrollments e on e.student_id = p.id
    where p.id = v_student_id and p.is_active and not p.password_setup_required
      and e.course_id = v_course_id and e.status = 'active'
  ) then
    raise exception using errcode = '42501', message = 'Active enrollment required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_student_id::text || ':' || p_lesson_id::text, 0));

  select a.id into v_attempt_id
  from public.lesson_view_attempts a
  where a.student_id = v_student_id and a.lesson_id = p_lesson_id and a.status = 'started';
  if found then
    return v_attempt_id;
  end if;

  select count(*)::integer into v_completed
  from public.lesson_view_attempts a
  where a.student_id = v_student_id and a.lesson_id = p_lesson_id and a.status = 'completed';
  if v_completed >= 2 then
    raise exception using errcode = 'P0001', message = 'Lesson completion limit reached';
  end if;

  insert into public.lesson_view_attempts (student_id, lesson_id, course_id)
  values (v_student_id, p_lesson_id, v_course_id)
  returning id into v_attempt_id;
  return v_attempt_id;
end;
$$;

create or replace function public.complete_lesson_view(p_attempt_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid := auth.uid();
  v_lesson_id uuid;
  v_course_id uuid;
  v_status text;
  v_completed integer;
begin
  if v_student_id is null or not private.is_moveon_active_user() then
    raise exception using errcode = '42501', message = 'Active account and password setup required';
  end if;

  select a.lesson_id, a.course_id, a.status
    into v_lesson_id, v_course_id, v_status
  from public.lesson_view_attempts a
  where a.id = p_attempt_id and a.student_id = v_student_id;
  if not found or v_status <> 'started' then
    raise exception using errcode = '42501', message = 'Active lesson attempt not found';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_student_id::text || ':' || v_lesson_id::text, 0));
  select a.status into v_status
  from public.lesson_view_attempts a
  where a.id = p_attempt_id and a.student_id = v_student_id
  for update;
  if not found or v_status <> 'started' then
    raise exception using errcode = '42501', message = 'Active lesson attempt not found';
  end if;

  if not exists (
    select 1 from public.profiles p
    join public.enrollments e on e.student_id = p.id
    join public.lessons l on l.id = v_lesson_id and l.course_id = e.course_id and l.is_published
    join public.courses c on c.id = e.course_id and c.status = 'published'
    where p.id = v_student_id and p.is_active and not p.password_setup_required and e.status = 'active'
  ) then
    update public.lesson_view_attempts set status = 'rejected' where id = p_attempt_id;
    return false;
  end if;

  select count(*)::integer into v_completed
  from public.lesson_view_attempts a
  where a.student_id = v_student_id and a.lesson_id = v_lesson_id and a.status = 'completed';
  if v_completed >= 2 then
    update public.lesson_view_attempts set status = 'rejected' where id = p_attempt_id;
    return false;
  end if;

  update public.lesson_view_attempts
  set status = 'completed', completed_at = now()
  where id = p_attempt_id;
  return true;
end;
$$;

create or replace function public.complete_password_setup()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  update public.profiles
  set password_setup_required = false
  where id = v_user_id and is_active
  returning id into v_profile_id;
  if v_profile_id is null then
    raise exception using errcode = '42501', message = 'Active profile not found';
  end if;
  return true;
end;
$$;

revoke all on function public.complete_password_setup() from public, anon, authenticated;
grant execute on function public.complete_password_setup() to authenticated;

comment on column public.profiles.password_setup_required is 'Blocks application data access until the authenticated user completes first-access password setup.';
comment on function public.complete_password_setup() is 'Allows an authenticated active user to clear only their own first-access setup gate after updating their Supabase Auth password.';

commit;
