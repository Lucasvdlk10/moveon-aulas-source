import { describe, expect, it, beforeEach, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import StudentLessonPlayer from './StudentLessonPlayer.jsx'

const course = {
  id: 'fotografia', title: 'Fotografia', description: 'Luz, enquadramento e composição.',
  lessons: [
    { id: 'lesson-1', title: 'Luz natural', videoUrl: 'https://cdn.example/luz.mp4', materials: [{ name: 'guia.pdf', dataUrl: 'data:application/pdf;base64,JVBERi0=' }] },
    { id: 'lesson-2', title: 'Composição', videoUrl: 'https://cdn.example/composicao.mp4', materials: [] },
  ],
}

beforeEach(() => localStorage.clear())

describe('StudentLessonPlayer', () => {
  it('switches between overview, downloadable materials and personal notes', async () => {
    const user = userEvent.setup()
    render(<StudentLessonPlayer course={course} studentId="student@example.test" lessonId="lesson-1" viewsUsed={0} />)
    expect(screen.getByRole('tabpanel', { name: 'Visão Geral' })).toHaveTextContent('Luz, enquadramento e composição.')
    await user.click(screen.getByRole('tab', { name: 'Materiais' }))
    const download = screen.getByRole('link', { name: 'guia.pdf' })
    expect(download).toHaveAttribute('download', 'guia.pdf')
    await user.click(screen.getByRole('tab', { name: 'Anotações' }))
    expect(screen.getByRole('textbox', { name: 'Anotações da aula' })).toBeInTheDocument()
  })

  it('persists notes by student, course and lesson, without sharing them across lessons', async () => {
    const user = userEvent.setup()
    const view = render(<StudentLessonPlayer course={course} studentId="student@example.test" lessonId="lesson-1" viewsUsed={0} />)
    await user.click(screen.getByRole('tab', { name: 'Anotações' }))
    const notes = screen.getByRole('textbox', { name: 'Anotações da aula' })
    await user.type(notes, 'Rever luz lateral')
    expect(notes).toHaveValue('Rever luz lateral')
    expect(localStorage.getItem('moveonLessonNotes')).toContain('Rever luz lateral')
    view.rerender(<StudentLessonPlayer course={course} studentId="student@example.test" lessonId="lesson-2" viewsUsed={0} />)
    await user.click(screen.getByRole('tab', { name: 'Anotações' }))
    expect(screen.getByRole('textbox', { name: 'Anotações da aula' })).toHaveValue('')
    view.rerender(<StudentLessonPlayer course={course} studentId="student@example.test" lessonId="lesson-1" viewsUsed={0} />)
    await user.click(screen.getByRole('tab', { name: 'Anotações' }))
    expect(screen.getByRole('textbox', { name: 'Anotações da aula' })).toHaveValue('Rever luz lateral')
  })

  it('marks a twice-completed lesson as Visualizado and keeps other lessons available', () => {
    render(<StudentLessonPlayer course={course} studentId="student@example.test" lessonId="lesson-1" viewsUsed={2} getViewCount={lesson => lesson.id === 'lesson-1' ? 2 : 0} />)
    expect(screen.getAllByText('Visualizado').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Composição/ })).toBeEnabled()
    expect(screen.getByText(/Visualizações disponíveis: 0\/2/)).toBeInTheDocument()
  })

  it('closes through the X button and uses the course description tab by default', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<StudentLessonPlayer course={course} studentId="student@example.test" lessonId="lesson-1" viewsUsed={0} onClose={onClose} />)
    expect(screen.getByRole('tab', { name: 'Visão Geral' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
