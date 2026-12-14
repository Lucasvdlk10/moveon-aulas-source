import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const bootstrapPath = resolve(process.cwd(), 'supabase/operators/bootstrap-first-admin.sql')
const bootstrap = existsSync(bootstrapPath) ? readFileSync(bootstrapPath, 'utf8') : ''

const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261211124500_moveon_core.sql'), 'utf8')
const expectedTables = [
  'profiles', 'courses', 'lessons', 'enrollments', 'classes', 'class_members',
  'calendar_events', 'calendar_event_students', 'calendar_event_classes',
  'lesson_view_attempts', 'lesson_view_audit', 'lesson_notes',
]

describe('MoveOn core Supabase migration security contract', () => {
  it('creates every core table with row-level security enabled', () => {
    for (const table of expectedTables) {
      expect(migration).toMatch(new RegExp(`create table if not exists public\\.${table}\\b`, 'i'))
      expect(migration).toMatch(new RegExp(`alter table public\\.${table} enable row level security`, 'i'))
    }
  })

  it('never accepts client-controlled roles or direct writes to view counters', () => {
    expect(migration).toMatch(/new\.raw_user_meta_data\s*->>\s*'full_name'/i)
    expect(migration).toMatch(/role\s+text\s+not null\s+default\s+'student'/i)
    expect(migration).toMatch(/revoke all on all tables in schema public from public, anon, authenticated/i)
    expect(migration).toMatch(/grant select on public\.profiles, public\.courses, public\.lessons, public\.enrollments/i)
    expect(migration).toMatch(/create or replace function public\.start_lesson_view/i)
    expect(migration).toMatch(/create or replace function public\.complete_lesson_view/i)
    expect(migration).toMatch(/create or replace function public\.admin_reset_lesson_views/i)
    expect(migration).toMatch(/create or replace function private\.is_moveon_admin/i)
    expect(migration).toMatch(/create or replace function private\.can_read_calendar_event/i)
    expect(migration).toMatch(/create or replace function private\.is_moveon_active_user/i)
    expect(migration).toMatch(/grant usage on schema private to authenticated/i)
  })

  it('uses server identity and transaction locks to enforce two completed views', () => {
    expect(migration).toMatch(/auth\.uid\(\)/i)
    expect(migration).toMatch(/pg_advisory_xact_lock\(hashtextextended/i)
    expect(migration).toMatch(/status\s*=\s*'completed'/i)
    expect(migration).toMatch(/>=\s*2/i)
  })

  it('does not embed database credentials or privileged keys', () => {
    expect(migration).not.toMatch(/service_role|sb_secret_|postgresql:\/\/|password\s*[:=]/i)
  })

  it('filters expired events from class-target association rows', () => {
    expect(migration).toMatch(/create policy event_classes_read_member_or_admin[\s\S]*?calendar_events ce[\s\S]*?ce\.expires_at is null or ce\.expires_at >= now\(\)/i)
  })

  it('reuses one active attempt and prevents repeated start rows', () => {
    expect(migration).toMatch(/create unique index if not exists idx_lesson_views_one_started[\s\S]*?where status = 'started'/i)
    expect(migration).toMatch(/select a\.id into v_attempt_id[\s\S]*?where a\.student_id = v_student_id and a\.lesson_id = p_lesson_id and a\.status = 'started'[\s\S]*?if found then[\s\S]*?return v_attempt_id/i)
  })

  it('provides a manual one-time operator bootstrap without client role grants', () => {
    expect(bootstrap).toMatch(/begin;[\s\S]*?update public\.profiles[\s\S]*?set role = 'admin'[\s\S]*?where lower\(email\) = v_admin_email[\s\S]*?and role = 'student'[\s\S]*?and is_active[\s\S]*?returning id into v_admin_id[\s\S]*?commit;/i)
    expect(bootstrap).toMatch(/set role = 'admin',[\s\S]*?password_setup_required = true/i)
    expect(bootstrap).toMatch(/raise exception/i)
    expect(migration).not.toMatch(/grant\s+update\s*\([^)]*\brole\b/i)
  })
})
