import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261211210412_moveon_password_trigger_auth_role.sql'), 'utf8')

describe('MoveOn password trigger Auth-role grant migration', () => {
  it('grants the private trigger only to Supabase Auth service role', () => {
    expect(migration).toMatch(/grant usage on schema private to supabase_auth_admin/i)
    expect(migration).toMatch(/grant execute on function private\.moveon_mark_password_setup_complete\(\) to supabase_auth_admin/i)
    expect(migration).not.toMatch(/grant\s+execute[\s\S]*?to\s+(public|anon|authenticated)\b/i)
  })
})
