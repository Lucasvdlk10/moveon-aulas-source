import { beforeEach, describe, expect, it } from 'vitest'
import { canStartLesson, completeLessonView, getLessonViews, resetLessonViews } from './moveonViews.js'

beforeEach(() => localStorage.clear())

describe('per-student lesson view limits', () => {
  it('allows exactly two completed views for one student and lesson, then blocks', () => {
    const key = { studentId: 'aluno01@example.test', courseId: 'fotografia', lessonId: 'lesson-1' }
    expect(canStartLesson(key)).toBe(true)
    expect(getLessonViews(key)).toBe(0)
    expect(completeLessonView(key)).toBe(1)
    expect(canStartLesson(key)).toBe(true)
    expect(completeLessonView(key)).toBe(2)
    expect(canStartLesson(key)).toBe(false)
    expect(completeLessonView(key)).toBe(2)
  })

  it('isolates counts by both student and lesson and resets only the selected key', () => {
    const first = { studentId: 'aluno01@example.test', courseId: 'fotografia', lessonId: 'lesson-1' }
    const secondStudent = { ...first, studentId: 'aluno02@example.test' }
    const secondLesson = { ...first, lessonId: 'lesson-2' }
    completeLessonView(first); completeLessonView(first); completeLessonView(secondStudent); completeLessonView(secondLesson)
    expect(getLessonViews(first)).toBe(2)
    expect(resetLessonViews(first)).toBe(0)
    expect(getLessonViews(first)).toBe(0)
    expect(getLessonViews(secondStudent)).toBe(1)
    expect(getLessonViews(secondLesson)).toBe(1)
  })
})
