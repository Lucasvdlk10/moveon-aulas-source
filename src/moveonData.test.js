import { describe, expect, it, vi } from 'vitest'
import {
  completeLessonView,
  createCalendarEvent,
  loadAdminWorkspaceData,
  loadStudentWorkspaceData,
  resetLessonViews,
  saveClass,
  saveCourse,
  saveLesson,
  saveLessonNote,
  setEnrollment,
  startLessonView,
} from './moveonData.js'

function builder(response) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    in: vi.fn(() => query),
    order: vi.fn(() => query),
    insert: vi.fn(() => query),
    update: vi.fn(() => query),
    delete: vi.fn(() => query),
    upsert: vi.fn(() => query),
    single: vi.fn(async () => response),
    then: (resolve, reject) => Promise.resolve(response).then(resolve, reject),
  }
  return query
}

function makeClient(responses = {}, rpcResponses = {}) {
  const queries = Object.fromEntries(Object.entries(responses).map(([table, response]) => [table, builder(response)]))
  return {
    queries,
    from: vi.fn(table => queries[table]),
    rpc: vi.fn(async (name, args) => rpcResponses[name] || { data: null, error: null, calledWith: { name, args } }),
  }
}

const empty = { data: [], error: null }

describe('MoveOn RLS-backed data access', () => {
  it('loads admin records only from the expected Supabase tables', async () => {
    const client = makeClient({
      profiles: { data: [{ id: 'student-1', role: 'student' }], error: null },
      courses: { data: [{ id: 'course-1', title: 'Curso' }], error: null },
      lessons: empty,
      enrollments: empty,
      classes: empty,
      class_members: empty,
      calendar_events: empty,
      lesson_view_attempts: { data: [{ id: 'attempt-1', student_id: 'student-1', lesson_id: 'lesson-1', status: 'completed' }], error: null },
    })
    const result = await loadAdminWorkspaceData(client)

    expect(client.from.mock.calls.map(([table]) => table).sort()).toEqual([
      'calendar_events', 'class_members', 'classes', 'courses', 'enrollments', 'lesson_view_attempts', 'lessons', 'profiles',
    ])
    expect(result.students).toEqual([{ id: 'student-1', role: 'student' }])
    expect(result.courses).toEqual([{ id: 'course-1', title: 'Curso' }])
    expect(result.attempts).toEqual([{ id: 'attempt-1', student_id: 'student-1', lesson_id: 'lesson-1', status: 'completed' }])
  })

  it('returns an empty student workspace without querying unrelated courses or lessons', async () => {
    const client = makeClient({
      enrollments: empty,
      calendar_events: empty,
      lesson_notes: empty,
      lesson_view_attempts: empty,
    })
    const result = await loadStudentWorkspaceData(client, 'student-1')

    expect(result.courses).toEqual([])
    expect(client.from.mock.calls.map(([table]) => table)).not.toContain('profiles')
    expect(client.from.mock.calls.map(([table]) => table)).not.toContain('courses')
    expect(client.from.mock.calls.map(([table]) => table)).not.toContain('lessons')
  })

  it('groups only active enrolled courses with their published lessons', async () => {
    const client = makeClient({
      enrollments: { data: [{ student_id: 'student-1', course_id: 'course-1', status: 'active' }], error: null },
      courses: { data: [{ id: 'course-1', title: 'Fotografia', status: 'published' }], error: null },
      lessons: { data: [{ id: 'lesson-1', course_id: 'course-1', position: 1, is_published: true }], error: null },
      calendar_events: empty,
      lesson_notes: empty,
      lesson_view_attempts: empty,
    })
    const result = await loadStudentWorkspaceData(client, 'student-1')

    expect(client.queries.enrollments.eq).toHaveBeenCalledWith('student_id', 'student-1')
    expect(client.queries.enrollments.eq).toHaveBeenCalledWith('status', 'active')
    expect(client.queries.courses.in).toHaveBeenCalledWith('id', ['course-1'])
    expect(result.courses[0].lessons).toEqual([{ id: 'lesson-1', course_id: 'course-1', position: 1, is_published: true }])
  })

  it('fails closed when an RLS-backed data query returns an error', async () => {
    const client = makeClient({
      profiles: { data: null, error: new Error('provider detail') },
      courses: empty, lessons: empty, enrollments: empty, classes: empty, class_members: empty, calendar_events: empty, lesson_view_attempts: empty,
    })
    await expect(loadAdminWorkspaceData(client)).rejects.toThrow('Não foi possível carregar os dados da plataforma.')
  })

  it('upserts lesson notes using the composite student/lesson key', async () => {
    const response = { data: { student_id: 'student-1', lesson_id: 'lesson-1', content: 'Anotação' }, error: null }
    const query = builder(response)
    const client = { from: vi.fn(() => query) }
    query.single = vi.fn(async () => response)
    const result = await saveLessonNote(client, { studentId: 'student-1', courseId: 'course-1', lessonId: 'lesson-1', content: 'Anotação' })

    expect(client.from).toHaveBeenCalledWith('lesson_notes')
    expect(query.upsert).toHaveBeenCalledWith({ student_id: 'student-1', course_id: 'course-1', lesson_id: 'lesson-1', content: 'Anotação' }, { onConflict: 'student_id,lesson_id' })
    expect(result).toEqual(response.data)
  })

  it('creates courses with a normalized slug and explicit draft status', async () => {
    const response = { data: { id: 'course-1', slug: 'fotografia-profissional', title: 'Fotografia Profissional' }, error: null }
    const query = builder(response)
    const client = { from: vi.fn(() => query) }
    const result = await saveCourse(client, { title: 'Fotografia Profissional', description: 'Introdução' })

    expect(query.insert).toHaveBeenCalledWith({
      slug: 'fotografia-profissional', title: 'Fotografia Profissional', description: 'Introdução', cover_path: null, status: 'draft',
    })
    expect(result).toEqual(response.data)
  })

  it('rejects invalid course and lesson data before making database requests', async () => {
    const client = { from: vi.fn() }
    await expect(saveCourse(client, { title: '!!!' })).rejects.toThrow(/identificador válido/)
    await expect(saveLesson(client, { course_id: 'course-1', title: 'Aula', position: 0 })).rejects.toThrow(/campos obrigatórios/)
    expect(client.from).not.toHaveBeenCalled()
  })

  it('writes course enrollments using the server-approved composite key', async () => {
    const response = { data: { student_id: 'student-1', course_id: 'course-1', status: 'active' }, error: null }
    const query = builder(response)
    const client = { from: vi.fn(() => query) }
    const result = await setEnrollment(client, { studentId: 'student-1', courseId: 'course-1' })

    expect(client.from).toHaveBeenCalledWith('enrollments')
    expect(query.upsert).toHaveBeenCalledWith({ student_id: 'student-1', course_id: 'course-1', status: 'active' }, { onConflict: 'student_id,course_id' })
    expect(result).toEqual(response.data)
  })

  it('creates a calendar event and its explicit student target', async () => {
    const event = { id: 'event-1', title: 'Aula ao vivo' }
    const eventQuery = builder({ data: event, error: null })
    const targetQuery = builder({ data: { event_id: 'event-1', student_id: 'student-1' }, error: null })
    const client = { from: vi.fn(table => table === 'calendar_events' ? eventQuery : targetQuery) }
    const result = await createCalendarEvent(client, {
      title: 'Aula ao vivo',
      event_type: 'class',
      starts_at: '2026-12-20T19:00:00-03:00',
      expires_at: '2026-12-20T21:00:00-03:00',
      created_by: 'admin-1',
      student_id: 'student-1',
    })

    expect(client.from.mock.calls.map(([table]) => table)).toEqual(['calendar_events', 'calendar_event_students'])
    expect(targetQuery.insert).toHaveBeenCalledWith({ event_id: 'event-1', student_id: 'student-1' })
    expect(result).toEqual(event)
  })

  it('uses only the server RPCs for lesson attempts and completion caps', async () => {
    const client = makeClient({}, {
      start_lesson_view: { data: 'attempt-1', error: null },
      complete_lesson_view: { data: true, error: null },
    })
    await expect(startLessonView(client, 'lesson-1')).resolves.toBe('attempt-1')
    await expect(completeLessonView(client, 'attempt-1')).resolves.toBe(true)
    expect(client.rpc).toHaveBeenNthCalledWith(1, 'start_lesson_view', { p_lesson_id: 'lesson-1' })
    expect(client.rpc).toHaveBeenNthCalledWith(2, 'complete_lesson_view', { p_attempt_id: 'attempt-1' })
  })

  it('resets only a requested student and lesson through the audited admin RPC', async () => {
    const client = makeClient({}, { admin_reset_lesson_views: { data: 2, error: null } })
    await expect(resetLessonViews(client, { studentId: 'student-1', lessonId: 'lesson-1', reason: 'Pedido de reposição' })).resolves.toBe(2)
    expect(client.rpc).toHaveBeenCalledWith('admin_reset_lesson_views', {
      p_student_id: 'student-1', p_lesson_id: 'lesson-1', p_reason: 'Pedido de reposição',
    })
    await expect(resetLessonViews(client, { studentId: 'student-1', lessonId: 'lesson-1', reason: 'no' })).rejects.toThrow(/motivo/)
    expect(client.rpc).toHaveBeenCalledOnce()
  })
})
