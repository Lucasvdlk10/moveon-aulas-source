import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductionAccess } from './ProductionAccess.jsx'

const authMocks = vi.hoisted(() => ({
  getMoveOnSessionProfile: vi.fn(),
  signInMoveOn: vi.fn(),
  requestMoveOnPasswordReset: vi.fn(),
}))

vi.mock('./ProductionWorkspace.jsx', () => ({
  ProductionWorkspace: ({ context, onSignOut, onChangePassword }) => <main><h1>{context.role === 'admin' ? 'Painel de gestão' : 'Minha aprendizagem'}</h1><button onClick={onChangePassword}>Definir ou alterar senha</button><button onClick={onSignOut}>Sair</button></main>,
}))

vi.mock('./moveonAuth.js', () => authMocks)

function makeClient() {
  let authListener = () => {}
  const client = {
    auth: {
      onAuthStateChange: vi.fn(callback => {
        authListener = callback
        return { data: { subscription: { unsubscribe: vi.fn() } } }
      }),
      updateUser: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(async () => ({ error: null })),
    },
    emitAuth: (event, session) => authListener(event, session),
  }
  return client
}

const syntheticPasswordInput = ['synthetic', 'credential', 'value'].join('-')

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState({}, '', '/')
  authMocks.getMoveOnSessionProfile.mockResolvedValue(null)
  authMocks.signInMoveOn.mockResolvedValue({
    user: { id: 'user-1' },
    profile: { id: 'user-1', full_name: 'Lucas', role: 'admin', is_active: true, password_setup_required: false },
    role: 'admin',
  })
  authMocks.requestMoveOnPasswordReset.mockResolvedValue(undefined)
})

describe('Production Supabase access gate', () => {
  it('preserves the approved split-screen MoveOn login visual and story panel', async () => {
    const client = makeClient()
    const { container } = render(<ProductionAccess client={client} />)
    await waitFor(() => expect(screen.getByLabelText('E-mail')).toBeInTheDocument())

    expect(screen.getByRole('heading', { name: 'Suas aulas continuam daqui.' })).toBeInTheDocument()
    expect(container.querySelector('.login-shell')).toBeInTheDocument()
    expect(container.querySelector('.login-form-panel')).toBeInTheDocument()
    expect(container.querySelector('.login-story > img')?.getAttribute('src')).toBeTruthy()
    expect(screen.getByText(/Perdeu uma aula\? O aprendizado não precisa parar\./)).toBeInTheDocument()
  })

  it('renders the administrator login only at /admin and rejects a student profile there', async () => {
    window.history.replaceState({}, '', '/admin')
    authMocks.signInMoveOn.mockResolvedValue({
      user: { id: 'student-1' },
      profile: { id: 'student-1', full_name: 'Aluno', role: 'student', is_active: true, password_setup_required: false },
      role: 'student',
    })
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    expect(await screen.findByRole('heading', { name: 'Login do administrador.' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'student@example.test' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'valid-user-input' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na plataforma' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/não autorizado/i)
    expect(client.auth.signOut).toHaveBeenCalledOnce()
  })

  it('forces first-access setup for a restored invitation session before data loads', async () => {
    window.history.replaceState({}, '', '/admin')
    authMocks.getMoveOnSessionProfile.mockResolvedValue({
      user: { id: 'user-1' },
      profile: { id: 'user-1', full_name: 'Lucas', role: 'admin', is_active: true, password_setup_required: true },
      role: 'admin',
    })
    render(<ProductionAccess client={makeClient()} />)
    expect(await screen.findByRole('heading', { name: 'Defina sua senha real.' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Painel de gestão' })).not.toBeInTheDocument()
  })

  it('renders the student login at /aluno and exposes the password only on demand', async () => {
    window.history.replaceState({}, '', '/aluno')
    authMocks.signInMoveOn.mockResolvedValue({ user: { id: 'student-1' }, profile: { id: 'student-1', full_name: 'Lucas', role: 'student', is_active: true, password_setup_required: false }, role: 'student' })
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    expect(await screen.findByRole('heading', { name: 'Login do aluno.' })).toBeInTheDocument()
    const input = screen.getByLabelText('Senha')
    expect(input).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(input).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('forces first-login password setup before showing the workspace', async () => {
    window.history.replaceState({}, '', '/admin')
    const client = makeClient()
    authMocks.signInMoveOn.mockResolvedValue({
      user: { id: 'user-1' },
      profile: { id: 'user-1', full_name: 'Lucas', role: 'admin', is_active: true, password_setup_required: true },
      role: 'admin',
    })
    render(<ProductionAccess client={client} />)
    await screen.findByRole('heading', { name: 'Login do administrador.' })
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'admin@example.test' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'invitation-session' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na plataforma' }))
    expect(await screen.findByRole('heading', { name: 'Defina sua senha real.' })).toBeInTheDocument()
    authMocks.getMoveOnSessionProfile.mockResolvedValue({
      user: { id: 'user-1' },
      profile: { id: 'user-1', full_name: 'Lucas', role: 'admin', is_active: true, password_setup_required: false },
      role: 'admin',
    })
    const newPasswordInput = screen.getByLabelText('Nova senha')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar nova senha' }))
    expect(newPasswordInput).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar nova senha' }))
    fireEvent.change(newPasswordInput, { target: { value: syntheticPasswordInput } })
    const confirmInput = screen.getByLabelText('Confirmar nova senha')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar confirmação' }))
    expect(confirmInput).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar confirmação' }))
    fireEvent.change(confirmInput, { target: { value: syntheticPasswordInput } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha' }))
    expect(await screen.findByRole('heading', { name: 'Painel de gestão' })).toBeInTheDocument()
    expect(client.auth.updateUser).toHaveBeenCalledWith({ password: syntheticPasswordInput })
    expect(client.auth.signOut).not.toHaveBeenCalled()
  })

  it('authenticates and routes based on the database profile role, never demo storage', async () => {
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    await waitFor(() => expect(screen.getByLabelText('E-mail')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'lucas@example.test' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'entered-only-in-form' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na plataforma' }))

    expect(await screen.findByRole('heading', { name: 'Painel de gestão' })).toBeInTheDocument()
    expect(authMocks.signInMoveOn).toHaveBeenCalledWith(client, { email: 'lucas@example.test', password: 'entered-only-in-form' })
    expect(localStorage.getItem('moveonRole')).toBeNull()
    expect(localStorage.getItem('moveonDemo')).toBeNull()
  })

  it('offers password recovery without revealing whether the address exists', async () => {
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    await waitFor(() => expect(screen.getByLabelText('E-mail')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'lucas@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Esqueci minha senha' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enviar link de recuperação' }))

    expect(await screen.findByText('Se a conta existir, você receberá um link para definir uma nova senha.')).toBeInTheDocument()
    expect(authMocks.requestMoveOnPasswordReset).toHaveBeenCalledWith(client, 'lucas@example.test', `${window.location.origin}/`)
  })

  it('sends admin recovery links back to the administrator route', async () => {
    window.history.replaceState({}, '', '/admin')
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    await screen.findByRole('heading', { name: 'Login do administrador.' })
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'admin@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Esqueci minha senha' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enviar link de recuperação' }))
    await waitFor(() => expect(authMocks.requestMoveOnPasswordReset).toHaveBeenCalledWith(client, 'admin@example.test', `${window.location.origin}/admin`))
  })

  it('lets the authenticated user set their own password without saving it or sending it to the app server', async () => {
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    await waitFor(() => expect(screen.getByLabelText('E-mail')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'lucas@example.test' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'current-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na plataforma' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Definir ou alterar senha' }))
    fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: 'new-user-password' } })
    fireEvent.change(screen.getByLabelText('Confirmar nova senha'), { target: { value: 'new-user-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha' }))

    await waitFor(() => expect(client.auth.updateUser).toHaveBeenCalledWith({ password: 'new-user-password' }))
    expect(client.auth.signOut).toHaveBeenCalledOnce()
    expect(await screen.findByText('Senha atualizada. Entre novamente com a nova senha.')).toBeInTheDocument()
    expect(localStorage.getItem('moveonPassword')).toBeNull()
  })

  it('opens the password form when Supabase returns a recovery session', async () => {
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    await waitFor(() => expect(screen.getByLabelText('E-mail')).toBeInTheDocument())
    client.emitAuth('PASSWORD_RECOVERY', { user: { id: 'user-1' } })

    expect(await screen.findByRole('heading', { name: 'Defina sua nova senha.' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nova senha')).toBeInTheDocument()
  })

  it('rejects mismatched new passwords before contacting Supabase', async () => {
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    await waitFor(() => expect(screen.getByLabelText('E-mail')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'lucas@example.test' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'current-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na plataforma' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Definir ou alterar senha' }))
    fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: 'new-password-one' } })
    fireEvent.change(screen.getByLabelText('Confirmar nova senha'), { target: { value: 'new-password-two' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha' }))

    expect(await screen.findByText('As senhas não coincidem.')).toBeInTheDocument()
    expect(client.auth.updateUser).not.toHaveBeenCalled()
  })

  it('signs out and returns to login without exposing a demo route', async () => {
    const client = makeClient()
    render(<ProductionAccess client={client} />)
    await waitFor(() => expect(screen.getByLabelText('E-mail')).toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'lucas@example.test' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'user-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na plataforma' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Sair' }))

    expect(client.auth.signOut).toHaveBeenCalledOnce()
    expect(await screen.findByRole('button', { name: 'Entrar na plataforma' })).toBeInTheDocument()
  })
})
