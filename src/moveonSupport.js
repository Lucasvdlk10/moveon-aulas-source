const configuredEndpoint = String(import.meta.env?.VITE_MOVEON_SUPPORT_ENDPOINT || '').trim()
const configuredWhatsAppUrl = String(import.meta.env?.VITE_MOVEON_WHATSAPP_URL || '').trim()

export function resolveOfficialWhatsAppUrl(value = configuredWhatsAppUrl) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return ''
    if (url.hostname === 'wa.me' && /^\/?\d{8,15}\/?$/.test(url.pathname)) return url.href
    if (url.hostname === 'api.whatsapp.com' && url.pathname === '/send' && /^\d{8,15}$/.test(url.searchParams.get('phone') || '')) return url.href
  } catch { return '' }
  return ''
}

export async function postMoveOnSupportRequest(payload, { endpoint = configuredEndpoint, fetchImpl = globalThis.fetch } = {}) {
  const destination = String(endpoint || '').trim()
  if (!destination) return { status: 'not-configured' }
  let url
  try { url = new URL(destination) } catch { throw new Error('O endpoint de suporte está inválido.') }
  if (url.protocol !== 'https:') throw new Error('O endpoint de suporte deve usar HTTPS.')
  if (typeof fetchImpl !== 'function') throw new Error('O envio de solicitações não está disponível neste navegador.')
  const response = await fetchImpl(url.href, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response?.ok) throw new Error('O serviço de suporte não aceitou a solicitação.')
  let body = null
  try { body = await response.json() } catch { /* an empty successful response is valid */ }
  return { status: 'sent', response: body }
}
