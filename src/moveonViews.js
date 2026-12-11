const STORAGE_KEY = 'moveonLessonViews'
export const MAX_LESSON_VIEWS = 2

function readStore() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

function storageKey({ studentId, courseId, lessonId }) {
  if (![studentId, courseId, lessonId].every(value => typeof value === 'string' && value.trim())) {
    throw new TypeError('studentId, courseId and lessonId are required')
  }
  return [studentId, courseId, lessonId].map(value => encodeURIComponent(value.trim())).join('::')
}

export function getLessonViews(identity) {
  const value = Number(readStore()[storageKey(identity)])
  return Number.isInteger(value) && value > 0 ? Math.min(value, MAX_LESSON_VIEWS) : 0
}

export function canStartLesson(identity) {
  return getLessonViews(identity) < MAX_LESSON_VIEWS
}

export function completeLessonView(identity) {
  const store = readStore()
  const key = storageKey(identity)
  const current = Number(store[key])
  const completed = Number.isInteger(current) && current > 0 ? Math.min(current, MAX_LESSON_VIEWS) : 0
  if (completed < MAX_LESSON_VIEWS) store[key] = completed + 1
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  return Number(store[key] || 0)
}

export function resetLessonViews(identity) {
  const store = readStore()
  delete store[storageKey(identity)]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  return 0
}
