import { useEffect, useState } from 'react'
import MoveOnIcon from './MoveOnIcon.jsx'
import { ProductionWorkspace } from './ProductionWorkspace.jsx'
import { getMoveOnSessionProfile, requestMoveOnPasswordReset, signInMoveOn } from './moveonAuth.js'
import './styles.css'
import './ProductionAccess.css'

function requestedRoleFromPath() {
  const path = String(window.location.pathname || '/').replace(/\/+$/, '').toLowerCase()
  if (path === '/admin') return 'admin'
  if (path === '/aluno') return 'student'
  return null
}

function publicAssetUrl(path) {
  const basePath = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')
  return `${basePath}${String(path).replace(/^\/+/, '')}`
}

export function ProductionAccess({ client }) {
  const requestedRole = requestedRoleFromPath()
  const [context, setContext] = useState(null)
  const [checking, setChecking] = useState(true)
  const [busy, setBusy] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [passwordChangeOpen, setPasswordChangeOpen] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const syncSession = async () => {
      try {
        const next = await getMoveOnSessionProfile(client)
        if (next && requestedRole && next.role !== requestedRole) {
          try { await client.auth.signOut() } catch { /* deny mismatched route even if sign-out fails */ }
          if (active) {
            setContext(null)
            setPassword('')
            setError('Credenciais inválidas ou acesso não autorizado para esta área.')
          }
          return
        }
        if (active) setContext(next)
      } catch (sessionError) {
        if (active) {
          setContext(null)
          setError(sessionError.message || 'Não foi possível validar a sessão. Entre novamente.')
        }
      } finally {
        if (active) setChecking(false)
      }
    }

    const { data: { subscription } = {} } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' && session) {
        setPasswordRecovery(true)
        setPasswordChangeOpen(false)
        setError('')
        setFeedback('')
      }
      if (!session) {
        setContext(null)
        setPasswordRecovery(false)
        setPasswordChangeOpen(false)
        setChecking(false)
        return
      }
      // Defer network validation until Supabase releases its auth event lock.
      window.setTimeout(() => { void syncSession() }, 0)
    })
    void syncSession()

    return () => {
      active = false
      subscription?.unsubscribe()
    }
  }, [client, requestedRole])

  async function submitSignIn(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      const next = await signInMoveOn(client, { email, password })
      if (requestedRole && next.role !== requestedRole) {
        await client.auth.signOut()
        setContext(null)
        setPassword('')
        setError('Credenciais inválidas ou acesso não autorizado para esta área.')
        return
      }
      setContext(next)
      setPassword('')
      setRecovering(false)
    } catch (signInError) {
      setPassword('')
      setError(signInError.message || 'Não foi possível entrar. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  async function submitRecovery(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      const resetPath = requestedRole === 'admin' ? '/admin' : requestedRole === 'student' ? '/aluno' : '/'
      const redirectTo = new URL(resetPath, window.location.origin).href
      await requestMoveOnPasswordReset(client, email, redirectTo)
      setFeedback('Se a conta existir, você receberá um link para definir uma nova senha.')
    } catch {
      setError('Não foi possível solicitar a recuperação agora. Tente novamente mais tarde.')
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    setBusy(true)
    setError('')
    try {
      const { error: signOutError } = await client.auth.signOut()
      if (signOutError) throw signOutError
      setContext(null)
      setPassword('')
      setPasswordRecovery(false)
      setPasswordChangeOpen(false)
      setNewPassword('')
      setConfirmPassword('')
      setFeedback('Sessão encerrada.')
    } catch {
      setError('Não foi possível encerrar a sessão. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  async function submitNewPassword(event) {
    event.preventDefault()
    setError('')
    setFeedback('')
    if (newPassword.length < 8) {
      setError('A nova senha precisa ter pelo menos 8 caracteres.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('As senhas não coincidem.')
      return
    }

    setBusy(true)
    let passwordUpdated = false
    try {
      const currentContext = context || await getMoveOnSessionProfile(client)
      if (!currentContext) throw new Error('Sessão de configuração expirada. Solicite um novo convite ou link de recuperação.')
      if (requestedRole && currentContext.role !== requestedRole) {
        await client.auth.signOut()
        setContext(null)
        setError('Credenciais inválidas ou acesso não autorizado para esta área.')
        return
      }
      const requiresSetup = currentContext.profile.password_setup_required === true
      const { error: updateError } = await client.auth.updateUser({ password: newPassword })
      if (updateError) throw updateError
      passwordUpdated = true
      if (requiresSetup) {
        const verifiedContext = await getMoveOnSessionProfile(client)
        if (!verifiedContext || verifiedContext.profile.password_setup_required) {
          throw new Error('O Auth ainda não confirmou a definição da senha. Tente novamente.')
        }
        setContext(verifiedContext)
        setPasswordRecovery(false)
        setPasswordChangeOpen(false)
        setNewPassword('')
        setConfirmPassword('')
        setShowNewPassword(false)
        setShowConfirmPassword(false)
        setFeedback('Senha definida. Acesso liberado para sua área MoveOn.')
        return
      }
      const { error: signOutError } = await client.auth.signOut()
      setContext(null)
      setPasswordRecovery(false)
      setPasswordChangeOpen(false)
      setPassword('')
      setNewPassword('')
      setConfirmPassword('')
      if (signOutError) {
        setError('A senha foi atualizada. Encerre a sessão e entre novamente com a nova senha.')
      } else {
        setFeedback('Senha atualizada. Entre novamente com a nova senha.')
      }
    } catch {
      setError(passwordUpdated
        ? 'A senha foi atualizada, mas não foi possível concluir a configuração. Tente novamente ou solicite suporte.'
        : 'Não foi possível atualizar a senha. Confira os requisitos e tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  if (checking) {
    return <main className="runtime-gate" role="status"><section className="runtime-gate-card"><p>Validando sua sessão segura…</p></section></main>
  }

  if (passwordRecovery || (context && (context.profile.password_setup_required || passwordChangeOpen))) {
    const firstAccess = context?.profile?.password_setup_required === true
    return <AuthLayout
      eyebrow="Proteção da sua conta"
      title={firstAccess ? 'Defina sua senha real.' : 'Defina sua nova senha.'}
      description={firstAccess
        ? 'Antes de acessar a plataforma, escolha e confirme uma senha pessoal. Ela é enviada diretamente ao Supabase Auth.'
        : 'Escolha uma senha que só você conheça. A atualização é enviada diretamente ao Supabase Auth.'}
    >
      <form onSubmit={submitNewPassword} noValidate>
        <label htmlFor="moveon-new-password">Nova senha</label>
        <div className="field-wrap"><span aria-hidden="true"><MoveOnIcon name="lock" size={18}/></span><input id="moveon-new-password" type={showNewPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} value={newPassword} onChange={event => setNewPassword(event.target.value)} required disabled={busy}/><button className="eye" type="button" onClick={() => setShowNewPassword(value => !value)} aria-label={showNewPassword ? 'Ocultar nova senha' : 'Mostrar nova senha'}><MoveOnIcon name="eye" size={17}/></button></div>
        <label htmlFor="moveon-confirm-password">Confirmar nova senha</label>
        <div className="field-wrap"><span aria-hidden="true"><MoveOnIcon name="lock" size={18}/></span><input id="moveon-confirm-password" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" minLength={8} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required disabled={busy}/><button className="eye" type="button" onClick={() => setShowConfirmPassword(value => !value)} aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'}><MoveOnIcon name="eye" size={17}/></button></div>
        <p className="login-error" role="alert">{error}</p>
        {feedback && <p className="auth-privacy-note" role="status">{feedback}</p>}
        <button className="primary-button full" type="submit" disabled={busy}>{busy ? 'Atualizando…' : 'Salvar senha'} <MoveOnIcon name="arrowRight"/></button>
      </form>
      {firstAccess
        ? <button className="text-button" type="button" disabled={busy} onClick={() => void signOut()}>Sair sem concluir</button>
        : <button className="text-button" type="button" disabled={busy} onClick={() => { setNewPassword(''); setConfirmPassword(''); if (passwordRecovery) void signOut(); else setPasswordChangeOpen(false) }}>Cancelar</button>}
    </AuthLayout>
  }

  if (context) {
    return <ProductionWorkspace
      client={client}
      context={context}
      onSignOut={signOut}
      onChangePassword={() => { setPasswordChangeOpen(true); setError(''); setFeedback('') }}
      authError={error}
    />
  }

  return <AuthLayout
    eyebrow={recovering ? 'Recuperação de acesso' : requestedRole === 'admin' ? 'ÁREA ADMINISTRATIVA' : requestedRole === 'student' ? 'ÁREA DO ALUNO' : 'ÁREA MOVEON'}
    title={recovering ? 'Recupere seu acesso.' : requestedRole === 'admin' ? 'Login do administrador.' : requestedRole === 'student' ? 'Login do aluno.' : 'Suas aulas continuam daqui.'}
    description={recovering
      ? 'Informe o e-mail da sua conta. Se ela existir, você receberá um link seguro para definir uma nova senha.'
      : requestedRole === 'admin'
        ? 'Acesso restrito ao perfil administrador autorizado da MoveOn.'
        : requestedRole === 'student'
          ? 'Entre com seu perfil de aluno para acessar somente seus cursos e materiais.'
          : 'Entre com sua conta MoveOn. Seu perfil e sua autorização são confirmados no banco.'}
  >
    <form onSubmit={recovering ? submitRecovery : submitSignIn} noValidate>
      <label htmlFor="moveon-auth-email">E-mail</label>
      <div className="field-wrap"><span aria-hidden="true"><MoveOnIcon name="mail" size={18}/></span><input id="moveon-auth-email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required disabled={busy}/></div>
      {!recovering && <>
        <label htmlFor="moveon-auth-password">Senha</label>
        <div className="field-wrap"><span aria-hidden="true"><MoveOnIcon name="lock" size={18}/></span><input id="moveon-auth-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required disabled={busy}/><button className="eye" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}><MoveOnIcon name="eye" size={17}/></button></div>
      </>}
      <div className="form-row"><span className="auth-session-note">Sessão protegida pelo Supabase Auth</span><button className="text-button" type="button" disabled={busy} onClick={() => { setRecovering(value => !value); setError(''); setFeedback(''); setPassword('') }}>{recovering ? 'Voltar para entrar' : 'Esqueci minha senha'}</button></div>
      <p className="login-error" role="alert">{error}</p>
      {feedback && <p className="auth-privacy-note" role="status">{feedback}</p>}
      <button className="primary-button full" type="submit" disabled={busy}>{busy ? 'Aguarde…' : recovering ? 'Enviar link de recuperação' : 'Entrar na plataforma'} <MoveOnIcon name="arrowRight"/></button>
    </form>
    {!recovering && <nav className="auth-area-links" aria-label="Áreas da MoveOn"><a href="/admin" aria-current={requestedRole === 'admin' ? 'page' : undefined}>Administrador</a><a href="/aluno" aria-current={requestedRole === 'student' ? 'page' : undefined}>Aluno</a></nav>}
    <p className="auth-privacy-note">A senha é validada pelo Supabase Auth; não é salva em arquivo nem armazenada pela MoveOn.</p>
  </AuthLayout>
}

function AuthLayout({ eyebrow, title, description, children }) {
  return <main className="login-shell">
    <section className="login-form-panel" aria-labelledby="moveon-auth-title">
      <div className="login-card">
        <div className="prototype-label"><span/> Acesso seguro · Supabase Auth</div>
        <img className="login-logo" src={publicAssetUrl('assets/img/logo.png')} alt="MoveOn" />
        <p className="login-kicker">{eyebrow}</p>
        <h1 id="moveon-auth-title">{title}</h1>
        <p className="login-intro">{description}</p>
        {children}
      </div>
    </section>
    <section className="login-story" aria-label="Apresentação da plataforma">
      <img src={publicAssetUrl('assets/img/fotografia.webp')} alt="Aula prática de fotografia" />
      <div className="story-overlay" />
      <div className="story-content">
        <div className="story-index">MOVEON / CONTEÚDO QUE ACOMPANHA</div>
        <blockquote>“Perdeu uma aula? O aprendizado não precisa parar.”</blockquote>
        <p>Revise o conteúdo no seu tempo e volte para a próxima aula mais preparado.</p>
        <div className="story-proof"><span><b>02</b> cursos piloto</span><span><b>24h</b> acesso ao conteúdo</span><span><b>01</b> lugar para aprender</span></div>
      </div>
    </section>
  </main>
}
