import { createClient } from '@supabase/supabase-js'

export const MOVEON_SUPABASE_PROJECT_REF = 'nckxukuevmmxwuygrcxm'

export function resolveMoveOnSupabaseConfig({ url, publishableKey }) {
  const normalizedUrl = String(url || '').trim()
  const normalizedKey = String(publishableKey || '').trim()
  if (!normalizedUrl && !normalizedKey) return null
  if (!normalizedUrl || !normalizedKey) throw new Error('Configure a URL e a chave publicável do Supabase juntas.')

  let parsedUrl
  try {
    parsedUrl = new URL(normalizedUrl)
  } catch {
    throw new Error('A URL do projeto Supabase é inválida.')
  }
  if (parsedUrl.protocol !== 'https:') throw new Error('A URL do Supabase deve usar HTTPS.')
  if (parsedUrl.hostname !== `${MOVEON_SUPABASE_PROJECT_REF}.supabase.co` || parsedUrl.pathname !== '/' || parsedUrl.search || parsedUrl.hash) {
    throw new Error('A URL não corresponde ao projeto Supabase MoveOn configurado.')
  }
  if (!normalizedKey.startsWith('sb_publishable_') || normalizedKey.length <= 'sb_publishable_'.length) {
    throw new Error('Use somente uma chave publicável sb_publishable_; credenciais administrativas não são aceitas no navegador.')
  }

  return { url: parsedUrl.origin, publishableKey: normalizedKey }
}

export function createMoveOnSupabaseClient({
  url = import.meta.env?.VITE_SUPABASE_URL,
  publishableKey = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY,
  createClient: clientFactory = createClient,
} = {}) {
  const config = resolveMoveOnSupabaseConfig({ url, publishableKey })
  if (!config) return null
  return clientFactory(config.url, config.publishableKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  })
}
