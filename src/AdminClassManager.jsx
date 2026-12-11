import { useEffect, useMemo, useState } from 'react'
import './AdminClassManager.css'
import MoveOnIcon from './MoveOnIcon.jsx'

const STORAGE_KEY = 'moveonAdminClasses'
function readClasses() { try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(value) ? value.filter(item => item?.id && item?.name).map(item => ({ ...item, studentIds: Array.isArray(item.studentIds) ? item.studentIds : [] })) : [] } catch { return [] } }
function studentId(student) { return String(student?.id ?? student?.email ?? '') }
function progressOf(student) { const value = student?.progress ?? student?.progressRate ?? 0; const number = typeof value === 'string' ? Number.parseFloat(value) : Number(value); return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 0 }
function courseIdOf(student, courses) { const value = student?.courseId ?? student?.course; return courses.some(course => course.id === value) ? value : courses.find(course => course.name === value)?.id ?? '' }

export function AdminClassManager({ students = [], courses = [], notify = () => {} }) {
  const [classes, setClasses] = useState(readClasses)
  const [draft, setDraft] = useState(null)
  const [activeId, setActiveId] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [eventTime, setEventTime] = useState('19:00')
  const [expiresAt, setExpiresAt] = useState('')
  const [feedback, setFeedback] = useState('')
  const courseOptions = useMemo(() => courses.map(course => ({ id: String(course.id ?? course.name), name: course.name ?? course.title ?? String(course.id) })), [courses])
  const active = classes.find(item => item.id === activeId)
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(classes)) }, [classes])
  function saveClass(event) { event.preventDefault(); const record = { ...draft, name: draft.name.trim() }; setClasses(current => draft.id ? current.map(item => item.id === draft.id ? { ...item, ...record } : item) : [...current, { ...record, id: `class-${Date.now()}`, studentIds: [] }]); setDraft(null); notify('Turma salva nesta demonstração local.') }
  function toggleStudent(id) { setClasses(current => current.map(item => item.id !== activeId ? item : { ...item, studentIds: item.studentIds.includes(id) ? item.studentIds.filter(value => value !== id) : [...item.studentIds, id] })) }
  function sendAnnouncement(event) {
    event.preventDefault()
    const recipients = active.studentIds.filter(id => students.some(student => studentId(student) === id))
    if (!recipients.length) { setFeedback('A turma não possui alunos atribuídos.'); return }
    let saved = []; try { const parsed = JSON.parse(localStorage.getItem('moveonAdminEvents') || '[]'); if (Array.isArray(parsed)) saved = parsed } catch { /* recover malformed demo data */ }
    localStorage.setItem('moveonAdminEvents', JSON.stringify([...saved, { id: `class-notice-${Date.now()}`, title: announcement.trim(), description: announcement.trim(), type: 'class-announcement', recipientType: 'class', recipient: courseOptions.find(option => option.id === active.courseId)?.name ?? active.courseId, course: courseOptions.find(option => option.id === active.courseId)?.name ?? active.courseId, classId: active.id, className: active.name, recipientIds: recipients, studentIds: recipients, date: eventDate, time: eventTime, expiresAt, createdAt: new Date().toISOString(), source: 'local-demo' }]))
    const message = `Aviso local registrado para ${recipients.length} alunos. Não houve envio remoto.`; setFeedback(message); notify(message); setAnnouncement('')
  }
  return <section className="admin-class-manager" aria-label="Gestão de turmas">
    <div className="acm-heading"><div><p className="eyebrow">GESTÃO ACADÊMICA · DEMONSTRAÇÃO LOCAL</p><h2>Gestão de turmas</h2><p>Cadastros e avisos ficam neste navegador; nenhum envio remoto é realizado.</p></div><button className="primary-button" type="button" onClick={() => setDraft({ id: '', name: '', courseId: courseOptions[0]?.id ?? '', studentIds: [] })}><MoveOnIcon name="plus"/>Nova turma</button></div>
    {!classes.length ? <div className="acm-empty" role="status"><span className="acm-empty-icon"><MoveOnIcon name="group" size={24}/></span><h3>Nenhuma turma cadastrada</h3><p>Nenhuma turma local cadastrada. Crie uma turma para começar.</p></div> : <div className="class-grid">{classes.map(item => {
      const enrolled = students.filter(student => item.studentIds.includes(studentId(student)))
      const progress = enrolled.length ? Math.round(enrolled.reduce((sum, student) => sum + progressOf(student), 0) / enrolled.length) : null
      const rates = enrolled.map(student => student.attendanceRate).filter(value => value !== undefined && value !== null && Number.isFinite(Number(value))).map(Number)
      const frequency = rates.length ? Math.round(rates.reduce((sum, value) => sum + value, 0) / rates.length) : null
      const course = courseOptions.find(option => option.id === item.courseId)
      return <article className="class-card acm-card" key={item.id} aria-label={item.name}><header><span>{course?.name ?? 'Curso não selecionado'}</span><span className="admin-status warning">Demonstração</span></header><h3>{item.name}</h3><dl><div><dt>Alunos atribuídos</dt><dd>{enrolled.length}</dd></div><div><dt>Progresso médio</dt><dd>{progress === null ? 'Sem dados de progresso' : `${progress}%`}</dd></div><div><dt>Frequência</dt><dd>{frequency === null ? 'Sem dados de frequência' : `${frequency}%`}</dd></div></dl><div className="acm-actions"><button type="button" aria-label={`Abrir turma ${item.name}`} onClick={() => { setActiveId(item.id); setFeedback('') }}><MoveOnIcon name="arrowRight"/>Abrir turma</button><button type="button" aria-label={`Editar turma ${item.name}`} onClick={() => setDraft({ ...item })}><MoveOnIcon name="edit"/>Editar</button></div></article>
    })}</div>}
    {draft && <div className="player-modal open"><button className="player-backdrop" aria-label="Fechar formulário" onClick={() => setDraft(null)} /><section className="player-dialog admin-form-dialog" role="dialog" aria-modal="true" aria-labelledby="acm-form-title"><button type="button" className="player-close" aria-label="Fechar" onClick={() => setDraft(null)}><MoveOnIcon name="close"/></button><h2 id="acm-form-title">{draft.id ? 'Editar turma' : 'Nova turma'}</h2><form onSubmit={saveClass}><label>Nome da turma<input aria-label="Nome da turma" required maxLength={80} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label><label>Curso<select aria-label="Curso" required value={draft.courseId} onChange={event => setDraft({ ...draft, courseId: event.target.value })}><option value="" disabled>Selecione um curso</option>{courseOptions.map(course => <option key={course.id} value={course.id}>{course.name}</option>)}</select></label><button className="primary-button" type="submit"><MoveOnIcon name="save"/>Salvar turma</button></form></section></div>}
    {active && <div className="player-modal open"><button className="player-backdrop" aria-label="Fechar turma" onClick={() => setActiveId(null)} /><section className="player-dialog admin-form-dialog acm-manager-dialog" role="dialog" aria-modal="true" aria-labelledby="acm-active-title"><button type="button" className="player-close" aria-label="Fechar" onClick={() => setActiveId(null)}><MoveOnIcon name="close"/></button><p className="eyebrow">GESTOR DE TURMA · DADOS LOCAIS</p><h2 id="acm-active-title">{active.name}</h2><p>Alunos atribuídos: {active.studentIds.filter(id => students.some(student => studentId(student) === id)).length}</p><fieldset className="acm-student-list"><legend>Alunos do curso</legend>{students.filter(student => courseIdOf(student, courses) === active.courseId).map(student => { const id = studentId(student); return <label key={id}><input type="checkbox" checked={active.studentIds.includes(id)} onChange={() => toggleStudent(id)} />{student.name ?? student[0] ?? 'Aluno'}{student.email ? ` · ${student.email}` : ''}</label> })}{students.every(student => courseIdOf(student, courses) !== active.courseId) && <p>Nenhum aluno disponível para este curso.</p>}</fieldset><form className="acm-announcement" onSubmit={sendAnnouncement}><label>Aviso para a turma<textarea required maxLength={500} value={announcement} onChange={event => setAnnouncement(event.target.value)} placeholder="Descreva o aviso ou compromisso" /></label><label>Data do evento<input aria-label="Data do evento" type="date" required value={eventDate} onChange={event => setEventDate(event.target.value)} /></label><label>Horário<input aria-label="Horário do evento" type="time" required value={eventTime} onChange={event => setEventTime(event.target.value)} /></label><label>Expira em<input aria-label="Expira em" type="date" required value={expiresAt} onChange={event => setExpiresAt(event.target.value)} /></label><button className="primary-button" type="submit"><MoveOnIcon name="bell"/>Enviar aviso à turma</button></form>{feedback && <p className="acm-feedback" role="status">{feedback}</p>}</section></div>}
  </section>
}
