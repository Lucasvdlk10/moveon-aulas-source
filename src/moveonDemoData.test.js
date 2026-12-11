import { describe, expect, it } from 'vitest';
import { DEMO_STUDENTS, getDemoCounts } from './moveonDemoData.js';

describe('synthetic MoveOn demo data', () => {
  it('provides exactly 20 clearly fictitious students with the supported fields and courses', () => {
    expect(DEMO_STUDENTS).toHaveLength(20);
    expect(DEMO_STUDENTS.every(({ name, email, course, courses, progress, status, lastAccessAt, attendanceRate }) =>
      typeof name === 'string' && name.length > 0 &&
      /^[a-z0-9._-]+@example\.test$/.test(email) &&
      ['Fotografia', 'Auxiliar Veterinário'].includes(course) &&
      Array.isArray(courses) && courses.length >= 1 && courses.length <= 2 &&
      typeof progress === 'number' && progress >= 0 && progress <= 100 &&
      ['Ativo', 'Desativado'].includes(status) &&
      Number.isFinite(Date.parse(lastAccessAt)) &&
      Number.isFinite(attendanceRate) && attendanceRate >= 0 && attendanceRate <= 100
    )).toBe(true);
    expect(new Set(DEMO_STUDENTS.map(student => student.email)).size).toBe(20);
    expect(DEMO_STUDENTS.every(student => student.synthetic === true)).toBe(true);
  });

  it('derives active student count and exactly two published courses from data', () => {
    expect(getDemoCounts()).toEqual({
      activeStudents: DEMO_STUDENTS.filter(student => student.status === 'Ativo').length,
      publishedCourses: 2,
    });
  });
});
