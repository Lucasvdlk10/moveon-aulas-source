import { describe, expect, it } from 'vitest'
import { resolveMoveOnRuntime } from './runtimeMode.js'

describe('MoveOn runtime safety mode', () => {
  it('uses demo mode only in development by default', () => {
    expect(resolveMoveOnRuntime({ isDev: true, env: {} })).toBe('demo')
    expect(resolveMoveOnRuntime({ isDev: false, env: {} })).toBe('blocked')
  })

  it('requires an explicit production mode and a complete Supabase config before production runtime', () => {
    expect(resolveMoveOnRuntime({ isDev: false, env: { VITE_MOVEON_RUNTIME: 'production' } })).toBe('blocked')
    expect(resolveMoveOnRuntime({ isDev: false, env: { VITE_MOVEON_RUNTIME: 'production', VITE_SUPABASE_URL: 'https://nckxukuevmmxwuygrcxm.supabase.co' } })).toBe('blocked')
    expect(resolveMoveOnRuntime({ isDev: false, env: { VITE_MOVEON_RUNTIME: 'production', VITE_SUPABASE_URL: 'https://nckxukuevmmxwuygrcxm.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' } })).toBe('backend-pending')
  })

  it('rejects unknown runtime values instead of silently falling back to demo', () => {
    expect(resolveMoveOnRuntime({ isDev: true, env: { VITE_MOVEON_RUNTIME: 'prod' } })).toBe('blocked')
  })
})
