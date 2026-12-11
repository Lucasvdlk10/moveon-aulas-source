import { useEffect, useMemo, useRef, useState } from 'react'
import RestrictedLessonPlayer from './RestrictedLessonPlayer.jsx'
import MoveOnIcon from './MoveOnIcon.jsx'
import './StudentLessonPlayer.css'

const FALLBACK_LESSONS = Object.freeze({
  fotografia: [
    { id: 'lesson-1', title: 'Fundamentos da câmera', videoUrl: '', materials: [] },
    { id: 'lesson-2', title: 'Direção e intensidade da luz', videoUrl: '', materials: [] },
    { id: 'lesson-3', title: 'Exercício de composição', videoUrl: '', materials: [] },
  ],
  veterinario: [
    { id: 'lesson-1', title: 'Rotina e acolhimento', videoUrl: '', materials: [] },
    { id: 'lesson-2', title: 'Sinais vitais', videoUrl: '', materials: [] },
    { id: 'lesson-3', title: 'Prática de rotina clínica', videoUrl: '', materials: [] },
  ],
})
const NOTES_KEY = 'moveonLessonNotes'
const TABS = ['Visão Geral', 'Materiais', 'Anotações']
const TAB_ICONS = { 'Visão Geral': 'info', Materiais: 'materials', Anotações: 'note' }
const NOOP = () => {}

function readNotes() {
  try {
    const value = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch { return {} }
}

function noteKeyFor(studentId, courseId, lessonId) {
  return `${studentId || 'student-demo'}::${courseId}::${lessonId}`
}

function isDataUrl(value = '') { return /^data:/i.test(value) }

export default function StudentLessonPlayer({
  course,
  studentId,
  onClose = NOOP,
  notify = NOOP,
  viewsUsed = 0,
  onPlaybackStart = () => true,
  onPlaybackComplete = () => {},
  lessonId,
  lessonTitle,
  onSelectLesson = () => {},
  getViewCount,
}) {
  const dialogRef = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const [tab, setTab] = useState('Visão Geral')
  const courseId = String(course?.id || course?.slug || course?.title || 'course-demo')
  const lessonList = useMemo(() => {
    if (Array.isArray(course?.lessons) && course.lessons.length) return course.lessons.map((lesson, index) => ({ ...lesson, id: String(lesson.id || `lesson-${index + 1}`), title: lesson.title || `Aula ${index + 1}`, materials: Array.isArray(lesson.materials) ? lesson.materials : [] }))
    return [...(FALLBACK_LESSONS[courseId] || FALLBACK_LESSONS.fotografia)]
  }, [course?.lessons, courseId])
  const activeLesson = lessonList.find(lesson => lesson.id === String(lessonId)) || lessonList[0]
  const activeViews = Number.isFinite(Number(viewsUsed)) ? Math.max(0, Math.min(2, Number(viewsUsed))) : 0
  const noteKey = noteKeyFor(studentId, courseId, activeLesson.id)
  const [notesByKey, setNotesByKey] = useState(readNotes)
  const note = String(notesByKey[noteKey] || '')

  useEffect(() => {
    dialogRef.current?.focus()
    function onKeyDown(event) {
      if (event.key === 'Escape') { event.preventDefault(); onCloseRef.current(); return }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const controls = [...dialogRef.current.querySelectorAll('button:not([disabled]),a[href],textarea:not([disabled])')]
      if (!controls.length) return
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (event.shiftKey && (document.activeElement === dialogRef.current || document.activeElement === first)) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  function saveNote(value) {
    setNotesByKey(current => ({ ...current, [noteKey]: value }))
    try { localStorage.setItem(NOTES_KEY, JSON.stringify({ ...readNotes(), [noteKey]: value })) }
    catch { notify('Não foi possível salvar a anotação neste navegador.') }
  }

  function lessonViews(lesson) {
    if (typeof getViewCount === 'function') {
      const result = Number(getViewCount(lesson))
      return Number.isFinite(result) ? Math.max(0, Math.min(2, result)) : 0
    }
    return lesson.id === activeLesson.id ? activeViews : 0
  }

  const courseTitle = course?.title || course?.name || 'Curso'
  const lessonMaterials = [
    ...activeLesson.materials.map(material => ({ name: material.name || 'Material para download', href: material.dataUrl || material.url || '', type: material.type || '' })),
    ...(activeLesson.material ? [{ name: activeLesson.materialName || 'Material da aula', href: activeLesson.material, type: '' }] : []),
  ].filter(material => material.href)

  return <div className="player-modal open" aria-hidden="false">
    <div className="player-backdrop" onClick={onClose} />
    <section ref={dialogRef} tabIndex="-1" className="player-dialog student-lesson-dialog" role="dialog" aria-modal="true" aria-labelledby="playerTitle">
      <button className="player-close" type="button" onClick={onClose} aria-label="Fechar"><MoveOnIcon name="close"/></button>
      <div className="student-player-video">
        <RestrictedLessonPlayer
          videoUrl={activeLesson.videoUrl || ''}
          viewsUsed={activeViews}
          onStart={onPlaybackStart}
          onComplete={onPlaybackComplete}
        />
      </div>
      <div className="lesson-layout student-player-layout">
        <aside className="student-lesson-list" aria-label="Aulas do curso">
          <span className="course-tag">{courseTitle}</span>
          <h2>Aulas</h2>
          {lessonList.map(lesson => {
            const completedViews = lessonViews(lesson)
            const locked = completedViews >= 2
            return <button key={lesson.id} type="button" className={lesson.id === activeLesson.id ? 'selected' : ''} disabled={locked && lesson.id !== activeLesson.id} onClick={() => { if (!locked) onSelectLesson(lesson) }}>
              <span><MoveOnIcon name={locked?'check':'play'} size={16}/>{lesson.title}</span>
              <small>{locked ? 'Visualizado' : `Visualizações disponíveis: ${2 - completedViews}/2`}</small>
            </button>
          })}
        </aside>
        <div className="student-lesson-content">
          <span className="course-tag">{courseTitle}</span>
          <h2 id="playerTitle">{activeLesson.title || lessonTitle || 'Aula'}</h2>
          <div className="lesson-tabs" role="tablist" aria-label="Conteúdo da aula">
            {TABS.map(item => <button key={item} type="button" role="tab" aria-selected={tab === item} aria-controls="lesson-panel" id={`lesson-tab-${item.replaceAll(' ', '-').toLowerCase()}`} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}><MoveOnIcon name={TAB_ICONS[item]} size={16}/><span>{item}</span></button>)}
          </div>
          <section id="lesson-panel" className="student-lesson-panel" role="tabpanel" aria-label={tab} aria-labelledby={`lesson-tab-${tab.replaceAll(' ', '-').toLowerCase()}`}>
            {tab === 'Visão Geral' && <div className="lesson-overview"><p>{course.description || activeLesson.description || 'Informações sobre este curso ainda não foram cadastradas.'}</p>{activeLesson.description && activeLesson.description !== course.description && <p>{activeLesson.description}</p>}</div>}
            {tab === 'Materiais' && <div className="lesson-materials-panel"><h3>Materiais da aula</h3>{lessonMaterials.length ? <ul>{lessonMaterials.map((material, index) => <li key={`${material.name}-${index}`}><a href={material.href} download={isDataUrl(material.href) ? material.name : undefined} target={isDataUrl(material.href) ? undefined : '_blank'} rel={isDataUrl(material.href) ? undefined : 'noopener noreferrer'}>{material.name}</a></li>)}</ul> : <p>Nenhum material foi anexado a esta aula.</p>}</div>}
            {tab === 'Anotações' && <div className="lesson-notes-panel"><label htmlFor="lesson-notes">Anotações da aula</label><textarea id="lesson-notes" aria-label="Anotações da aula" value={note} onChange={event => saveNote(event.target.value)} placeholder="Registre seus pontos de atenção para esta aula…" /><small>Salvas neste navegador, vinculadas ao seu aluno, curso e aula.</small></div>}
          </section>
        </div>
      </div>
    </section>
  </div>
}
