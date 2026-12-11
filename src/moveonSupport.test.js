import { beforeEach, describe, expect, it, vi } from 'vitest'
import { postMoveOnSupportRequest, resolveOfficialWhatsAppUrl } from './moveonSupport.js'

describe('MoveOn support integration boundaries', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('does not claim delivery or call the network when no official endpoint is configured', async () => {
    const fetchImpl = vi.fn()
    const result = await postMoveOnSupportRequest({ subject: 'Acesso', description: 'Ajuda' }, { endpoint: '', fetchImpl })
    expect(result).toEqual({ status: 'not-configured' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('posts a support request only to a configured HTTPS endpoint', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, status: 201, json: async () => ({ ticketId: 'ticket-demo' }) })
    const payload = { name: 'Ana Souza', email: 'ana@example.test', subject: 'Acesso', priority: 'Normal', description: 'Não abre o material.' }
    const result = await postMoveOnSupportRequest(payload, { endpoint: 'https://support.example.test/requests', fetchImpl })
    expect(result).toEqual({ status: 'sent', response: { ticketId: 'ticket-demo' } })
    expect(fetchImpl).toHaveBeenCalledWith('https://support.example.test/requests', expect.objectContaining({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }))
  })

  it('rejects insecure or malformed support endpoints before sending', async () => {
    const fetchImpl = vi.fn()
    await expect(postMoveOnSupportRequest({ description: 'x' }, { endpoint: 'http://support.example.test', fetchImpl })).rejects.toThrow(/HTTPS/i)
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('accepts only official WhatsApp HTTPS destinations and leaves unknown contact unset', () => {
    expect(resolveOfficialWhatsAppUrl('')).toBe('')
    expect(resolveOfficialWhatsAppUrl('https://wa.me/00000000')).toBe('https://wa.me/00000000')
    expect(resolveOfficialWhatsAppUrl('https://example.test/00000000')).toBe('')
    expect(resolveOfficialWhatsAppUrl('javascript:alert(1)')).toBe('')
  })
})
