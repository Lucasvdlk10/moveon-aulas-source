-- MoveOn core schema, Auth boundaries, RLS, and server-authoritative lesson views.
-- This migration creates schema only; it intentionally inserts no student/admin data.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text,
  birth_date date,
  avatar_path text,
  preferences jsonb not null default '{}'::jsonb,
  role text not null default 'student' check (role in ('student', 'admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  cover_path text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  position integer not null check (position > 0),
  video_provider text not null default 'none' check (video_provider in ('none', 'youtube', 'vimeo', 'hosted')),
  video_asset_ref text,
  materials jsonb not null default '[]'::jsonb check (jsonb_typeof(materials) = 'array'),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, position),
  unique (id, course_id)
);

create table if not exists public.enrollments (
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'revoked')),
  enrolled_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_id, course_id)
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete restrict,
  name text not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, course_id)
);

create table if not exists public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (class_id, student_id),
  foreign key (class_id, course_id) references public.classes(id, course_id) on delete cascade,
  foreign key (student_id, course_id) references public.enrollments(student_id, course_id) on delete cascade
);

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  event_type text not null default 'announcement' check (event_type in ('announcement', 'class', 'deadline', 'reminder')),
  starts_at timestamptz not null,
  expires_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at is null or expires_at >= starts_at)
);

create table if not exists public.calendar_event_students (
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  primary key (event_id, student_id)
);

create table if not exists public.calendar_event_classes (
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  primary key (event_id, class_id)
);

create table if not exists public.lesson_notes (
  student_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null,
  course_id uuid not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_id, lesson_id),
  foreign key (student_id, course_id) references public.enrollments(student_id, course_id) on delete cascade,
  foreign key (lesson_id, course_id) references public.lessons(id, course_id) on delete cascade,
  check (length(content) <= 20000)
);

create table if not exists public.lesson_view_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null,
  course_id uuid not null,
  status text not null default 'started' check (status in ('started', 'completed', 'reset', 'rejected')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key (lesson_id, course_id) references public.lessons(id, course_id) on delete cascade,
  check ((status = 'completed') = (completed_at is not null))
);

create table if not exists public.lesson_view_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  student_id uuid not null references public.profiles(id) on delete restrict,
  lesson_id uuid not null references public.lessons(id) on delete restrict,
  course_id uuid not null references public.courses(id) on delete restrict,
  action text not null check (action = 'reset'),
  reason text not null,
  affected_attempts integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (lesson_id, course_id) references public.lessons(id, course_id) on delete restrict
);

create index if not exists idx_lessons_course_position on public.lessons(course_id, position);
create index if not exists idx_enrollments_course_status on public.enrollments(course_id, status);
create index if not exists idx_class_members_student on public.class_members(student_id);
create index if not exists idx_calendar_events_starts_at on public.calendar_events(starts_at);
create index if not exists idx_calendar_events_expiration on public.calendar_events(expires_at);
create index if not exists idx_event_students_student on public.calendar_event_students(student_id, event_id);
create index if not exists idx_event_classes_class on public.calendar_event_classes(class_id, event_id);
create index if not exists idx_lesson_notes_lesson on public.lesson_notes(lesson_id, student_id);
create index if not exists idx_lesson_views_student_lesson_status on public.lesson_view_attempts(student_id, lesson_id, status);
create unique index if not exists idx_lesson_views_one_started
  on public.lesson_view_attempts(student_id, lesson_id) where status = 'started';
create index if not exists idx_lesson_views_course on public.lesson_view_attempts(course_id, lesson_id);
create index if not exists idx_lesson_view_audit_target on public.lesson_view_audit(student_id, lesson_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), '')
  );
  return new;
end;
$$;

create or replace function private.is_moveon_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.is_active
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
    select 1
    from public.profiles p
    where p.id = (select auth.uid()) and p.is_active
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
  if v_student_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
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
    where p.id = v_student_id and p.is_active
      and e.course_id = v_course_id and e.status = 'active'
  ) then
    raise exception using errcode = '42501', message = 'Active enrollment required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_student_id::text || ':' || p_lesson_id::text, 0));

  -- Resume an unfinished attempt instead of inserting unbounded abandoned rows.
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
  if v_student_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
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
    where p.id = v_student_id and p.is_active and e.status = 'active'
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

create or replace function public.admin_reset_lesson_views(
  p_student_id uuid,
  p_lesson_id uuid,
  p_reason text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := auth.uid();
  v_course_id uuid;
  v_affected integer;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if v_actor_id is null or not private.is_moveon_admin() then
    raise exception using errcode = '42501', message = 'Admin authorization required';
  end if;
  if v_reason is null or length(v_reason) < 5 then
    raise exception using errcode = '22023', message = 'A reset reason of at least five characters is required';
  end if;

  select l.course_id into v_course_id from public.lessons l where l.id = p_lesson_id;
  if v_course_id is null then
    raise exception using errcode = '22023', message = 'Lesson not found';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_student_id::text || ':' || p_lesson_id::text, 0));
  update public.lesson_view_attempts
  set status = 'reset', completed_at = null
  where student_id = p_student_id and lesson_id = p_lesson_id
    and status in ('started', 'completed');
  get diagnostics v_affected = row_count;

  insert into public.lesson_view_audit (actor_id, student_id, lesson_id, course_id, action, reason, affected_attempts)
  values (v_actor_id, p_student_id, p_lesson_id, v_course_id, 'reset', v_reason, v_affected);
  return v_affected;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute procedure public.set_updated_at();
create trigger courses_set_updated_at before update on public.courses
  for each row execute procedure public.set_updated_at();
create trigger lessons_set_updated_at before update on public.lessons
  for each row execute procedure public.set_updated_at();
create trigger enrollments_set_updated_at before update on public.enrollments
  for each row execute procedure public.set_updated_at();
create trigger classes_set_updated_at before update on public.classes
  for each row execute procedure public.set_updated_at();
create trigger calendar_events_set_updated_at before update on public.calendar_events
  for each row execute procedure public.set_updated_at();
create trigger lesson_notes_set_updated_at before update on public.lesson_notes
  for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.calendar_events enable row level security;
alter table public.calendar_event_students enable row level security;
alter table public.calendar_event_classes enable row level security;
alter table public.lesson_notes enable row level security;
alter table public.lesson_view_attempts enable row level security;
alter table public.lesson_view_audit enable row level security;

create policy profiles_read_self_or_admin on public.profiles
  for select to authenticated using (id = (select auth.uid()) or private.is_moveon_admin());
create policy profiles_update_self_or_admin on public.profiles
  for update to authenticated using ((private.is_moveon_active_user() and id = (select auth.uid())) or private.is_moveon_admin())
  with check ((private.is_moveon_active_user() and id = (select auth.uid())) or private.is_moveon_admin());

create policy courses_read_published_or_enrolled on public.courses
  for select to authenticated using (
    private.is_moveon_admin() or (private.is_moveon_active_user() and status = 'published' and exists (
      select 1 from public.enrollments e
      where e.course_id = courses.id and e.student_id = (select auth.uid()) and e.status = 'active'
    ))
  );
create policy courses_admin_manage on public.courses
  for all to authenticated using (private.is_moveon_admin()) with check (private.is_moveon_admin());

create policy lessons_read_authorized on public.lessons
  for select to authenticated using (
    private.is_moveon_admin() or (private.is_moveon_active_user() and is_published and exists (
      select 1 from public.courses c
      join public.enrollments e on e.course_id = c.id
      where c.id = lessons.course_id and c.status = 'published'
        and e.student_id = (select auth.uid()) and e.status = 'active'
    ))
  );
create policy lessons_admin_manage on public.lessons
  for all to authenticated using (private.is_moveon_admin()) with check (private.is_moveon_admin());

create policy enrollments_read_self_or_admin on public.enrollments
  for select to authenticated using ((private.is_moveon_active_user() and student_id = (select auth.uid())) or private.is_moveon_admin());
create policy enrollments_admin_manage on public.enrollments
  for all to authenticated using (private.is_moveon_admin()) with check (private.is_moveon_admin());

create policy classes_read_member_or_admin on public.classes
  for select to authenticated using (
    private.is_moveon_admin() or (private.is_moveon_active_user() and exists (
      select 1 from public.class_members cm
      where cm.class_id = classes.id and cm.student_id = (select auth.uid())
    ))
  );
create policy classes_admin_manage on public.classes
  for all to authenticated using (private.is_moveon_admin()) with check (private.is_moveon_admin());

create policy class_members_read_self_or_admin on public.class_members
  for select to authenticated using ((private.is_moveon_active_user() and student_id = (select auth.uid())) or private.is_moveon_admin());
create policy class_members_admin_manage on public.class_members
  for all to authenticated using (private.is_moveon_admin()) with check (private.is_moveon_admin());

create policy calendar_events_read_targeted_or_admin on public.calendar_events
  for select to authenticated using (private.is_moveon_admin() or private.can_read_calendar_event(id));
create policy calendar_events_admin_manage on public.calendar_events
  for all to authenticated using (private.is_moveon_admin()) with check (private.is_moveon_admin());

create policy event_students_read_self_or_admin on public.calendar_event_students
  for select to authenticated using ((private.is_moveon_active_user() and student_id = (select auth.uid())) or private.is_moveon_admin());
create policy event_students_admin_manage on public.calendar_event_students
  for all to authenticated using (private.is_moveon_admin()) with check (private.is_moveon_admin());

create policy event_classes_read_member_or_admin on public.calendar_event_classes
  for select to authenticated using (
    private.is_moveon_admin() or (private.is_moveon_active_user() and exists (
      select 1
      from public.calendar_events ce
      join public.class_members cm on cm.class_id = calendar_event_classes.class_id
      join public.classes c on c.id = cm.class_id and c.status = 'active'
      where ce.id = calendar_event_classes.event_id
        and (ce.expires_at is null or ce.expires_at >= now())
        and cm.student_id = (select auth.uid())
    ))
  );
create policy event_classes_admin_manage on public.calendar_event_classes
  for all to authenticated using (private.is_moveon_admin()) with check (private.is_moveon_admin());

create policy lesson_notes_read_own on public.lesson_notes
  for select to authenticated using (private.is_moveon_active_user() and student_id = (select auth.uid()));
create policy lesson_notes_insert_own_enrolled on public.lesson_notes
  for insert to authenticated with check (
    private.is_moveon_active_user() and student_id = (select auth.uid()) and exists (
      select 1 from public.enrollments e
      join public.lessons l on l.id = lesson_notes.lesson_id and l.course_id = e.course_id and l.is_published
      join public.courses c on c.id = e.course_id and c.status = 'published'
      where e.student_id = (select auth.uid()) and e.course_id = lesson_notes.course_id and e.status = 'active'
    )
  );
create policy lesson_notes_update_own_enrolled on public.lesson_notes
  for update to authenticated using (private.is_moveon_active_user() and student_id = (select auth.uid())) with check (
    private.is_moveon_active_user() and student_id = (select auth.uid()) and exists (
      select 1 from public.enrollments e
      join public.lessons l on l.id = lesson_notes.lesson_id and l.course_id = e.course_id and l.is_published
      join public.courses c on c.id = e.course_id and c.status = 'published'
      where e.student_id = (select auth.uid()) and e.course_id = lesson_notes.course_id and e.status = 'active'
    )
  );
create policy lesson_notes_delete_own on public.lesson_notes
  for delete to authenticated using (private.is_moveon_active_user() and student_id = (select auth.uid()));

create policy lesson_views_read_self_or_admin on public.lesson_view_attempts
  for select to authenticated using ((private.is_moveon_active_user() and student_id = (select auth.uid())) or private.is_moveon_admin());
create policy lesson_view_audit_read_admin on public.lesson_view_audit
  for select to authenticated using (private.is_moveon_admin());

revoke all on all tables in schema public from public, anon, authenticated;
grant select on public.profiles, public.courses, public.lessons, public.enrollments,
  public.classes, public.class_members, public.calendar_events,
  public.calendar_event_students, public.calendar_event_classes,
  public.lesson_view_attempts, public.lesson_view_audit to authenticated;
grant update (full_name, phone, birth_date, avatar_path, preferences)
  on public.profiles to authenticated;
grant insert, update, delete on public.courses, public.lessons, public.enrollments,
  public.classes, public.class_members, public.calendar_events,
  public.calendar_event_students, public.calendar_event_classes to authenticated;
grant select, insert, update, delete on public.lesson_notes to authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function private.is_moveon_admin() from public, anon;
revoke all on function private.is_moveon_active_user() from public, anon;
revoke all on function private.can_read_calendar_event(uuid) from public, anon;
revoke all on function public.start_lesson_view(uuid) from public, anon;
revoke all on function public.complete_lesson_view(uuid) from public, anon;
revoke all on function public.admin_reset_lesson_views(uuid, uuid, text) from public, anon;
grant execute on function private.is_moveon_admin() to authenticated;
grant execute on function private.is_moveon_active_user() to authenticated;
grant execute on function private.can_read_calendar_event(uuid) to authenticated;
grant execute on function public.start_lesson_view(uuid) to authenticated;
grant execute on function public.complete_lesson_view(uuid) to authenticated;
grant execute on function public.admin_reset_lesson_views(uuid, uuid, text) to authenticated;

comment on table public.profiles is 'MoveOn Auth profile; role is assigned by a trusted operator, never by signup metadata.';
comment on table public.lesson_view_attempts is 'Authoritative server-side attempts; completion is capped transactionally at two per user and lesson.';
comment on function public.complete_lesson_view(uuid) is 'Records an app-reported completion event, not proof of watch duration; provider verification may be required for stronger completion evidence.';
