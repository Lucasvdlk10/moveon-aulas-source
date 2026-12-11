import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { App } from './App'

function seedPlayableCourse() {
  localStorage.setItem('moveonCourses', JSON.stringify([{ id: 'fotografia', title: 'Fotografia', image: '/assets/img/fotografia.webp', lessons: [{ id: 'lesson-1', title: 'Fundamentos da câmera', videoUrl: 'https://cdn.example/aula.mp4', materials: [] }, { id: 'lesson-2', title: 'Direção e intensidade da luz', videoUrl: '', materials: [] }] }]))
}

function seedStudentContext({ courses, student = { id: 'student-ana', name: 'Ana Souza', email: 'ana@example.test', course: 'Fotografia', courses: ['Fotografia'], status: 'Ativo', progress: 20 } } = {}) {
  localStorage.setItem('moveonStudents', JSON.stringify([student]))
  localStorage.setItem('moveonProfile', JSON.stringify({ name: student.name, email: student.email }))
  if (courses) localStorage.setItem('moveonCourses', JSON.stringify(courses))
}

function courseFixture(materials = [], veterinarianMaterials = []) {
  return [
    { id: 'fotografia', title: 'Fotografia', image: '/assets/img/fotografia.webp', lessons: [{ id: 'lesson-1', title: 'Composição', videoUrl: '', materials }] },
    { id: 'veterinario', title: 'Auxiliar Veterinário', image: '/assets/img/auxiliar-veterinario.webp', lessons: [{ id: 'lesson-1', title: 'Rotina clínica', videoUrl: '', materials: veterinarianMaterials }] },
  ]
}

describe('MoveOn approved React experience', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    window.history.replaceState({}, '', '/')
  })

  it('renders the canonical approved login visual copy', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Suas aulas continuam daqui.' })).toBeInTheDocument()
    expect(screen.getByText('“Perdeu uma aula? O aprendizado não precisa parar.”')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Entrar na plataforma/ })).toBeInTheDocument()
  })

  it('uses the configured Vite base path for static assets on project Pages', () => {
    vi.stubEnv('BASE_URL', '/moveon-aulas-demo/')
    try {
      render(<App />)
      expect(screen.getByRole('img', { name: 'MoveOn' })).toHaveAttribute('src', '/moveon-aulas-demo/assets/img/logo.png')
      expect(screen.getByRole('img', { name: 'Aula prática de fotografia' })).toHaveAttribute('src', '/moveon-aulas-demo/assets/img/fotografia.webp')
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('uses consistent outline icons in the login fields', () => {
    render(<App />)
    expect(document.querySelector('.field-wrap svg[data-icon="mail"]')).toBeInTheDocument()
    expect(document.querySelector('.field-wrap svg[data-icon="lock"]')).toBeInTheDocument()
  })

  it('uses the shared outline icon for the sidebar support action', () => {
    render(<App initialScreen="dashboard" />)
    const supportButton = screen.getByRole('button', { name: /Abrir suporte/ })
    expect(supportButton.querySelector('svg[data-icon="arrowRight"]')).toBeInTheDocument()
  })

  it('rejects invalid credentials with a clear message', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.clear(screen.getByLabelText('E-mail'))
    await user.type(screen.getByLabelText('E-mail'), 'erro@example.com')
    await user.clear(screen.getByLabelText('Senha'))
    await user.type(screen.getByLabelText('Senha'), 'errada')
    await user.click(screen.getByRole('button', { name: /Entrar na plataforma/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('E-mail não encontrado nos registros de demonstração')
  })

  it('blocks disabled students before creating a demo session', async () => {
    const user = userEvent.setup()
    localStorage.setItem('moveonStudents', JSON.stringify([{ id: 'disabled-01', email: 'inactive@example.test', status: 'Desativado', courses: [] }]))
    render(<App />)
    await user.type(screen.getByLabelText('E-mail'), 'inactive@example.test')
    await user.click(screen.getByRole('button', { name: /Entrar na plataforma/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Acesso bloqueado: este aluno está desativado')
    expect(localStorage.getItem('moveonDemo')).toBeNull()
  })

  it('opens the approved student dashboard after demo login', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Entrar na plataforma/ }))
    expect(await screen.findByRole('heading', { name: /Fala, Nina/ })).toBeInTheDocument()
    expect(screen.getByText('O que você está aprendendo')).toBeInTheDocument()
  })

  it('opens, plays, pauses and closes the lesson player with Escape', async () => {
    const user = userEvent.setup()
    seedPlayableCourse()
    render(<App initialScreen="dashboard" />)
    const opener = screen.getAllByRole('button', { name: /Continuar aula/ })[0]
    await user.click(opener)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(dialog.querySelector('.student-lesson-list button svg[data-icon="play"].mo-icon')).toBeInTheDocument()
    const video = screen.getByLabelText('Vídeo da aula')
    Object.defineProperty(video, 'play', { configurable: true, value: vi.fn(() => { Object.defineProperty(video, 'paused', { configurable: true, value: false }); fireEvent.play(video); return Promise.resolve() }) })
    Object.defineProperty(video, 'pause', { configurable: true, value: vi.fn(() => { Object.defineProperty(video, 'paused', { configurable: true, value: true }); fireEvent.pause(video) }) })
    expect(screen.getByRole('button', { name: 'Reproduzir aula' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reproduzir aula' }))
    expect(screen.getByRole('button', { name: 'Pausar aula' }).querySelector('svg')).toHaveAttribute('data-icon', 'pause')
    await user.click(screen.getByRole('button', { name: 'Pausar aula' }))
    expect(screen.getByRole('button', { name: 'Reproduzir aula' }).querySelector('svg')).toHaveAttribute('data-icon', 'play')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('keeps keyboard focus inside the lesson dialog', async () => {
    const user = userEvent.setup()
    seedPlayableCourse()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getAllByRole('button', { name: /Continuar aula/ })[0])
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveFocus())
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(screen.getByRole('tab', { name: 'Anotações' })).toHaveFocus()
  })

  it('removes the closed mobile drawer from keyboard navigation', async () => {
    const previousWidth = window.innerWidth
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 800 })
    window.dispatchEvent(new Event('resize'))
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    const menu = document.getElementById('student-navigation')
    expect(menu).toHaveAttribute('inert')
    const trigger = screen.getByRole('button', { name: 'Abrir menu' })
    await user.click(trigger)
    expect(menu).not.toHaveAttribute('inert')
    expect(screen.getByRole('link', { name: /MoveOn/ })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(trigger).toHaveFocus()
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: previousWidth })
    window.dispatchEvent(new Event('resize'))
  })

  it('gives feedback when a secondary prototype action is used', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('button', { name: 'Ver todos os cursos' }))
    expect(screen.getByRole('status')).toHaveTextContent('Todos os cursos já estão visíveis')
  })

  it('persists the demo session only when remember me is selected', async () => {
    const user = userEvent.setup()
    localStorage.clear()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Entrar na plataforma/ }))
    expect(localStorage.getItem('moveonDemo')).toBe('1')
  })

  it('opens profile settings from the user menu', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('button', { name: 'Menu do perfil' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Configurações do perfil' }))
    expect(screen.getByRole('dialog', { name: 'Configurações do perfil' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Dados pessoais' })).toHaveAttribute('aria-selected', 'true')
  })

  it('saves profile data and updates the dashboard identity', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('button', { name: 'Menu do perfil' }))
    await user.click(screen.getByRole('menuitem', { name: 'Configurações do perfil' }))
    const name = screen.getByLabelText('Nome completo')
    await user.clear(name)
    await user.type(name, 'Lucas A. Design')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    expect(screen.queryByRole('dialog', { name: 'Configurações do perfil' })).not.toBeInTheDocument()
    expect(screen.getByText('Lucas A. Design')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('moveonProfile')).name).toBe('Lucas A. Design')
  })

  it('stores a selected profile photo locally in the demo account', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('button', { name: 'Menu do perfil' }))
    await user.click(screen.getByRole('menuitem', { name: 'Configurações do perfil' }))
    const avatarFile = new File(['demo-image-bytes'], 'avatar.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('Selecionar foto do perfil'), avatarFile)
    await waitFor(() => expect(screen.getByRole('img', { name: 'Foto de perfil' }).getAttribute('src')).toMatch(/^data:image\/png;base64,/))
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    expect(JSON.parse(localStorage.getItem('moveonProfile')).photo).toMatch(/^data:image\/png;base64,/)
  })

  it('renders the administrator command center', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="admin" />)
    expect(screen.getByRole('heading', { name: 'Gestão da plataforma' })).toBeInTheDocument()
    expect(screen.getByText('Alunos ativos')).toBeInTheDocument()
    expect(screen.getByText('Alunos cadastrados')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Alunos' }))
    expect(screen.getByRole('button', { name: 'Cadastrar aluno' })).toBeInTheDocument()
  })

  it.each([
    ['Alunos', 'Gestão de alunos'],
    ['Cursos e aulas', 'Cursos e aulas'],
    ['Turmas', 'Gestão de turmas'],
    ['Agenda', 'Agenda acadêmica'],
  ])('opens the administrator %s screen', async (menu, heading) => {
    const user = userEvent.setup()
    render(<App initialScreen="admin" />)
    await user.click(screen.getByRole('button', { name: menu }))
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
  })

  it('does not bypass login through protected view query parameters', () => {
    window.history.replaceState({}, '', '/?view=admin')
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Gestão MoveOn em um só lugar.' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Gestão da plataforma' })).not.toBeInTheDocument()
  })

  it('replaces a conflicting student session when administrator login is persisted', async () => {
    const user = userEvent.setup()
    sessionStorage.setItem('moveonDemo', '1')
    sessionStorage.setItem('moveonRole', 'student')
    window.history.replaceState({}, '', '/?view=admin')
    const view = render(<App />)
    await user.click(screen.getByRole('button', { name: /Entrar na plataforma/ }))
    expect(sessionStorage.getItem('moveonDemo')).toBeNull()
    expect(sessionStorage.getItem('moveonRole')).toBeNull()
    expect(localStorage.getItem('moveonRole')).toBe('admin')
    view.unmount()
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Gestão da plataforma' })).toBeInTheDocument()
  })

  it('opens the materials library with files attached to the enrolled courses only', async () => {
    const user = userEvent.setup()
    seedStudentContext({ courses: courseFixture([
      { name: 'Guia de composição.pdf', type: 'application/pdf', size: 1024, dataUrl: 'data:application/pdf;base64,JVBERi0=' },
    ], [{ name: 'Ficha clínica.pdf', type: 'application/pdf', size: 2048, dataUrl: 'data:application/pdf;base64,JVBERi0=' }]) })
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('link', { name: /Materiais/ }))
    expect(screen.getByRole('heading', { name: 'Biblioteca de materiais' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Guia de composição.pdf/ })).toHaveAttribute('download', 'Guia de composição.pdf')
    expect(screen.queryByText('Ficha clínica.pdf')).not.toBeInTheDocument()
    expect(document.querySelector('.feature-count')).toHaveTextContent('1')
    expect(document.querySelector('.feature-count')).toHaveTextContent('material disponível')
  })

  it('does not invent materials when a course has no files attached', async () => {
    const user = userEvent.setup()
    seedStudentContext({ courses: courseFixture() })
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('link', { name: /Materiais/ }))
    expect(screen.getByRole('heading', { name: 'Nenhum material disponível' })).toBeInTheDocument()
    expect(screen.getByText('Nenhum material foi disponibilizado para seus cursos.')).toBeInTheDocument()
    expect(document.querySelector('.materials-empty svg')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Guia de sinais vitais/ })).not.toBeInTheDocument()
  })

  it('navigates to the student agenda', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('link', { name: /Agenda/ }))
    expect(screen.getByRole('heading', { name: 'Sua agenda' })).toBeInTheDocument()
    expect(screen.getByText('Próximos compromissos')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Nenhum compromisso neste dia' })).toBeInTheDocument()
    expect(document.querySelector('.student-agenda-empty svg')).toBeInTheDocument()
  })

  it('renders the signed-in student identity after demo login', async () => {
    const user = userEvent.setup()
    seedStudentContext({ student: { id: 'student-lia', name: 'Lia Dias', email: 'lia@example.test', course: 'Fotografia', courses: ['Fotografia'], status: 'Ativo' } })
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Entrar na plataforma/ }))
    expect(await screen.findByRole('heading', { name: /Fala, Lia/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Menu do perfil' })).toHaveTextContent('Lia Dias')
  })

  it('removes redundant student-area labels while keeping the logo accessible', () => {
    render(<App initialScreen="dashboard" />)
    expect(screen.queryByText('ÁREA DO ALUNO · MOVEON')).not.toBeInTheDocument()
    expect(document.querySelector('.profile-copy small')).toHaveTextContent('Aluno MoveOn')
    expect(document.querySelector('.app-brand')?.textContent.trim()).toBe('')
    expect(screen.getByRole('img', { name: 'MoveOn' })).toBeInTheDocument()
  })

  it('renders notifications from active student agenda events', async () => {
    const user = userEvent.setup()
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1)
    const eventDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`
    seedStudentContext()
    localStorage.setItem('moveonAdminEvents', JSON.stringify([{ id: 'notice-1', title: 'Revisão de fotografia', recipientType: 'student', recipientIds: ['student-ana'], studentIds: ['student-ana'], date: eventDate, expiresAt: '2099-12-31' }]))
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('button', { name: 'Notificações' }))
    const panel = screen.getByRole('region', { name: 'Notificações recentes' })
    expect(within(panel).getByText('Revisão de fotografia')).toBeInTheDocument()
  })

  it('opens support from the profile card menu', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('button', { name: 'Menu do perfil' }))
    const menu = screen.getByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: /Ajuda e suporte/ })).toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /Ajuda e suporte/ }))
    expect(screen.getByRole('heading', { name: 'Como podemos ajudar?' })).toBeInTheDocument()
  })

  it('navigates to support and reports that no request was sent without a configured endpoint', async () => {
    const user = userEvent.setup()
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('link', { name: /Suporte/ }))
    expect(screen.getByRole('heading', { name: 'Como podemos ajudar?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'WhatsApp oficial pendente' })).toBeDisabled()
    expect(screen.getByText('Telefone e endereço da secretaria ainda não foram informados.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar solicitação' }).querySelector('svg[data-icon="arrowRight"]')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Descreva sua dúvida'), 'Não consigo abrir um material.')
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    expect(await screen.findByText(/não foi enviada.*integração da secretaria não configurada/i)).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
