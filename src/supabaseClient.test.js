import { describe, expect, it, vi } from 'vitest'
import { createMoveOnSupabaseClient, resolveMoveOnSupabaseConfig } from './supabaseClient.js'

describe('MoveOn Supabase client configuration', () => {
  const valid = {
    url: 'https://nckxukuevmmxwuygrcxm.supabase.co',
    publishableKey: 'sb_publishable_example_public_key',
  }

  it('returns null when backend variables are not configured', () => {
    expect(createMoveOnSupabaseClient({ url: '', publishableKey: '' })).toBeNull()
  })

  it('requires the exact project HTTPS URL and a publishable key', () => {
    expect(resolveMoveOnSupabaseConfig(valid)).toEqual({
      url: valid.url,
      publishableKey: valid.publishableKey,
    })
    expect(() => resolveMoveOnSupabaseConfig({ ...valid, url: 'http://nckxukuevmmxwuygrcxm.supabase.co' })).toThrow(/HTTPS/)
    expect(() => resolveMoveOnSupabaseConfig({ ...valid, url: 'https://attacker.example' })).toThrow(/URL não corresponde ao projeto Supabase MoveOn/)
    expect(() => resolveMoveOnSupabaseConfig({ ...valid, publishableKey: 'invalid_public_key' })).toThrow(/publishable/)
    expect(() => resolveMoveOnSupabaseConfig({ ...valid, publishableKey: 'sb_secret_never-use' })).toThrow(/publishable/)
  })

  it('creates one browser client with session persistence only after explicit config', () => {
    const createClient = vi.fn(() => ({ auth: {} }))
    const client = createMoveOnSupabaseClient({ ...valid, createClient })
    expect(client).toEqual({ auth: {} })
    expect(createClient).toHaveBeenCalledWith(valid.url, valid.publishableKey, {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
    })
  })
})
