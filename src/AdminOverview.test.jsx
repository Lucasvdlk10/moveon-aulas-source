import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AdminOverview, { createAnalyticsSnapshot, createCoursePerformance, createProgressDistribution, exportAnalyticsCsv } from './AdminOverview.jsx';
const ANALYTICS_NOW = new Date('2026-11-04T12:00:00Z')

describe('AdminOverview analytics', () => {
  it('derives metrics only from filtered supplied records and represents absent data as null', () => {
    const rows = [
      { name: 'A', course: 'Photo', status: 'active', progress: 80, lastAccessAt: '2026-11-03', attendanceRate: 90 },
      { name: 'B', course: 'Other', status: 'active', progress: null, lastAccessAt: null, attendanceRate: null },
    ];
    const snapshot = createAnalyticsSnapshot(rows, { course: 'Photo', now: new Date('2026-11-04T12:00:00') });
    expect(snapshot.studentCount).toBe(1);
    expect(snapshot.progressAverage).toBe(80);
    expect(snapshot.accessRate).toBe(100);
    expect(snapshot.attendanceAverage).toBe(90);
    expect(createAnalyticsSnapshot([], {}).progressAverage).toBeNull();
  });
  it('supports each preset period and filters custom ranges inclusively', () => {
    const students = [
      { name: 'A', course: 'Photo', status: 'Ativo', progress: 10, lastAccessAt: '2026-11-04T10:00:00Z' },
      { name: 'B', course: 'Photo', status: 'Ativo', progress: 20, lastAccessAt: '2026-10-20T10:00:00Z' },
      { name: 'C', course: 'Photo', status: 'Ativo', progress: 30, lastAccessAt: '2026-01-01T10:00:00Z' },
    ]
    for (const period of ['Última semana', 'Últimos 15 dias', 'Últimos 30 dias', 'Último semestre', 'Este ano']) {
      expect(createAnalyticsSnapshot(students, { period, now: ANALYTICS_NOW }).accessRate).not.toBeNull()
    }
    expect(createAnalyticsSnapshot(students, { period: 'custom', startDate: '2026-10-20', endDate: '2026-10-20', now: ANALYTICS_NOW }).accessRate).toBeCloseTo(100 / 3)
  })

  it('keeps the full course population in the selected-period access denominator', () => {
    const snapshot = createAnalyticsSnapshot([
      { name: 'Current', course: 'Photo', status: 'Ativo', progress: 50, lastAccessAt: '2026-11-05T11:00:00Z', attendanceRate: 80 },
      { name: 'Old', course: 'Photo', status: 'Ativo', progress: 80, lastAccessAt: '2026-10-01T11:00:00Z', attendanceRate: 90 },
      { name: 'Missing', course: 'Photo', status: 'Ativo', progress: 60, lastAccessAt: null, attendanceRate: 70 },
      { name: 'Invalid date', course: 'Photo', status: 'Ativo', progress: 70, lastAccessAt: 'not-a-date', attendanceRate: 70 },
      { name: 'Future date', course: 'Photo', status: 'Ativo', progress: 70, lastAccessAt: '2026-11-07T12:00:00Z', attendanceRate: 70 },
    ], { period: 'Última semana', now: new Date('2026-11-06T12:00:00Z') });
    expect(snapshot.rows).toHaveLength(5);
    expect(snapshot.activeCount).toBe(5);
    expect(snapshot.accessedCount).toBe(1);
    expect(snapshot.noAccessCount).toBe(4);
    expect(snapshot.accessRate).toBeCloseTo(20);
    expect(snapshot.progressAverage).toBe(66);
    expect(snapshot.riskRows.map(student => student.name)).toEqual(['Old', 'Missing', 'Invalid date', 'Future date']);
  });

  it('rejects reversed custom date ranges without hiding the selected student population', () => {
    const snapshot = createAnalyticsSnapshot([{ course: 'Photo', status: 'Ativo', progress: 50, lastAccessAt: '2026-11-05T11:00:00Z' }], {
      period: 'custom', startDate: '2026-11-10', endDate: '2026-11-01', now: ANALYTICS_NOW,
    });
    expect(snapshot.rangeValid).toBe(false);
    expect(snapshot.rows).toHaveLength(1);
    expect(snapshot.accessRate).toBeNull();
    expect(snapshot.accessedCount).toBeNull();
  });

  it('excludes invalid percentages from averages and distinguishes them from missing progress', () => {
    const snapshot = createAnalyticsSnapshot([
      { course: 'Photo', status: 'Ativo', progress: 55, attendanceRate: 70, lastAccessAt: '2026-11-04T10:00:00Z' },
      { course: 'Photo', status: 'Ativo', progress: 130, attendanceRate: 120, lastAccessAt: '2026-11-04T10:00:00Z' },
      { course: 'Photo', status: 'Ativo', progress: -5, attendanceRate: -1, lastAccessAt: '2026-11-04T10:00:00Z' },
      { course: 'Photo', status: 'Ativo', progress: null, attendanceRate: null, lastAccessAt: '2026-11-04T10:00:00Z' },
    ], { now: ANALYTICS_NOW });
    expect(snapshot.progressAverage).toBe(55);
    expect(snapshot.attendanceAverage).toBe(70);
    expect(snapshot.riskCount).toBe(0);
    expect(createProgressDistribution(snapshot.rows).slice(4).map(({ label, count }) => [label, count])).toEqual([
      ['Sem progresso', 1], ['Dado inválido', 2],
    ]);
  });

  it('exports BOM-prefixed CSV with safe cell escaping', () => {
    const csv = exportAnalyticsCsv([{ name: '=2+2,\"x\"', course: 'A', progress: 42 }]);
    expect(csv.charCodeAt(0)).toBe(0xFEFF);
    expect(csv).toContain(`\"'=2+2,\"\"x\"\"\"`);
  });

  it('groups current student progress into honest ranges and keeps missing values separate', () => {
    const distribution = createProgressDistribution([
      { progress: 0 }, { progress: 29 }, { progress: 30 }, { progress: 59 },
      { progress: 60 }, { progress: 79 }, { progress: 80 }, { progress: 100 },
      { progress: '' }, { progress: undefined }, { progress: 130 }, { progress: -5 },
    ]);
    expect(distribution.map(({ label, count }) => [label, count])).toEqual([
      ['0–29%', 2], ['30–59%', 2], ['60–79%', 2], ['80–100%', 2], ['Sem progresso', 2], ['Dado inválido', 2],
    ]);
  });

  it('compares only courses with supplied enrollments and respects the course filter', () => {
    const students = [
      { name: 'A', courses: ['Fotografia', 'Veterinário'], status: 'Ativo', progress: 80, lastAccessAt: '2026-11-03' },
      { name: 'B', courses: ['Fotografia'], status: 'Ativo', progress: 40, lastAccessAt: '2026-11-02' },
      { name: 'C', courses: ['Veterinário'], status: 'Ativo', progress: null, lastAccessAt: null },
    ];
    const filters = { period: 'Este ano', now: ANALYTICS_NOW };
    expect(createCoursePerformance(students, ['Fotografia', 'Veterinário', 'Sem matrículas'], filters)).toEqual([
      { name: 'Fotografia', studentCount: 2, progressAverage: 60 },
      { name: 'Veterinário', studentCount: 2, progressAverage: 80 },
    ]);
    expect(createCoursePerformance(students, ['Fotografia', 'Veterinário'], { ...filters, course: 'Veterinário' })).toEqual([
      { name: 'Veterinário', studentCount: 2, progressAverage: 80 },
    ]);
  });

  it('renders accessible infographic summaries from the filtered local records', () => {
    render(React.createElement(AdminOverview, {
      students: [
        { name: 'Ana Demo', courses: ['Fotografia'], status: 'Ativo', progress: 25, lastAccessAt: new Date(Date.now() - 40 * 86400000).toISOString(), attendanceRate: 80 },
        { name: 'Bia Demo', courses: ['Fotografia'], status: 'Desativado', progress: 15, lastAccessAt: null, attendanceRate: 60 },
        { name: 'Caio Demo', courses: ['Fotografia'], status: 'Ativo', progress: 70, lastAccessAt: new Date().toISOString(), attendanceRate: 80 },
      ],
      courses: ['Fotografia'],
    }));
    expect(screen.getByRole('heading', { name: 'Distribuição do progresso' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Acesso no período' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Desempenho por curso' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Taxa de acesso: 33.3%' })).toBeInTheDocument();
    expect(screen.getByText('Ana Demo')).toBeInTheDocument();
    expect(screen.getByText('Progresso abaixo de 30% · Sem acesso nos últimos 30 dias')).toBeInTheDocument();
    expect(screen.getByText('Frequência média')).toBeInTheDocument();
  });

  it('uses the shared outline icon set in empty and informational dashboard states', () => {
    render(React.createElement(AdminOverview, { students: [], courses: [] }))
    expect(document.querySelector('.ao-empty-clear svg[data-icon="check"]')).toBeInTheDocument()
    expect(document.querySelector('.ao-data-note svg[data-icon="info"]')).toBeInTheDocument()
  })

  it('shows a clear alert when the custom range is reversed', () => {
    render(React.createElement(AdminOverview, { students: [], courses: [] }));
    fireEvent.change(screen.getByLabelText('Período do dashboard'), { target: { value: 'custom' } });
    fireEvent.change(screen.getByLabelText('Data inicial'), { target: { value: '2026-11-10' } });
    fireEvent.change(screen.getByLabelText('Data final'), { target: { value: '2026-11-01' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/A data inicial precisa ser anterior ou igual à data final/);
  });
});
