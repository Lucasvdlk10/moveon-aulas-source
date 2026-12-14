import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from './App'
import { getLessonViews, completeLessonView, MAX_LESSON_VIEWS } from './moveonViews.js'

describe('MoveOn official frontend requirement slices', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    window.history.replaceState({}, '', '/')
  })

  async function enterAdmin(user) {
    window.history.replaceState({}, '', '/?view=admin')
    const view = render(<App />)
    await user.click(screen.getByRole('button', { name: /Entrar na plataforma/ }))
    return view
  }

  it('derives admin metrics from exactly twenty clearly fictitious student records', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    expect(screen.getByText(/Dados fictícios de teste/i)).toBeInTheDocument()
    expect(screen.getByText('Alunos cadastrados').nextElementSibling).toHaveTextContent('20')
    expect(screen.getByText('Alunos ativos').parentElement).toHaveTextContent('16')
    expect(screen.getByText('Progresso médio').parentElement).toHaveTextContent('49.6')
  })

  it('offers only the two approved seeded courses and no upcoming-lessons queue', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Cursos e aulas' }))
    expect(screen.getByText('Fotografia')).toBeInTheDocument()
    expect(screen.getByText('Auxiliar Veterinário')).toBeInTheDocument()
    expect(screen.queryByText('Atendimento e Vendas')).not.toBeInTheDocument()
    expect(screen.queryByText('Próximas aulas')).not.toBeInTheDocument()
  })

  it('opens a functioning course editor from Gerenciar curso', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Cursos e aulas' }))
    await user.click(screen.getAllByRole('button', { name: /Gerenciar curso/ })[0])
    expect(screen.getByRole('dialog', { name: /Editar curso/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Adicionar aula/ })).toBeInTheDocument()
  })

  it('creates a local demo course and persists its title', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Cursos e aulas' }))
    await user.click(screen.getByRole('button', { name: /Criar curso/ }))
    await user.type(screen.getByLabelText('Nome do curso'), 'Curso local de teste')
    await user.click(screen.getByRole('button', { name: 'Salvar curso' }))
    expect(screen.getByText('Curso local de teste')).toBeInTheDocument()
    expect(localStorage.getItem('moveonCourses')).toContain('Curso local de teste')
  })

  it('uses a calendar initialized to the current month and opens a create-event dialog', async () => {
    const today = new Date()
    const expectedMonth = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(today).replace(' de ', ' ').replace(/^./, value => value.toUpperCase())
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Agenda' }))
    expect(screen.getByRole('heading', { name: expectedMonth })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Novo evento/ }))
    expect(screen.getByRole('dialog', { name: /Novo evento/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/Destinatários/)).toBeInTheDocument()
    expect(screen.getByLabelText('Data de expiração')).toBeInTheDocument()
  })

  it('targets calendar events to the selected real class and only its enrolled students', async () => {
    const user = userEvent.setup()
    localStorage.setItem('moveonAdminClasses', JSON.stringify([{ id: 'class-fot-demo', name: 'Turma Foto A', courseId: 'fotografia', studentIds: ['demo-student-01', 'demo-student-03'] }]))
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Agenda' }))
    await user.click(screen.getByRole('button', { name: /Novo evento/ }))
    await user.type(screen.getByLabelText('Título'), 'Encontro da turma')
    await user.selectOptions(screen.getByLabelText('Turma'), 'class-fot-demo')
    await user.click(screen.getByRole('button', { name: 'Salvar evento' }))
    const event = JSON.parse(localStorage.getItem('moveonAdminEvents'))[0]
    expect(event).toMatchObject({ recipientType: 'class', recipient: 'Turma Foto A', classId: 'class-fot-demo', recipientIds: ['demo-student-01', 'demo-student-03'] })
  })

  it('targets calendar events to the selected individual student', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Agenda' }))
    await user.click(screen.getByRole('button', { name: /Novo evento/ }))
    await user.selectOptions(screen.getByLabelText('Destinatários'), 'student')
    await user.type(screen.getByLabelText('Título'), 'Aviso individual')
    await user.selectOptions(screen.getByLabelText('Aluno'), 'demo-student-01')
    await user.click(screen.getByRole('button', { name: 'Salvar evento' }))
    const event = JSON.parse(localStorage.getItem('moveonAdminEvents'))[0]
    expect(event).toMatchObject({ recipientType: 'student', recipientIds: ['demo-student-01'], studentIds: ['demo-student-01'] })
  })

  it('allows at most two completed lesson views and lets admin reset only the selected counter', async () => {
    const user = userEvent.setup()
    const firstStudent = { studentId: 'aluno01@example.test', courseId: 'fotografia', lessonId: 'lesson-1' }
    const secondStudent = { studentId: 'aluno02@example.test', courseId: 'veterinario', lessonId: 'lesson-1' }
    expect(MAX_LESSON_VIEWS).toBe(2)
    expect(completeLessonView(firstStudent)).toBe(1)
    expect(completeLessonView(firstStudent)).toBe(2)
    expect(completeLessonView(firstStudent)).toBe(2)
    completeLessonView(secondStudent)
    expect(getLessonViews(firstStudent)).toBe(2)
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Alunos' }))
    await user.click(screen.getAllByRole('button', { name: /Gerenciar/ })[0])
    expect(screen.getByText('2 / 2 visualizações')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /Zerar visualizações/ })[0])
    expect(getLessonViews(firstStudent)).toBe(0)
    expect(getLessonViews(secondStudent)).toBe(1)
  })

  it('shows functioning course tabs and persists notes by lesson', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getAllByRole('button', { name: /Continuar aula/ })[0])
    await user.click(screen.getByRole('tab', { name: 'Materiais' }))
    expect(screen.getByRole('tabpanel', { name: 'Materiais' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Anotações' }))
    expect(screen.getByRole('tab', { name: 'Anotações' })).toHaveAttribute('aria-selected', 'true')
    const notes = screen.getByRole('textbox', { name: /Anotações da aula/ })
    await user.type(notes, 'Rever luz natural')
    expect(localStorage.getItem('moveonLessonNotes')).toContain('Rever luz natural')
    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    await user.click(screen.getAllByRole('button', { name: /Continuar aula/ })[0])
    await user.click(screen.getByRole('tab', { name: 'Anotações' }))
    expect(screen.getByRole('textbox', { name: /Anotações da aula/ })).toHaveValue('Rever luz natural')
  })

  it('consolidates analytics in the dashboard with period/course filters and no separate reports nav', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    expect(screen.queryByRole('button', { name: 'Relatórios' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Período do dashboard')).toBeInTheDocument()
    expect(screen.getByLabelText('Curso do dashboard')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Período do dashboard'), 'custom')
    expect(screen.getByLabelText('Data inicial')).toBeInTheDocument()
    expect(screen.getByLabelText('Data final')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Exportar relatório/ })).toBeInTheDocument()
    expect(screen.getByText(/Dados fictícios de teste/i)).toBeInTheDocument()
  })

  it('creates a course with an explicit lesson count and a locally stored cover image', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Cursos e aulas' }))
    await user.click(screen.getByRole('button', { name: /Criar curso/ }))
    expect(screen.getByLabelText('Número de aulas')).toHaveValue(1)
    await user.clear(screen.getByLabelText('Número de aulas'))
    await user.type(screen.getByLabelText('Número de aulas'), '2')
    expect(screen.getByRole('group', { name: 'Aula 2' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nome do curso'), 'Curso demonstrativo novo')
    const cover = new File(['demo-image'], 'capa.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('Arquivo de capa'), cover)
    await user.click(screen.getByRole('button', { name: 'Salvar curso' }))
    const saved = JSON.parse(localStorage.getItem('moveonCourses'))
    const created = saved.find(course => course.title === 'Curso demonstrativo novo')
    expect(created.lessons).toHaveLength(2)
    expect(created.image).toMatch(/^data:image\/png;base64,/)
    await user.click(screen.getByRole('button', { name: 'Visão geral' }))
    expect(screen.getByText('Cursos publicados').parentElement).toHaveTextContent('3')
  })

  it('adds, replaces, removes and preserves lesson attachments for download', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Cursos e aulas' }))
    await user.click(screen.getByRole('button', { name: /Criar curso/ }))
    await user.type(screen.getByLabelText('Nome do curso'), 'Curso arquivos')
    const original = new File(['document'], 'guia.pdf', { type: 'application/pdf' })
    await user.upload(screen.getByLabelText('Anexos da aula 1'), original)
    expect(await screen.findByRole('link', { name: 'guia.pdf' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar curso' }))
    let saved = JSON.parse(localStorage.getItem('moveonCourses'))
    let created = saved.find(course => course.title === 'Curso arquivos')
    expect(created.lessons[0].materials[0].name).toBe('guia.pdf')
    await user.click(screen.getByRole('button', { name: 'Cursos e aulas' }))
    await user.click(screen.getByRole('button', { name: 'Gerenciar curso Curso arquivos' }))
    const replacement = new File(['replacement'], 'guia-atualizado.pdf', { type: 'application/pdf' })
    await user.upload(screen.getByLabelText('Anexos da aula 1'), replacement)
    expect(await screen.findByRole('link', { name: 'guia-atualizado.pdf' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'guia.pdf' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover material guia-atualizado.pdf' }))
    expect(screen.queryByRole('link', { name: 'guia-atualizado.pdf' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar curso' }))
    saved = JSON.parse(localStorage.getItem('moveonCourses'))
    created = saved.find(course => course.title === 'Curso arquivos')
    expect(created.lessons[0].materials).toEqual([])
  })

  it('routes Alunos to editable demo records with only Ativo and Desativado statuses', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Alunos' }))
    expect(screen.getByRole('heading', { name: 'Gestão de alunos' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(21)
    expect(screen.getByRole('button', { name: 'Cadastrar aluno' })).toBeInTheDocument()
    expect(screen.queryByText('Atenção')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeInTheDocument()
  })

  it('routes Turmas to functional dynamic class management, without fabricated schedule cards', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Turmas' }))
    expect(screen.getByRole('heading', { name: 'Gestão de turmas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Nova turma/ })).toBeInTheDocument()
    expect(screen.queryByText(/38 \/ 40 alunos/)).not.toBeInTheDocument()
    expect(screen.getByText(/nenhuma turma local cadastrada/i)).toBeInTheDocument()
  })

  it('creates an additional demo admin without persisting the temporary password', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Menu da conta administrativa' }))
    await user.click(screen.getByRole('menuitem', { name: 'Criar administrador' }))
    await user.type(screen.getByLabelText('Nome do administrador'), 'Admin de teste')
    await user.type(screen.getByLabelText('E-mail'), 'admin@example.test')
    await user.type(screen.getByLabelText('Senha provisória'), `demo-${window.crypto.randomUUID()}`)
    await user.click(screen.getByRole('button', { name: 'Registrar em modo demo' }))
    expect(localStorage.getItem('moveonDemoAdmins')).toContain('admin@example.test')
    expect(localStorage.getItem('moveonDemoAdmins')).not.toContain('password')
  })

  it('lets an admin reset the selected student and lesson counter only', async () => {
    const user = userEvent.setup()
    const firstStudent = { studentId: 'aluno01@example.test', courseId: 'fotografia', lessonId: 'lesson-1' }
    const secondStudent = { studentId: 'aluno02@example.test', courseId: 'veterinario', lessonId: 'lesson-1' }
    completeLessonView(firstStudent); completeLessonView(firstStudent); completeLessonView(secondStudent)
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Alunos' }))
    await user.click(screen.getAllByRole('button', { name: /Gerenciar/ })[0])
    expect(screen.getByText('2 / 2 visualizações')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /Zerar visualizações/ })[0])
    expect(getLessonViews(firstStudent)).toBe(0)
    expect(getLessonViews(secondStudent)).toBe(1)
  })

  it('supports logging out from both administrative navigation locations', async () => {
    const user = userEvent.setup()
    await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Menu da conta administrativa' }))
    await user.click(screen.getByRole('menuitem', { name: 'Sair da plataforma' }))
    expect(screen.getByRole('button', { name: /Entrar na plataforma/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Entrar na plataforma/ }))
    await user.click(screen.getByRole('button', { name: 'Sair da plataforma' }))
    expect(screen.getByRole('button', { name: /Entrar na plataforma/ })).toBeInTheDocument()
  })

  it('shows an unexpired admin event in the addressed student agenda with its expiry', async () => {
    const user = userEvent.setup()
    localStorage.setItem('moveonAdminClasses', JSON.stringify([{ id: 'class-fot-demo', name: 'Turma Foto A', courseId: 'fotografia', studentIds: ['demo-student-01'] }]))
    const view = await enterAdmin(user)
    await user.click(screen.getByRole('button', { name: 'Agenda' }))
    await user.click(screen.getByRole('button', { name: /Novo evento/ }))
    await user.type(screen.getByLabelText('Título'), 'Aviso para Fotografia')
    await user.click(screen.getByRole('button', { name: 'Salvar evento' }))
    const saved = JSON.parse(localStorage.getItem('moveonAdminEvents'))
    expect(saved[0].expiresAt).toBeTruthy()
    view.unmount()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('link', { name: /Agenda/ }))
    expect(screen.getByRole('heading', { name: 'Aviso para Fotografia' })).toBeInTheDocument()
    expect(screen.getByText(/Expira em/i)).toBeInTheDocument()
  })

  it('labels the WhatsApp contact as reserved without inventing a number', async () => {
    const user = userEvent.setup()
    render(<App initialScreen="dashboard" />)
    await user.click(screen.getByRole('link', { name: /Suporte/ }))
    expect(screen.getByRole('button', { name: 'WhatsApp oficial pendente' })).toBeDisabled()
    expect(screen.getByText('Número oficial ainda não informado.')).toBeInTheDocument()
    expect(screen.queryByText(/Ipatinga\/MG|Tempo médio de resposta/)).not.toBeInTheDocument()
  })
})
