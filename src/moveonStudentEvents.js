function eventExpiry(event) {
  if (!event?.expiresAt) return Number.NaN
  const value = String(event.expiresAt)
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999Z` : value)
  return date.getTime()
}

function isAddressedTo(event, student) {
  const identifiers = [student?.id, student?.email, student?.name].filter(Boolean).map(String)
  const recipientIds = [event?.recipientId, event?.recipient, ...(event?.recipientIds || []), ...(event?.studentIds || [])]
    .filter(Boolean).map(String)
  const type = String(event?.recipientType || event?.targetType || '').toLowerCase()
  if (['all', 'todos', 'everyone'].includes(type)) return true
  if (['student', 'aluno'].includes(type)) return recipientIds.some(id => identifiers.includes(id))
  if (['class', 'turma', 'course', 'curso'].includes(type)) {
    if (recipientIds.some(id => identifiers.includes(id))) return true
    const classIds = [student?.classId, ...(student?.classIds || [])].filter(Boolean).map(String)
    if ([event?.classId, event?.className].filter(Boolean).some(id => classIds.includes(String(id)))) return true
    const courses = [student?.course, ...(student?.courses || [])].filter(Boolean).map(String)
    const targetCourses = [event?.course, event?.recipient].filter(Boolean).map(String)
    if (targetCourses.some(target => courses.includes(target))) return true
    return false
  }
  return false
}

function scheduledAt(event) {
  if (event?.date) {
    const date = new Date(event.date)
    if (Number.isFinite(date.getTime())) return date.getTime()
  }
  if (event?.year && event?.month && event?.day) {
    return new Date(Number(event.year), Number(event.month) - 1, Number(event.day)).getTime()
  }
  return Number.POSITIVE_INFINITY
}

export function getVisibleStudentEvents(events, student, now = new Date()) {
  if (!Array.isArray(events) || !student) return []
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime()
  return events
    .filter(event => {
      const expiry = eventExpiry(event)
      return Number.isFinite(expiry) && expiry >= nowMs && isAddressedTo(event, student)
    })
    .map(event => {
      if (Number.isInteger(event.day) && Number.isInteger(event.month) && Number.isInteger(event.year)) return event
      const match = String(event.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
      return match ? { ...event, year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) } : event
    })
    .sort((a, b) => scheduledAt(a) - scheduledAt(b) || String(a.title || '').localeCompare(String(b.title || '')))
}
