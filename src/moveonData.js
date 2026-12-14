function fail(message) {
  return new Error(message)
}

async function readRows(query) {
  let result
  try {
    result = await query
  } catch {
    throw fail('Não foi possível carregar os dados da plataforma.')
  }
  if (result?.error || !Array.isArray(result?.data)) {
    throw fail('Não foi possível carregar os dados da plataforma.')
  }
  return result.data
}

async function writeRow(query, message) {
  let result
  try {
    result = await query
  } catch {
    throw fail(message)
  }
  if (result?.error || !result?.data) throw fail(message)
  return result.data
}

export async function loadAdminWorkspaceData(client) {
  const [students, courses, lessons, enrollments, classes, classMembers, events, attempts] = await Promise.all([
    readRows(client.from('profiles').select('id,email,full_name,role,is_active,created_at').eq('role', 'student').order('full_name')),
    readRows(client.from('courses').select('id,slug,title,description,cover_path,status,created_at,updated_at').order('created_at', { ascending: false })),
    readRows(client.from('lessons').select('id,course_id,title,description,position,video_provider,video_asset_ref,materials,is_published,created_at,updated_at').order('course_id').order('position')),
    readRows(client.from('enrollments').select('student_id,course_id,status,enrolled_at,updated_at')),
    readRows(client.from('classes').select('id,course_id,name,status,created_at,updated_at').order('created_at', { ascending: false })),
    readRows(client.from('class_members').select('class_id,student_id,course_id')),
    readRows(client.from('calendar_events').select('id,title,description,event_type,starts_at,expires_at,created_by,created_at').order('starts_at')),
    readRows(client.from('lesson_view_attempts').select('id,student_id,lesson_id,course_id,status,started_at,completed_at').order('student_id').order('lesson_id')),
  ])
  return { students, courses, lessons, enrollments, classes, classMembers, events, attempts }
}

export async function loadStudentWorkspaceData(client, studentId) {
  const id = String(studentId || '').trim()
  if (!id) throw fail('A sessão do aluno não pôde ser validada.')

  const [enrollments, events, notes, attempts] = await Promise.all([
    readRows(client.from('enrollments').select('student_id,course_id,status,enrolled_at').eq('student_id', id).eq('status', 'active')),
    readRows(client.from('calendar_events').select('id,title,description,event_type,starts_at,expires_at,created_by').order('starts_at')),
    readRows(client.from('lesson_notes').select('student_id,lesson_id,course_id,content,updated_at').eq('student_id', id)),
    readRows(client.from('lesson_view_attempts').select('id,student_id,lesson_id,course_id,status,started_at,completed_at').eq('student_id', id)),
  ])

  const courseIds = [...new Set(enrollments.map(row => row.course_id).filter(Boolean))]
  if (!courseIds.length) return { enrollments, courses: [], events, notes, attempts }

  const [courses, lessons] = await Promise.all([
    readRows(client.from('courses').select('id,slug,title,description,cover_path,status').in('id', courseIds).eq('status', 'published')),
    readRows(client.from('lessons').select('id,course_id,title,description,position,video_provider,video_asset_ref,materials,is_published').in('course_id', courseIds).eq('is_published', true).order('position')),
  ])
  const lessonsByCourse = new Map()
  for (const lesson of lessons) {
    const bucket = lessonsByCourse.get(lesson.course_id) || []
    bucket.push(lesson)
    lessonsByCourse.set(lesson.course_id, bucket)
  }
  return {
    enrollments,
    courses: courses.map(course => ({ ...course, lessons: lessonsByCourse.get(course.id) || [] })),
    events,
    notes,
    attempts,
  }
}

export async function saveLessonNote(client, { studentId, courseId, lessonId, content }) {
  const body = String(content ?? '')
  if (!studentId || !courseId || !lessonId || body.length > 20000) {
    throw fail('A anotação é inválida ou excede o limite permitido.')
  }
  return writeRow(
    client.from('lesson_notes')
      .upsert({ student_id: studentId, course_id: courseId, lesson_id: lessonId, content: body }, { onConflict: 'student_id,lesson_id' })
      .select('student_id,course_id,lesson_id,content,updated_at')
      .single(),
    'Não foi possível salvar a anotação.',
  )
}

export async function startLessonView(client, lessonId) {
  if (!lessonId) throw fail('Selecione uma aula válida.')
  let result
  try {
    result = await client.rpc('start_lesson_view', { p_lesson_id: lessonId })
  } catch {
    throw fail('Não foi possível iniciar esta visualização.')
  }
  if (result?.error) {
    if (result.error.code === 'P0001') throw fail('O limite de duas visualizações completas desta aula foi atingido.')
    throw fail('Não foi possível iniciar esta visualização.')
  }
  if (typeof result?.data !== 'string' || !result.data) throw fail('Não foi possível iniciar esta visualização.')
  return result.data
}

export async function completeLessonView(client, attemptId) {
  if (!attemptId) throw fail('A visualização ativa não foi encontrada.')
  let result
  try {
    result = await client.rpc('complete_lesson_view', { p_attempt_id: attemptId })
  } catch {
    throw fail('Não foi possível registrar a conclusão da aula.')
  }
  if (result?.error) throw fail('Não foi possível registrar a conclusão da aula.')
  return result.data === true
}

export async function resetLessonViews(client, { studentId, lessonId, reason }) {
  const auditReason = String(reason || '').trim()
  if (!studentId || !lessonId || auditReason.length < 5 || auditReason.length > 2000) {
    throw fail('Informe aluno, aula e um motivo válido (mínimo de cinco caracteres).')
  }
  let result
  try {
    result = await client.rpc('admin_reset_lesson_views', {
      p_student_id: studentId,
      p_lesson_id: lessonId,
      p_reason: auditReason,
    })
  } catch {
    throw fail('Não foi possível zerar as visualizações desta aula.')
  }
  if (result?.error || !Number.isInteger(result?.data) || result.data < 0) {
    throw fail('Não foi possível zerar as visualizações desta aula.')
  }
  return result.data
}

function slugFor(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

export async function saveCourse(client, input) {
  const title = String(input?.title || '').trim()
  const slug = slugFor(input?.slug || title)
  const status = input?.status || 'draft'
  if (!title || !slug || !['draft', 'published', 'archived'].includes(status)) {
    throw fail('Preencha um título, um identificador válido e um status permitido para o curso.')
  }
  const values = {
    slug,
    title: title.slice(0, 160),
    description: String(input?.description || '').slice(0, 10000),
    cover_path: input?.cover_path ? String(input.cover_path).slice(0, 500) : null,
    status,
  }
  const query = input?.id
    ? client.from('courses').update(values).eq('id', input.id).select('id,slug,title,description,cover_path,status,created_at,updated_at').single()
    : client.from('courses').insert(values).select('id,slug,title,description,cover_path,status,created_at,updated_at').single()
  return writeRow(query, 'Não foi possível salvar o curso.')
}

export async function saveLesson(client, input) {
  const title = String(input?.title || '').trim()
  const position = Number(input?.position)
  const provider = input?.video_provider || 'none'
  const materials = Array.isArray(input?.materials) ? input.materials : []
  if (!input?.course_id || !title || !Number.isInteger(position) || position < 1 || !['none', 'youtube', 'vimeo', 'hosted'].includes(provider)) {
    throw fail('Preencha os campos obrigatórios da aula.')
  }
  const values = {
    course_id: input.course_id,
    title: title.slice(0, 160),
    description: String(input.description || '').slice(0, 10000),
    position,
    video_provider: provider,
    video_asset_ref: provider === 'none' ? null : (String(input.video_asset_ref || '').trim() || null),
    materials,
    is_published: input.is_published === true,
  }
  const query = input.id
    ? client.from('lessons').update(values).eq('id', input.id).select('id,course_id,title,description,position,video_provider,video_asset_ref,materials,is_published,created_at,updated_at').single()
    : client.from('lessons').insert(values).select('id,course_id,title,description,position,video_provider,video_asset_ref,materials,is_published,created_at,updated_at').single()
  return writeRow(query, 'Não foi possível salvar a aula.')
}

export async function setEnrollment(client, { studentId, courseId, status = 'active' }) {
  if (!studentId || !courseId || !['active', 'paused', 'completed', 'revoked'].includes(status)) {
    throw fail('Selecione um aluno, curso e status válidos.')
  }
  return writeRow(
    client.from('enrollments').upsert(
      { student_id: studentId, course_id: courseId, status },
      { onConflict: 'student_id,course_id' },
    ).select('student_id,course_id,status,enrolled_at,updated_at').single(),
    'Não foi possível atualizar a matrícula.',
  )
}

export async function saveClass(client, input) {
  const name = String(input?.name || '').trim()
  if (!input?.course_id || !name || !['active', 'archived'].includes(input.status || 'active')) {
    throw fail('Informe um nome, um curso e um status válido para a turma.')
  }
  const values = { course_id: input.course_id, name: name.slice(0, 80), status: input.status || 'active' }
  const query = input.id
    ? client.from('classes').update(values).eq('id', input.id).select('id,course_id,name,status,created_at,updated_at').single()
    : client.from('classes').insert(values).select('id,course_id,name,status,created_at,updated_at').single()
  return writeRow(query, 'Não foi possível salvar a turma.')
}

export async function setClassStudent(client, { classId, studentId, courseId, enrolled = true }) {
  if (!classId || !studentId || !courseId) throw fail('Selecione a turma e o aluno.')
  if (!enrolled) {
    let result
    try {
      result = await client.from('class_members').delete().eq('class_id', classId).eq('student_id', studentId)
    } catch {
      throw fail('Não foi possível remover o aluno da turma.')
    }
    if (result?.error) throw fail('Não foi possível remover o aluno da turma.')
    return true
  }
  await setEnrollment(client, { studentId, courseId, status: 'active' })
  return writeRow(
    client.from('class_members').upsert(
      { class_id: classId, student_id: studentId, course_id: courseId },
      { onConflict: 'class_id,student_id' },
    ).select('class_id,student_id,course_id').single(),
    'Não foi possível adicionar o aluno à turma.',
  )
}

export async function createCalendarEvent(client, input) {
  const title = String(input?.title || '').trim()
  const startsAt = new Date(input?.starts_at)
  const expiresAt = input?.expires_at ? new Date(input.expires_at) : null
  const hasStudent = Boolean(input?.student_id)
  const hasClass = Boolean(input?.class_id)
  if (!input?.created_by || !title || hasStudent === hasClass || !Number.isFinite(startsAt.getTime()) || (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt < startsAt))) {
    throw fail('Revise o evento: título, data, autor e um único destinatário são obrigatórios.')
  }
  const event = await writeRow(
    client.from('calendar_events').insert({
      title: title.slice(0, 160),
      description: String(input.description || '').slice(0, 10000),
      event_type: ['announcement', 'class', 'deadline', 'reminder'].includes(input.event_type) ? input.event_type : 'announcement',
      starts_at: startsAt.toISOString(),
      expires_at: expiresAt?.toISOString() || null,
      created_by: input.created_by,
    }).select('id,title,description,event_type,starts_at,expires_at,created_by').single(),
    'Não foi possível criar o evento.',
  )
  const table = hasStudent ? 'calendar_event_students' : 'calendar_event_classes'
  const association = hasStudent
    ? { event_id: event.id, student_id: input.student_id }
    : { event_id: event.id, class_id: input.class_id }
  try {
    await writeRow(client.from(table).insert(association).select('*').single(), 'Não foi possível direcionar o evento.')
  } catch {
    try { await client.from('calendar_events').delete().eq('id', event.id) } catch { /* keep fail-closed */ }
    throw fail('Não foi possível direcionar o evento; a criação foi cancelada.')
  }
  return event
}
