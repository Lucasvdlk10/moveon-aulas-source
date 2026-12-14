import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261211205739_moveon_password_trigger.sql'), 'utf8')

describe('MoveOn password-change trigger migration', () => {
  it('clears the first-access gate only after the Auth password hash changes', () => {
    expect(migration).toMatch(/create or replace function private\.moveon_mark_password_setup_complete\(\)[\s\S]*?security definer[\s\S]*?set search_path = ''/i)
    expect(migration).toMatch(/new\.encrypted_password is distinct from old\.encrypted_password/i)
    expect(migration).toMatch(/update public\.profiles[\s\S]*?set password_setup_required = false[\s\S]*?where id = new\.id and password_setup_required/i)
    expect(migration).toMatch(/after update of encrypted_password on auth\.users[\s\S]*?when \(old\.encrypted_password is distinct from new\.encrypted_password\)/i)
  })

  it('removes the client-callable password-setup RPC and keeps trigger code private', () => {
    expect(migration).toMatch(/revoke all on function public\.complete_password_setup\(\) from public, anon, authenticated/i)
    expect(migration).toMatch(/drop function if exists public\.complete_password_setup\(\)/i)
    expect(migration).toMatch(/revoke all on function private\.moveon_mark_password_setup_complete\(\) from public, anon, authenticated/i)
  })
})
