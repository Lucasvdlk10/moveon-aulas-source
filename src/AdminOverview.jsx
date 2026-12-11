import React, { useMemo, useState } from 'react';
import './AdminOverview.css';
import MoveOnIcon from './MoveOnIcon.jsx';

const PERIODS = ['Última semana', 'Últimos 15 dias', 'Últimos 30 dias', 'Último semestre', 'Este ano', 'Personalizado'];
const ALL_COURSES = 'Todos os cursos';
const parseDate = value => {
  if (!value) return null;
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};
const validPercent = value => {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 100 ? number : null;
};
const validAccessDate = (value, now = new Date()) => {
  const date = parseDate(value);
  return date && date <= now ? date : null;
};
const avg = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
const coursesOf = s => Array.isArray(s.courses) ? s.courses : s.course ? [s.course] : [];
const courseName = course => typeof course === 'string' ? course : course?.name || course?.title || '';
const isActive = student => !['inactive', 'disabled', 'desativado', 'inativo'].includes(String(student.status ?? '').toLowerCase());
function riskReasons(student, now = new Date()) {
  const reasons = [];
  const progress = validPercent(student.progress);
  const lastAccess = validAccessDate(student.lastAccessAt, now);
  if (progress != null && progress < 30) reasons.push('Progresso abaixo de 30%');
  if (!lastAccess) reasons.push('Sem acesso registrado');
  else if (lastAccess < new Date(now.getTime() - 30 * 86400000)) reasons.push('Sem acesso nos últimos 30 dias');
  return reasons;
}
const recentDays = (period, start, end, now) => {
  if (period === 'Personalizado') return { start: start ? new Date(`${start}T00:00:00`) : null, end: end ? new Date(`${end}T23:59:59`) : null };
  if (period === 'Este ano') return { start: new Date(now.getFullYear(), 0, 1), end: now };
  const days = period === 'Última semana' ? 7 : period === 'Últimos 15 dias' ? 15 : period === 'Últimos 30 dias' ? 30 : 183;
  return { start: new Date(now.getTime() - days * 86400000), end: now };
};
function inRange(date, range) { return !!date && (!range.start || date >= range.start) && (!range.end || date <= range.end); }
function isValidCustomRange(period, startDate, endDate) {
  if (period !== 'Personalizado' || !startDate || !endDate) return true;
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T23:59:59`);
  return Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) && start <= end;
}
export function createAnalyticsSnapshot(students = [], { course = ALL_COURSES, period = 'Últimos 30 dias', startDate = '', endDate = '', now = new Date() } = {}) {
  const selectedPeriod = period === 'custom' ? 'Personalizado' : period;
  const range = recentDays(selectedPeriod, startDate, endDate, now);
  const rangeValid = isValidCustomRange(selectedPeriod, startDate, endDate);
  const enrolledRows = students.filter(student => course === ALL_COURSES || coursesOf(student).includes(course));
  const rows = enrolledRows;
  const active = rows.filter(isActive);
  const progress = rows.map(student => validPercent(student.progress)).filter(value => value != null);
  const attendance = rows.map(student => validPercent(student.attendanceRate)).filter(value => value != null);
  const accessed = rangeValid ? rows.filter(student => inRange(validAccessDate(student.lastAccessAt, now), range)) : [];
  const riskRows = active.filter(student => riskReasons(student, now).length > 0);
  return {
    studentCount: enrolledRows.length,
    activeCount: active.length,
    riskCount: riskRows.length,
    riskRows,
    rangeValid,
    accessRate: rangeValid && rows.length ? accessed.length / rows.length * 100 : null,
    accessedCount: rangeValid ? accessed.length : null,
    noAccessCount: rangeValid ? rows.length - accessed.length : null,
    completionRate: avg(progress),
    progressAverage: avg(progress),
    attendanceAverage: avg(attendance),
    rows,
  };
}
const cell = value => { let text = value == null || value === '' ? '' : String(value); if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`; return `"${text.replace(/"/g, '""')}"`; };
export function exportAnalyticsCsv(rows = []) {
  const headers = ['Nome', 'Email', 'Curso(s)', 'Status', 'Progresso (%)', 'Último acesso', 'Frequência (%)'];
  const body = rows.map(s => [s.name, s.email, coursesOf(s).join('; '), s.status, s.progress, s.lastAccessAt, s.attendanceRate].map(cell).join(';'));
  return '\uFEFF' + [headers.map(cell).join(';'), ...body].join('\r\n');
}

export function createProgressDistribution(rows = []) {
  const bands = [
    { label: '0–29%', count: 0 },
    { label: '30–59%', count: 0 },
    { label: '60–79%', count: 0 },
    { label: '80–100%', count: 0 },
  ];
  let withoutProgress = 0;
  let invalidProgress = 0;
  for (const student of rows) {
    if (student.progress == null || student.progress === '') {
      withoutProgress += 1;
      continue;
    }
    const value = validPercent(student.progress);
    if (value == null) {
      invalidProgress += 1;
      continue;
    }
    const percent = Math.floor(value);
    const index = percent < 30 ? 0 : percent < 60 ? 1 : percent < 80 ? 2 : 3;
    bands[index].count += 1;
  }
  return [...bands, { label: 'Sem progresso', count: withoutProgress }, { label: 'Dado inválido', count: invalidProgress }];
}

export function createCoursePerformance(students = [], courses = [], filters = {}) {
  const selectedCourse = filters.course || ALL_COURSES;
  const names = [...new Set(courses.map(courseName).filter(Boolean))];
  return names
    .filter(name => selectedCourse === ALL_COURSES || name === selectedCourse)
    .map(name => {
      const snapshot = createAnalyticsSnapshot(students, { ...filters, course: name });
      return { name, studentCount: snapshot.studentCount, progressAverage: snapshot.progressAverage };
    })
    .filter(course => course.studentCount > 0);
}

function OverviewIcon({ name }) {
  const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  if (name === 'students') return <svg {...common}><circle cx="9" cy="8" r="3.3" /><path d="M3.5 19v-1.4a5.5 5.5 0 0 1 11 0V19" /><path d="M16 5.2a3.3 3.3 0 0 1 0 6.4M17.5 13.2a5.3 5.3 0 0 1 3 4.8v1" /></svg>;
  if (name === 'active') return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="m8 12.2 2.5 2.5L16.5 9" /></svg>;
  if (name === 'risk') return <svg {...common}><path d="M12 3.5 21 19H3z" /><path d="M12 9v4.5M12 16.5h.01" /></svg>;
  return <svg {...common}><path d="M5 4.5h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z" /><path d="M8 4.5v15M10.5 8h5M10.5 11h5" /></svg>;
}

function riskReason(student) {
  return riskReasons(student).join(' · ') || 'Atenção necessária';
}

export default function AdminOverview({ students = [], courses = [], notify = () => {} }) {
  const [period, setPeriod] = useState(PERIODS[2]);
  const [course, setCourse] = useState(ALL_COURSES);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const custom = period === 'custom' || period === 'Personalizado';
  const snapshot = useMemo(() => createAnalyticsSnapshot(students, { course, period, startDate, endDate }), [students, course, period, startDate, endDate]);
  const progressDistribution = useMemo(() => createProgressDistribution(snapshot.rows), [snapshot.rows]);
  const coursePerformance = useMemo(() => createCoursePerformance(students, courses, { course, period, startDate, endDate }), [students, courses, course, period, startDate, endDate]);
  const fmt = value => value == null ? 'Sem dados' : `${value.toFixed(1)}%`;
  const courseCount = courses.length;
  const activeShare = snapshot.rows.length ? snapshot.activeCount / snapshot.rows.length * 100 : null;
  const trackedProgress = progressDistribution.slice(0, 4).reduce((total, band) => total + band.count, 0);
  const ringRadius = 37;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const completionValue = snapshot.completionRate == null ? 0 : Math.max(0, Math.min(100, snapshot.completionRate));
  const accessValue = snapshot.accessRate == null ? 0 : Math.max(0, Math.min(100, snapshot.accessRate));
  const attendanceValue = snapshot.attendanceAverage == null ? 0 : Math.max(0, Math.min(100, snapshot.attendanceAverage));
  const demoData = students.some(student => student.synthetic);

  const download = () => {
    const blob = new Blob([exportAnalyticsCsv(snapshot.rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'relatorio-dashboard.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Relatório CSV preparado para download.');
  };

  const metrics = [
    { label: 'Alunos cadastrados', value: snapshot.studentCount, detail: course === ALL_COURSES ? 'na base da plataforma' : `em ${course}`, icon: 'students', tone: 'blue' },
    { label: 'Alunos ativos', value: snapshot.activeCount, detail: activeShare == null ? 'sem registros na seleção' : `${fmt(activeShare)} da base selecionada`, icon: 'active', tone: 'green' },
    { label: 'Em atenção', value: snapshot.riskCount, detail: 'baixo progresso ou sem acesso recente', icon: 'risk', tone: 'amber' },
    { label: 'Cursos publicados', value: courseCount, detail: 'cursos na base demonstrativa', icon: 'courses', tone: 'navy' },
  ];

  return <section className="admin-overview" aria-labelledby="ao-title">
    <header className="ao-hero">
      <div className="ao-hero-copy">
        <p className="ao-kicker"><span /> Painel de desempenho</p>
        <h2 id="ao-title">Visão geral</h2>
        <p className="ao-hero-description">Acompanhe o engajamento, o avanço das turmas e os pontos que pedem atenção.</p>
        {demoData && <span className="ao-demo-tag"><i aria-hidden="true" /> Dados fictícios de teste</span>}
      </div>
      <div className="ao-hero-side">
        <div className="ao-completion">
          <svg viewBox="0 0 100 100" role="img" aria-label={`Conclusão média: ${fmt(snapshot.completionRate)}`}>
            <circle className="ao-ring-track" cx="50" cy="50" r={ringRadius} />
            <circle className="ao-ring-value" cx="50" cy="50" r={ringRadius} strokeDasharray={`${ringCircumference * completionValue / 100} ${ringCircumference}`} />
          </svg>
          <div className="ao-completion-label"><strong>{fmt(snapshot.completionRate)}</strong><span>Progresso médio</span></div>
        </div>
        <button className="ao-export" type="button" aria-label="Exportar relatório" onClick={download}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 17v3h14v-3" /></svg>
          Exportar CSV
        </button>
      </div>
      <span className="ao-hero-orbit ao-orbit-one" aria-hidden="true" />
      <span className="ao-hero-orbit ao-orbit-two" aria-hidden="true" />
    </header>

    <div className="ao-toolbar">
      <div className="ao-toolbar-heading"><span className="ao-filter-mark" aria-hidden="true">⌕</span><div><strong>Refinar visão</strong><small>Curso define a base; período filtra os últimos acessos.</small></div></div>
      <div className="ao-filters">
        <label>Período<select aria-label="Período do dashboard" value={period} onChange={event => setPeriod(event.target.value)}>{PERIODS.map(value => <option key={value} value={value === 'Personalizado' ? 'custom' : value}>{value}</option>)}</select></label>
        <label>Curso<select aria-label="Curso do dashboard" value={course} onChange={event => setCourse(event.target.value)}><option>{ALL_COURSES}</option>{courses.map(item => <option key={courseName(item)} value={courseName(item)}>{courseName(item)}</option>)}</select></label>
        {custom && <><label>Data inicial<input aria-label="Data inicial" type="date" value={startDate} onChange={event => setStartDate(event.target.value)} /></label><label>Data final<input aria-label="Data final" type="date" value={endDate} onChange={event => setEndDate(event.target.value)} /></label></>}
      </div>
    </div>
    {!snapshot.rangeValid && <p className="ao-range-alert" role="alert">A data inicial precisa ser anterior ou igual à data final. Ajuste o intervalo para calcular o acesso no período.</p>}

    <div className="ao-kpis" aria-label="Indicadores principais">
      {metrics.map(metric => <article className={`ao-kpi ao-tone-${metric.tone}`} key={metric.label}>
        <span className="ao-kpi-label">{metric.label}</span>
        <strong>{metric.value}</strong>
        <i className="ao-kpi-icon"><OverviewIcon name={metric.icon} /></i>
        <small>{metric.detail}</small>
      </article>)}
    </div>

    <div className="ao-insights-grid">
      <section className="ao-panel ao-progress-panel" aria-labelledby="ao-progress-title">
        <header className="ao-panel-header"><div><p className="ao-section-kicker">APRENDIZAGEM</p><h3 id="ao-progress-title">Distribuição do progresso</h3></div><span className="ao-panel-count">{snapshot.rows.length} alunos</span></header>
        <p className="ao-panel-description">Faixas sobre o progresso atual dos alunos na base selecionada.</p>
        <div className="ao-distribution" role="list" aria-label="Alunos por faixa de progresso">
          {progressDistribution.slice(0, 4).map((band, index) => {
            const width = trackedProgress ? band.count / trackedProgress * 100 : 0;
            return <div className="ao-distribution-row" role="listitem" key={band.label}>
              <div className="ao-distribution-label"><span>{band.label}</span><strong>{band.count}</strong></div>
              <div className="ao-bar-track" role="progressbar" aria-label={`Alunos na faixa ${band.label}`} aria-valuenow={band.count} aria-valuemin={0} aria-valuemax={trackedProgress || 1}><span className={`ao-bar-fill ao-band-${index}`} style={{ width: `${width}%` }} /></div>
            </div>;
          })}
        </div>
        <footer className="ao-panel-foot"><span><i className="ao-dot ao-dot-navy" />Progresso registrado</span><span>{trackedProgress} de {snapshot.rows.length}</span><span className="ao-no-progress">Sem progresso: {progressDistribution[4].count}</span>{progressDistribution[5].count > 0 && <span className="ao-invalid-progress">Dados inválidos: {progressDistribution[5].count}</span>}</footer>
      </section>

      <section className="ao-panel ao-access-panel" aria-labelledby="ao-access-title">
        <header className="ao-panel-header"><div><p className="ao-section-kicker">ENGAJAMENTO</p><h3 id="ao-access-title">Acesso no período</h3></div><span className="ao-panel-icon" aria-hidden="true">↗</span></header>
        <p className="ao-panel-description">Alunos cujo último acesso registrado está dentro do período selecionado.</p>
        <div className="ao-access-content">
          <div className="ao-access-ring">
            <svg viewBox="0 0 100 100" role="img" aria-label={`Taxa de acesso: ${fmt(snapshot.accessRate)}`}>
              <circle className="ao-ring-track" cx="50" cy="50" r={ringRadius} />
              <circle className="ao-ring-access" cx="50" cy="50" r={ringRadius} strokeDasharray={`${ringCircumference * accessValue / 100} ${ringCircumference}`} />
            </svg>
            <div className="ao-access-ring-label" aria-hidden="true"><strong>{fmt(snapshot.accessRate)}</strong><span>taxa de acesso</span></div>
          </div>
          <div className="ao-access-legend">
            <div><i className="ao-dot ao-dot-yellow" /><span>Acessaram</span><strong>{snapshot.accessedCount ?? '—'}</strong></div>
            <div><i className="ao-dot ao-dot-muted" /><span>Sem acesso no período</span><strong>{snapshot.noAccessCount ?? '—'}</strong></div>
            <div className="ao-attendance"><div><span>Frequência média</span><strong>{fmt(snapshot.attendanceAverage)}</strong></div><div className="ao-attendance-track" role="progressbar" aria-label={`Frequência média: ${fmt(snapshot.attendanceAverage)}`} aria-valuenow={attendanceValue} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${attendanceValue}%` }} /></div></div>
            <p>Base: {snapshot.rows.length} alunos do curso selecionado.</p>
          </div>
        </div>
      </section>

      <section className="ao-panel ao-courses-panel" aria-labelledby="ao-courses-title">
        <header className="ao-panel-header"><div><p className="ao-section-kicker">CURSOS</p><h3 id="ao-courses-title">Desempenho por curso</h3></div><span className="ao-panel-count">{coursePerformance.length} cursos</span></header>
        <p className="ao-panel-description">Média de progresso e matrículas encontradas nos registros.</p>
        {coursePerformance.length ? <div className="ao-course-list">
          {coursePerformance.map((item, index) => {
            const value = item.progressAverage == null ? 0 : Math.max(0, Math.min(100, item.progressAverage));
            return <article className="ao-course-row" key={item.name}>
              <div className={`ao-course-badge ao-course-badge-${index % 2}`} aria-hidden="true">{item.name.trim().charAt(0).toUpperCase()}</div>
              <div className="ao-course-main"><div className="ao-course-meta"><strong>{item.name}</strong><span>{item.studentCount} matrículas · {fmt(item.progressAverage)}</span></div>
                <div className="ao-course-track" role="progressbar" aria-label={`Progresso médio de ${item.name}: ${fmt(item.progressAverage)}`} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${value}%` }} /></div>
              </div>
            </article>;
          })}
        </div> : <p className="ao-empty">Nenhum curso com matrículas nos filtros atuais.</p>}
      </section>

      <section className="ao-panel ao-risk-panel" aria-labelledby="ao-risk-title">
        <header className="ao-panel-header"><div><p className="ao-section-kicker">ACOMPANHAMENTO</p><h3 id="ao-risk-title">Alunos que pedem atenção</h3></div><span className="ao-risk-count">{snapshot.riskCount} em atenção</span></header>
        <p className="ao-panel-description">Sinalização local: progresso abaixo de 30% ou sem acesso nos últimos 30 dias.</p>
        {snapshot.riskRows.length ? <ul className="ao-risk-list">{snapshot.riskRows.slice(0, 4).map((student, index) => <li key={student.id || student.email || student.name || index}>
          <span className={`ao-risk-avatar ao-risk-avatar-${index % 3}`} aria-hidden="true">{String(student.name || 'A').split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase()}</span>
          <span className="ao-risk-student"><strong>{student.name || 'Aluno sem nome'}</strong><small>{riskReason(student)}</small></span>
          <strong className="ao-risk-progress">{student.progress == null || student.progress === '' ? '—' : fmt(Number(student.progress))}</strong>
        </li>)}</ul> : <div className="ao-empty ao-empty-clear"><span aria-hidden="true"><MoveOnIcon name="check" size={16}/></span><strong>Nenhum alerta nesta seleção</strong><small>Os registros não atingiram os critérios de atenção.</small></div>}
      </section>
    </div>

    <p className="ao-data-note"><MoveOnIcon name="info" size={16}/> Painel calculado localmente a partir dos registros disponíveis. Não há série histórica ou atualização remota nesta demonstração.</p>
  </section>;
}
