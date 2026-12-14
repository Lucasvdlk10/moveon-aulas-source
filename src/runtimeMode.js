import { resolveMoveOnSupabaseConfig } from './supabaseClient.js'

export function resolveMoveOnRuntime({ isDev = import.meta.env?.DEV === true, env = import.meta.env || {} } = {}) {
  const explicitMode = String(env.VITE_MOVEON_RUNTIME || '').trim().toLowerCase()
  if (explicitMode === 'demo') return 'demo'
  if (explicitMode === 'production') {
    try {
      return resolveMoveOnSupabaseConfig({
        url: env.VITE_SUPABASE_URL,
        publishableKey: env.VITE_SUPABASE_PUBLISHABLE_KEY,
      }) ? 'backend-pending' : 'blocked'
    } catch {
      return 'blocked'
    }
  }
  if (explicitMode) return 'blocked'
  return isDev ? 'demo' : 'blocked'
}
