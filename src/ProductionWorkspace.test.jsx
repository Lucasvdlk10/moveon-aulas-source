import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductionWorkspace } from './ProductionWorkspace.jsx'

const dataApi = vi.hoisted(() => ({
  loadAdminWorkspaceData: vi.fn(),
  loadStudentWorkspaceData: vi.fn(),
  saveClass: vi.fn(),
  saveCourse: vi.fn(),
  saveLesson: vi.fn(),
  saveLessonNote: vi.fn(),
  setClassStudent: vi.fn(),
  setEnrollment: vi.fn(),
  createCalendarEvent: vi.fn(),
  startLessonView: vi.fn(),
  completeLessonView: vi.fn(),
  resetLessonViews: vi.fn(),
}))

vi.mock('./moveonData.js', () => dataApi)
vi.mock('./RestrictedLessonPlayer.jsx', () => ({
  default: ({ onStart, onComplete }) => <div data-testid="server-enforced-player">
    <button type="button" onClick={async () => { await onStart() }}>Iniciar aula</button>
    <button type="button" onClick={onComplete}>Concluir aula</button>
  </div>,
}))

const client = { auth: { signOut: vi.fn(async () => ({ error: null })) } }
const adminContext = { user: { id: 'admin-1' }, profile: { id: 'admin-1', full_name: 'Lucas', role: 'admin', is_active: true }, role: 'admin' }
const studentContext = { user: { id: 'student-1' }, profile: { id: 'student-1', full_name: 'Ana', role: 'student', is_active: true }, role: 'student' }

beforeEach(() => {
  vi.clearAllMocks()
  dataApi.loadAdminWorkspaceData.mockResolvedValue({ students: [], courses: [], lessons: [], enrollments: [], classes: [], classMembers: [], events: [] })
  dataApi.loadStudentWorkspaceData.mockResolvedValue({ enrollments: [], courses: [], events: [], notes: [], attempts: [] })
  dataApi.saveCourse.mockResolvedValue({ id: 'course-new' })
  dataApi.saveLessonNote.mockResolvedValue({})
  dataApi.startLessonView.mockResolvedValue('attempt-1')
  dataApi.completeLessonView.mockResolvedValue(true)
  dataApi.resetLessonViews.mockResolvedValue(2)
  dataApi.setEnrollment.mockResolvedValue({})
  dataApi.saveClass.mockResolvedValue({})
  dataApi.setClassStudent.mockResolvedValue({})
  dataApi.createCalendarEvent.mockResolvedValue({ id: 'event-1' })
})

describe('Supabase-backed production workspace', () => {
  it('renders admin counts from live rows and creates a course through the data boundary', async () => {
    dataApi.loadAdminWorkspaceData.mockResolvedValue({
      students: [{ id: 'student-1', full_name: 'Ana', email: 'ana@example.test', is_active: true }],
      courses: [], lessons: [], enrollments: [], classes: [], classMembers: [], events: [],
    })
    render(<ProductionWorkspace client={client} context={adminContext} onSignOut={vi.fn()} onChangePassword={vi.fn()} />)
    expect(await screen.findByRole('heading', { name: 'Painel de gestão' })).toBeInTheDocument()
    expect(screen.getByText('Banco MoveOn conectado')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cursos e aulas' }))
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Fotografia básica' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar curso' }))

    await waitFor(() => expect(dataApi.saveCourse).toHaveBeenCalledWith(client, expect.objectContaining({ title: 'Fotografia básica', status: 'draft' })))
    expect(await screen.findByRole('status')).toHaveTextContent('Curso salvo no Supabase.')
  })

  it('loads only the signed-in student workspace and uses server RPCs for lesson views', async () => {
    dataApi.loadStudentWorkspaceData.mockResolvedValue({
      enrollments: [{ student_id: 'student-1', course_id: 'course-1', status: 'active' }],
      courses: [{ id: 'course-1', title: 'Fotografia', description: 'Luz e composição', lessons: [{ id: 'lesson-1', course_id: 'course-1', title: 'Luz natural', description: 'Aula prática', position: 1, video_asset_ref: 'https://video.example.test/aula.mp4', video_provider: 'hosted', materials: [] }] }],
      events: [], notes: [], attempts: [],
    })
    render(<ProductionWorkspace client={client} context={studentContext} onSignOut={vi.fn()} onChangePassword={vi.fn()} />)

    expect(await screen.findByRole('heading', { name: 'Minha aprendizagem' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Fotografia' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar aula' }))
    await waitFor(() => expect(dataApi.startLessonView).toHaveBeenCalledWith(client, 'lesson-1'))
    fireEvent.click(screen.getByRole('button', { name: 'Concluir aula' }))
    await waitFor(() => expect(dataApi.completeLessonView).toHaveBeenCalledWith(client, 'attempt-1'))
    expect(dataApi.loadStudentWorkspaceData).toHaveBeenCalledWith(client, 'student-1')
  })

  it('saves private lesson notes under the authenticated student and course', async () => {
    dataApi.loadStudentWorkspaceData.mockResolvedValue({
      enrollments: [{ student_id: 'student-1', course_id: 'course-1', status: 'active' }],
      courses: [{ id: 'course-1', title: 'Fotografia', description: '', lessons: [{ id: 'lesson-1', course_id: 'course-1', title: 'Luz natural', description: '', position: 1, video_asset_ref: '', video_provider: 'none', materials: [] }] }],
      events: [], notes: [], attempts: [],
    })
    render(<ProductionWorkspace client={client} context={studentContext} onSignOut={vi.fn()} onChangePassword={vi.fn()} />)
    await screen.findByRole('heading', { name: 'Luz natural' })
    fireEvent.change(screen.getByLabelText('Minhas anotações'), { target: { value: 'Rever a exposição.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar anotação' }))

    await waitFor(() => expect(dataApi.saveLessonNote).toHaveBeenCalledWith(client, {
      studentId: 'student-1', courseId: 'course-1', lessonId: 'lesson-1', content: 'Rever a exposição.',
    }))
  })

  it('resets lesson views only through the audited admin RPC with a reason', async () => {
    dataApi.loadAdminWorkspaceData.mockResolvedValue({
      students: [{ id: 'student-1', full_name: 'Ana', email: 'ana@example.test', is_active: true }],
      courses: [{ id: 'course-1', title: 'Fotografia' }],
      lessons: [{ id: 'lesson-1', course_id: 'course-1', title: 'Aula 1', position: 1 }],
      attempts: [{ id: 'attempt-1', student_id: 'student-1', course_id: 'course-1', lesson_id: 'lesson-1', status: 'completed' }],
      enrollments: [], classes: [], classMembers: [], events: [],
    })
    render(<ProductionWorkspace client={client} context={adminContext} onSignOut={vi.fn()} onChangePassword={vi.fn()} />)
    await screen.findByRole('heading', { name: 'Painel de gestão' })
    fireEvent.click(screen.getByRole('button', { name: 'Progresso' }))
    fireEvent.change(screen.getByLabelText('Motivo do reset — Ana, Aula 1'), { target: { value: 'Reposição autorizada' } })
    fireEvent.click(screen.getByRole('button', { name: 'Zerar visualizações — Ana · Aula 1' }))

    await waitFor(() => expect(dataApi.resetLessonViews).toHaveBeenCalledWith(client, {
      studentId: 'student-1', lessonId: 'lesson-1', reason: 'Reposição autorizada',
    }))
  })

  it('surfaces RLS/data errors without replacing the production screen with demo data', async () => {
    dataApi.loadStudentWorkspaceData.mockRejectedValue(new Error('Não foi possível carregar os dados da plataforma.'))
    render(<ProductionWorkspace client={client} context={studentContext} onSignOut={vi.fn()} onChangePassword={vi.fn()} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar os dados da plataforma.')
    expect(screen.queryByText('Fotografia')).not.toBeInTheDocument()
  })
})
