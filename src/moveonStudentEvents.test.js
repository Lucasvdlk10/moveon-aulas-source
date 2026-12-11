import { describe, expect, it } from 'vitest'
import { getVisibleStudentEvents } from './moveonStudentEvents.js'

describe('student-visible admin events', () => {
  const student = { id: 's1', email: 's1@example.test', course: 'Fotografia', courses: ['Fotografia'], classIds: ['class-a'] }

  it('includes addressed student and assigned class events, excluding unrelated recipients', () => {
    const events = [
      { id: 'student', recipientType: 'student', recipient: student.email, expiresAt: '2026-12-01' },
      { id: 'class', recipientType: 'class', classId: 'class-a', expiresAt: '2026-12-01' },
      { id: 'other-class', recipientType: 'class', classId: 'class-b', expiresAt: '2026-12-01' },
      { id: 'other-student', recipientType: 'student', recipient: 'other@example.test', expiresAt: '2026-12-01' },
    ]
    expect(getVisibleStudentEvents(events, student, new Date('2026-11-04T12:00:00Z')).map(event => event.id)).toEqual(['student', 'class'])
  })

  it('matches course-targeted calendar events and excludes expired or unscoped items', () => {
    const events = [
      { id: 'course', recipientType: 'class', recipient: 'Fotografia', expiresAt: '2026-12-01' },
      { id: 'expired', recipientType: 'student', recipient: student.email, expiresAt: '2026-11-03' },
      { id: 'missing-expiry', recipientType: 'student', recipient: student.email },
    ]
    expect(getVisibleStudentEvents(events, student, new Date('2026-11-04T12:00:00Z')).map(event => event.id)).toEqual(['course'])
  })

  it('sorts visible events by their scheduled date, then title', () => {
    const events = [
      { id: 'later', recipientType: 'all', date: '2026-11-20', expiresAt: '2026-12-01', title: 'Z' },
      { id: 'sooner', recipientType: 'all', date: '2026-11-10', expiresAt: '2026-12-01', title: 'A' },
    ]
    const visible = getVisibleStudentEvents(events, student, new Date('2026-11-04T12:00:00Z'))
    expect(visible.map(event => event.id)).toEqual(['sooner', 'later'])
    expect(visible[0]).toMatchObject({ day: 10, month: 10, year: 2026 })
  })
})
