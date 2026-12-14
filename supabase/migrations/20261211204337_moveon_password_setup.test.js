import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261211204337_moveon_password_setup.sql'), 'utf8')

describe('MoveOn first-access password gate migration', () => {
  it('requires new Auth profiles to set a personal password before accessing learning data', () => {
    expect(migration).toMatch(/add column if not exists password_setup_required boolean not null default true/i)
    expect(migration).toMatch(/create or replace function private\.is_moveon_active_user[\s\S]*?not p\.password_setup_required/i)
    expect(migration).toMatch(/create or replace function private\.is_moveon_admin[\s\S]*?not p\.password_setup_required/i)
    expect(migration).toMatch(/create or replace function private\.can_read_calendar_event[\s\S]*?not p\.password_setup_required/i)
  })

  it('blocks lesson view RPCs until onboarding completes', () => {
    expect(migration).toMatch(/create or replace function public\.start_lesson_view[\s\S]*?private\.is_moveon_active_user\(\)/i)
    expect(migration).toMatch(/create or replace function public\.complete_lesson_view[\s\S]*?private\.is_moveon_active_user\(\)/i)
  })

  it('exposes only an authenticated self-service RPC to clear the gate', () => {
    expect(migration).toMatch(/create or replace function public\.complete_password_setup\(\)[\s\S]*?security definer[\s\S]*?set search_path = ''[\s\S]*?auth\.uid\(\)[\s\S]*?where id = v_user_id and is_active/i)
    expect(migration).toMatch(/revoke all on function public\.complete_password_setup\(\) from public, anon, authenticated/i)
    expect(migration).toMatch(/grant execute on function public\.complete_password_setup\(\) to authenticated/i)
    expect(migration).not.toMatch(/grant\s+update\s*\([^)]*password_setup_required/i)
  })

  it('contains no credentials or privileged keys', () => {
    expect(migration).not.toMatch(/service_role|sb_secret_|postgresql:\/\/|password\s*[:=]/i)
  })
})
