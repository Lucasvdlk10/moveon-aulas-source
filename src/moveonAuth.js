function normalizedEmail(value) {
  return String(value || '').trim().toLowerCase()
}

function isValidProfile(profile, userId) {
  return Boolean(
    profile &&
    profile.id === userId &&
    profile.is_active === true &&
    typeof profile.password_setup_required === 'boolean' &&
    (profile.role === 'admin' || profile.role === 'student'),
  )
}

async function readActiveProfile(client, userId) {
  let data
  let error
  try {
    ({ data, error } = await client
      .from('profiles')
      .select('id,email,full_name,role,is_active,password_setup_required')
      .eq('id', userId)
      .maybeSingle())
  } catch {
    throw new Error('Não foi possível validar o perfil desta conta.')
  }

  if (error) throw new Error('Não foi possível validar o perfil desta conta.')
  if (!isValidProfile(data, userId)) {
    throw new Error('Conta sem autorização ativa para acessar a plataforma.')
  }
  return data
}

async function signOutQuietly(client) {
  try {
    await client.auth.signOut()
  } catch {
    // Keep the caller's fail-closed error message; never expose provider internals.
  }
}

export async function signInMoveOn(client, { email, password }) {
  const normalized = normalizedEmail(email)
  if (!normalized || !String(password || '')) {
    throw new Error('Informe e-mail e senha.')
  }

  let data
  let error
  try {
    ({ data, error } = await client.auth.signInWithPassword({ email: normalized, password }))
  } catch {
    throw new Error('Não foi possível conectar ao serviço de acesso. Tente novamente.')
  }
  if (error || !data?.user?.id) {
    throw new Error('E-mail ou senha inválidos.')
  }

  try {
    const profile = await readActiveProfile(client, data.user.id)
    return { user: data.user, profile, role: profile.role }
  } catch (profileError) {
    await signOutQuietly(client)
    throw profileError
  }
}

export async function getMoveOnSessionProfile(client) {
  let data
  let error
  try {
    ({ data, error } = await client.auth.getUser())
  } catch {
    await signOutQuietly(client)
    throw new Error('Não foi possível validar a sessão. Entre novamente.')
  }
  if (error) {
    await signOutQuietly(client)
    throw new Error('Não foi possível validar a sessão. Entre novamente.')
  }
  if (!data?.user?.id) return null

  try {
    const profile = await readActiveProfile(client, data.user.id)
    return { user: data.user, profile, role: profile.role }
  } catch (profileError) {
    await signOutQuietly(client)
    throw profileError
  }
}

export async function requestMoveOnPasswordReset(client, email, redirectTo) {
  const normalized = normalizedEmail(email)
  if (!normalized) throw new Error('Informe o e-mail da conta.')

  let redirect
  try {
    redirect = new URL(redirectTo)
  } catch {
    throw new Error('O endereço de retorno da recuperação é inválido.')
  }
  if (redirect.protocol !== 'https:' && redirect.hostname !== 'localhost') {
    throw new Error('A recuperação exige um endereço HTTPS autorizado.')
  }

  const { error } = await client.auth.resetPasswordForEmail(normalized, {
    redirectTo: redirect.href,
  })
  if (error) throw new Error('Não foi possível solicitar a recuperação agora.')
}
