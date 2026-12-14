import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getMoveOnSessionProfile,
  requestMoveOnPasswordReset,
  signInMoveOn,
} from './moveonAuth.js'

function makeClient({ profile = null, profileError = null, user = { id: 'user-1', email: 'lucas@example.test' }, signInError = null } = {}) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn(async () => ({ data: profile, error: profileError })),
  }
  return {
    from: vi.fn(() => query),
    auth: {
      signInWithPassword: vi.fn(async () => ({ data: { user }, error: signInError })),
      getUser: vi.fn(async () => ({ data: { user }, error: null })),
      signOut: vi.fn(async () => ({ error: null })),
      resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
    },
    query,
  }
}

const activeStudent = {
  id: 'user-1', email: 'lucas@example.test', full_name: 'Lucas', role: 'student', is_active: true,
  password_setup_required: false,
}

beforeEach(() => vi.restoreAllMocks())

describe('MoveOn Supabase Auth boundary', () => {
  it('authenticates with normalized email and hydrates role from the protected profile row', async () => {
    const client = makeClient({ profile: activeStudent })
    const result = await signInMoveOn(client, { email: '  LUCAS@EXAMPLE.TEST ', password: 'user-entered-only' })

    expect(client.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'lucas@example.test', password: 'user-entered-only' })
    expect(client.from).toHaveBeenCalledWith('profiles')
    expect(client.query.select).toHaveBeenCalledWith('id,email,full_name,role,is_active,password_setup_required')
    expect(result.profile).toEqual(activeStudent)
    expect(result.role).toBe('student')
  })

  it('fails closed and signs out when the profile is missing, inactive, or has an unknown role', async () => {
    for (const profile of [null, { ...activeStudent, is_active: false }, { ...activeStudent, role: 'owner' }]) {
      const client = makeClient({ profile })
      await expect(signInMoveOn(client, { email: 'lucas@example.test', password: 'x' })).rejects.toThrow(/Conta sem autorização/)
      expect(client.auth.signOut).toHaveBeenCalledOnce()
    }
  })

  it('uses a generic sign-in error and never queries role from editable Auth metadata', async () => {
    const client = makeClient({ signInError: new Error('provider detail') })
    await expect(signInMoveOn(client, { email: 'lucas@example.test', password: 'x' })).rejects.toThrow('E-mail ou senha inválidos.')
    expect(client.from).not.toHaveBeenCalled()
    expect(client.auth.signOut).not.toHaveBeenCalled()
  })

  it('restores only a verified Auth user and rejects an inactive profile', async () => {
    const client = makeClient({ profile: { ...activeStudent, is_active: false } })
    await expect(getMoveOnSessionProfile(client)).rejects.toThrow(/Conta sem autorização/)
    expect(client.auth.getUser).toHaveBeenCalledOnce()
    expect(client.auth.signOut).toHaveBeenCalledOnce()
  })

  it('fails closed when the first-password setup flag is missing or malformed', async () => {
    const client = makeClient({ profile: { ...activeStudent, password_setup_required: undefined } })
    await expect(signInMoveOn(client, { email: 'lucas@example.test', password: 'x' })).rejects.toThrow(/Conta sem autorização/)
    expect(client.auth.signOut).toHaveBeenCalledOnce()
  })

  it('returns null when there is no authenticated user', async () => {
    const client = makeClient({ user: null })
    await expect(getMoveOnSessionProfile(client)).resolves.toBeNull()
    expect(client.from).not.toHaveBeenCalled()
  })

  it('requests recovery at the current app origin without storing or receiving a password', async () => {
    const client = makeClient()
    await requestMoveOnPasswordReset(client, ' LUCAS@EXAMPLE.TEST ', 'https://platform.example.test/')
    expect(client.auth.resetPasswordForEmail).toHaveBeenCalledWith('lucas@example.test', {
      redirectTo: 'https://platform.example.test/',
    })
  })
})
