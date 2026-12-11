import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminClassManager } from './AdminClassManager'
import { getVisibleStudentEvents } from './moveonStudentEvents.js'

const students = [
  { id: 's1', name: 'Ana Silva', email: 'ana@example.test', course: 'Fotografia', progress: 50 },
  { id: 's2', name: 'Bia Costa', email: 'bia@example.test', course: 'Fotografia', progress: 100 },
  { id: 's3', name: 'Caio Reis', email: 'caio@example.test', course: 'Auxiliar Veterinário', progress: 25 },
]
const courses = [{ id: 'photo', name: 'Fotografia' }, { id: 'vet', name: 'Auxiliar Veterinário' }]

beforeEach(() => localStorage.clear())

describe('AdminClassManager local demonstration', () => {
  it('creates a class, opens its manager, and dynamically assigns and unassigns students', async () => {
    const user = userEvent.setup()
    render(<AdminClassManager students={students} courses={courses} notify={vi.fn()} />)
    expect(screen.getByText(/demonstração local/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /nova turma/i }))
    await user.type(screen.getByLabelText('Nome da turma'), 'Fotografia noite')
    await user.selectOptions(screen.getByLabelText('Curso'), 'photo')
    await user.click(screen.getByRole('button', { name: 'Salvar turma' }))
    expect(screen.getByText('Fotografia noite')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /abrir turma fotografia noite/i }))
    expect(screen.getByRole('dialog', { name: /Fotografia noite/i })).toBeInTheDocument()
    await user.click(screen.getByLabelText(/Ana Silva/))
    expect(screen.getByText('Alunos atribuídos: 1')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('moveonAdminClasses'))[0].studentIds).toContain('s1')
    await user.click(screen.getByLabelText(/Ana Silva/))
    expect(screen.getByText('Alunos atribuídos: 0')).toBeInTheDocument()
  })

  it('edits an existing class and selects its course', async () => {
    const user = userEvent.setup()
    localStorage.setItem('moveonAdminClasses', JSON.stringify([{ id: 'c1', name: 'Grupo inicial', courseId: 'photo', studentIds: [] }]))
    render(<AdminClassManager students={students} courses={courses} notify={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /editar turma grupo inicial/i }))
    await user.clear(screen.getByLabelText('Nome da turma'))
    await user.type(screen.getByLabelText('Nome da turma'), 'Grupo atualizado')
    await user.selectOptions(screen.getByLabelText('Curso'), 'vet')
    await user.click(screen.getByRole('button', { name: 'Salvar turma' }))
    expect(screen.getByText('Grupo atualizado')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('moveonAdminClasses'))[0].courseId).toBe('vet')
  })

  it('sends a targeted calendar announcement to enrolled students with expiry', async () => {
    const notify = vi.fn()
    const user = userEvent.setup()
    localStorage.setItem('moveonAdminClasses', JSON.stringify([{ id: 'c1', name: 'Grupo inicial', courseId: 'photo', studentIds: ['s1', 's2'] }]))
    render(<AdminClassManager students={students} courses={courses} notify={notify} />)
    await user.click(screen.getByRole('button', { name: /abrir turma grupo inicial/i }))
    await user.type(screen.getByLabelText('Aviso para a turma'), 'Aula especial')
    await user.type(screen.getByLabelText('Data do evento'), '2026-11-14')
    await user.type(screen.getByLabelText('Expira em'), '2027-01-15')
    await user.click(screen.getByRole('button', { name: 'Enviar aviso à turma' }))
    const events = JSON.parse(localStorage.getItem('moveonAdminEvents'))
    expect(events[0]).toMatchObject({ title: 'Aula especial', date: '2026-11-14', recipientType: 'class', recipientIds: ['s1', 's2'], studentIds: ['s1', 's2'], expiresAt: '2027-01-15' })
    const visible = getVisibleStudentEvents(events, students[0], new Date('2026-11-04T12:00:00Z'))
    expect(visible).toHaveLength(1)
    expect(visible[0]).toMatchObject({ day: 14, month: 10, year: 2026 })
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/2 alunos/i))
  })

  it('shows progress from assigned student records and omits attendance without actual data', () => {
    localStorage.setItem('moveonAdminClasses', JSON.stringify([{ id: 'c1', name: 'Grupo inicial', courseId: 'photo', studentIds: ['s1', 's2'] }]))
    render(<AdminClassManager students={students} courses={courses} notify={vi.fn()} />)
    const card = screen.getByRole('article', { name: /Grupo inicial/i })
    expect(within(card).getByText('Progresso médio')).toBeInTheDocument()
    expect(within(card).getByText('75%')).toBeInTheDocument()
    expect(within(card).getByText(/sem dados de frequência/i)).toBeInTheDocument()
  })

  it('calculates frequency only from supplied attendanceRate values', () => {
    const records = students.map(student => ({ ...student, attendanceRate: student.id === 's1' ? 80 : 100 }))
    localStorage.setItem('moveonAdminClasses', JSON.stringify([{ id: 'c1', name: 'Grupo inicial', courseId: 'photo', studentIds: ['s1', 's2'] }]))
    render(<AdminClassManager students={records} courses={courses} notify={vi.fn()} />)
    const card = screen.getByRole('article', { name: /Grupo inicial/i })
    expect(within(card).getByText('90%')).toBeInTheDocument()
  })
  it('shows an illustrated and structured empty state for new class lists', () => {
    render(<AdminClassManager students={students} courses={courses} notify={vi.fn()} />)
    const empty = screen.getByRole('status')
    expect(within(empty).getByRole('heading', { name: 'Nenhuma turma cadastrada' })).toBeInTheDocument()
    expect(empty.querySelector('svg')).not.toBeNull()
  })
})
