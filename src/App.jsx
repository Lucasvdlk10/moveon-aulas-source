import { useEffect, useMemo, useRef, useState } from 'react'
import './styles.css'
import './StudentExperience.css'
import MoveOnIcon from './MoveOnIcon.jsx'
import { postMoveOnSupportRequest, resolveOfficialWhatsAppUrl } from './moveonSupport.js'
import { DEMO_STUDENTS, DEMO_COURSES, getDemoCounts } from './moveonDemoData.js'
import { canStartLesson, completeLessonView, getLessonViews, resetLessonViews, MAX_LESSON_VIEWS } from './moveonViews.js'
import { getVideoEmbedUrl } from './videoEmbed.js'
import { getVisibleStudentEvents } from './moveonStudentEvents.js'
import AdminOverview from './AdminOverview.jsx'
import AdminStudentManager from './AdminStudentManager.jsx'
import { AdminClassManager } from './AdminClassManager.jsx'
import StudentLessonPlayer from './StudentLessonPlayer.jsx'
import StudentSupportPage from './StudentSupportPage.jsx'

const publicAssetUrl = path => {
  const basePath = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')
  return `${basePath}${String(path).replace(/^\/+/, '')}`
}

const courses = [
  { id: 'fotografia', title: 'Fotografia', tag: 'Criativo', tagClass: 'creative', image: publicAssetUrl('assets/img/fotografia.webp'), description: 'Da câmera ao olhar: técnica, luz e composição para fotografar com intenção.', lessons: [{ id: 'lesson-1', title: 'Fundamentos da câmera', videoUrl: '', materials: [] }, { id: 'lesson-2', title: 'Direção e intensidade da luz', videoUrl: '', materials: [] }, { id: 'lesson-3', title: 'Exercício de composição', videoUrl: '', materials: [] }] },
  { id: 'veterinario', title: 'Auxiliar Veterinário', tag: 'Cuidado animal', tagClass: 'care', image: publicAssetUrl('assets/img/auxiliar-veterinario.webp'), description: 'Conhecimentos para apoiar o atendimento e a rotina clínica veterinária.', lessons: [{ id: 'lesson-1', title: 'Rotina e acolhimento', videoUrl: '', materials: [] }, { id: 'lesson-2', title: 'Sinais vitais', videoUrl: '', materials: [] }, { id: 'lesson-3', title: 'Prática de rotina clínica', videoUrl: '', materials: [] }] },
]

function readStudentRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem('moveonStudents') || 'null')
    if (Array.isArray(saved) && saved.length) return saved
  } catch { /* use explicitly synthetic seed */ }
  return DEMO_STUDENTS.map(student => ({ ...student, courses: [...student.courses], courseProgress: { ...student.courseProgress } }))
}


function fileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
    reader.readAsDataURL(file)
  })
}

function Login({ onLogin, adminMode = false }) {
  const demoStudents = readStudentRecords()
  const defaultStudent = demoStudents.find(student => student.status === 'Ativo' && (student.courses || []).length > 1) || demoStudents.find(student => student.status === 'Ativo')
  const [email, setEmail] = useState(() => adminMode ? '' : defaultStudent?.email || '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    setError('')
    setPassword('')
    let role = 'admin'
    let selectedStudentId = ''
    if (!adminMode) {
      const student = readStudentRecords().find(record => String(record.email || '').trim().toLowerCase() === email.trim().toLowerCase())
      if (!student) { setError('E-mail não encontrado nos registros de demonstração.'); return }
      if (student.status !== 'Ativo') { setError('Acesso bloqueado: este aluno está desativado.'); return }
      selectedStudentId = String(student.id || student.email)
      role = 'student'
    }
    const storage = remember ? localStorage : sessionStorage
    const oppositeStorage = remember ? sessionStorage : localStorage
    oppositeStorage.removeItem('moveonDemo')
    oppositeStorage.removeItem('moveonRole')
    oppositeStorage.removeItem('moveonStudentId')
    storage.setItem('moveonDemo', '1')
    storage.setItem('moveonRole', role)
    if (role === 'student') storage.setItem('moveonStudentId', selectedStudentId)
    else storage.removeItem('moveonStudentId')
    onLogin(role === 'admin' ? 'admin' : 'dashboard')
  }

  return <main className="login-shell">
    <section className="login-form-panel" aria-labelledby="login-title"><div className="login-card">
      <div className="prototype-label"><span /> Demonstração local · backend não conectado</div>
      <img className="login-logo" src={publicAssetUrl('assets/img/logo.png')} alt="MoveOn" />
      <p className="login-kicker">{adminMode ? 'Área administrativa' : 'Área do aluno'}</p>
      <h1 id="login-title">{adminMode ? 'Gestão MoveOn em um só lugar.' : 'Suas aulas continuam daqui.'}</h1>
      <p className="login-intro">{adminMode ? 'Acesse a demonstração local de alunos, cursos, turmas, agenda e indicadores.' : 'Acesse a demonstração local de conteúdos, materiais e agenda.'}</p>
      <form onSubmit={submit} noValidate>
        <label htmlFor="email">E-mail</label>
        <div className="field-wrap"><span aria-hidden="true"><MoveOnIcon name="mail" size={18}/></span><input id="email" type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required={!adminMode} /></div>
        <label htmlFor="password">Senha</label>
        <div className="field-wrap"><span aria-hidden="true"><MoveOnIcon name="lock" size={18}/></span><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Não validada nesta demonstração" /><button className="eye" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}><MoveOnIcon name="eye"/><span className="visually-hidden">{showPassword ? 'Ocultar senha' : 'Mostrar senha'}</span></button></div>
        <p className="login-demo-note">Acesso demonstrativo: a senha não é validada nem enviada. A autenticação real depende do backend.</p>
        <div className="form-row"><label className="remember"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} /> Manter conectado</label><button type="button" className="text-button" onClick={() => setError('Recuperação de senha estará disponível na integração com o acesso real.')}><MoveOnIcon name="key"/>Esqueci minha senha</button></div>
        <p className="login-error" role="alert">{error}</p>
        <button className="primary-button full" type="submit">Entrar na plataforma <MoveOnIcon name="arrowRight"/></button>
      </form>
      <div className="demo-access"><b>Acesso de demonstração</b><span>{adminMode ? 'Painel administrativo local.' : 'Use o e-mail de um aluno Ativo dos dados fictícios.'}</span><span>Este protótipo não fornece autenticação ou autorização segura.</span></div>
    </div></section>
    <section className="login-story" aria-label="Apresentação da plataforma">
      <img src={publicAssetUrl('assets/img/fotografia.webp')} alt="Aula prática de fotografia" /><div className="story-overlay" />
      <div className="story-content"><div className="story-index">MOVEON / CONTEÚDO QUE ACOMPANHA</div><blockquote>“Perdeu uma aula? O aprendizado não precisa parar.”</blockquote><p>Revise o conteúdo no seu tempo e volte para a próxima aula mais preparado.</p><div className="story-proof"><span><b>02</b> cursos piloto</span><span><b>24h</b> acesso ao conteúdo</span><span><b>01</b> lugar para aprender</span></div></div>
    </section>
  </main>
}

function LessonPlayer({ course, onClose, notify, viewsUsed, onPlaybackStart, lessonId, lessonTitle, onSelectLesson }) {
  const [playing, setPlaying] = useState(false)
  const lessonIndex = Number(lessonId.replace('lesson-', '')) - 1
  const activeLesson = course.lessons?.[lessonIndex]
  const embedUrl = getVideoEmbedUrl(activeLesson?.videoUrl)
  const lessonList = course.lessons?.length ? course.lessons : course.id === 'fotografia' ? [{ title: 'Fundamentos', id: 'lesson-1' }, { title: 'Direção e intensidade', id: 'lesson-2' }, { title: 'Exercício orientado', id: 'lesson-3' }] : [{ title: 'Rotina e acolhimento', id: 'lesson-1' }, { title: 'Sinais vitais', id: 'lesson-2' }, { title: 'Exercício orientado', id: 'lesson-3' }]

  const dialogRef = useRef(null)
  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.focus()
    function handleKey(event) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'Tab' && dialog) {
        const controls = [...dialog.querySelectorAll('button:not([disabled]), a[href], input:not([disabled])')]
        if (!controls.length) return
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (event.shiftKey && (document.activeElement === dialog || document.activeElement === first)) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])
  return <div className="player-modal open" aria-hidden="false"><div className="player-backdrop" onClick={onClose} /><section ref={dialogRef} tabIndex="-1" className="player-dialog" role="dialog" aria-modal="true" aria-labelledby="playerTitle"><button className="player-close" type="button" onClick={onClose} aria-label="Fechar"><MoveOnIcon name="close"/></button><div className={`fake-video ${embedUrl && playing ? 'embedded-video' : ''}`}>{embedUrl && playing ? <iframe src={embedUrl} title={lessonTitle} allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <><img src={activeLesson?.image || course.image} alt="" /><button type="button" disabled={!playing && viewsUsed >= 3} onClick={() => { if (playing) setPlaying(false); else if (onPlaybackStart()) setPlaying(true) }} aria-label={playing ? 'Pausar aula' : viewsUsed >= 3 ? 'Limite de visualizações atingido' : 'Reproduzir aula'}>{playing ? <MoveOnIcon name="pause" size={20}/> : <MoveOnIcon name="play" size={20}/>}</button><div className="video-bar"><span className={playing ? 'playing' : ''} /></div></>}</div><div className="lesson-layout"><div><span className={`course-tag ${course.tagClass}`}>{course.tag}</span><h2 id="playerTitle">{activeLesson?.title || lessonTitle || (course.id === 'fotografia' ? 'Fundamentos' : 'Rotina e acolhimento')}</h2><p>Uma aula demonstrativa para revisar o conteúdo perdido antes do próximo encontro presencial.</p><div className="lesson-tabs"><button className="active" onClick={() => notify('Visão geral da aula selecionada.')}>Visão geral</button><button onClick={() => notify('Os materiais serão conectados ao acervo da turma.')}>Materiais</button><button onClick={() => notify('Anotações pessoais entram na próxima etapa funcional.')}>Anotações</button></div><div className="lesson-notice"><b>Visualizações de demonstração: {viewsUsed}/3</b><span>Cada início do player conta como uma execução. O bloqueio definitivo precisa ser imposto pelo servidor; neste protótipo a contagem fica neste navegador.</span></div></div><aside><p className="eyebrow">MÓDULO 2</p><h3>Aulas deste módulo</h3>{lessonList.map((lesson, index) => { const id = `lesson-${index + 1}`; return <button key={id} className={`lesson ${lessonId === id ? 'active' : ''}`} aria-pressed={lessonId === id} onClick={() => onSelectLesson({ id, title: lesson.title })}>{lessonId === id ? '✓' : '▶'} {lesson.title} <span>{['08:20', '12:48', '06:15'][index % 3]}</span></button> })}</aside></div></section></div>
}

const defaultProfile = {
  name: 'Aluno de demonstração', email: '', phone: '', birthDate: '', photo: '',
  whatsapp: true, emailUpdates: true, classReminders: true, newMaterials: true,
  reducedMotion: false, highContrast: false, fontSize: 'normal',
}

function normalizeProfile(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return defaultProfile
  return {
    ...defaultProfile,
    name: typeof value.name === 'string' && value.name.trim() ? value.name : defaultProfile.name,
    email: typeof value.email === 'string' ? value.email : defaultProfile.email,
    phone: typeof value.phone === 'string' ? value.phone : defaultProfile.phone,
    birthDate: typeof value.birthDate === 'string' ? value.birthDate : '',
    photo: typeof value.photo === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(value.photo) ? value.photo : '',
    whatsapp: typeof value.whatsapp === 'boolean' ? value.whatsapp : true,
    emailUpdates: typeof value.emailUpdates === 'boolean' ? value.emailUpdates : true,
    classReminders: typeof value.classReminders === 'boolean' ? value.classReminders : true,
    newMaterials: typeof value.newMaterials === 'boolean' ? value.newMaterials : true,
    reducedMotion: typeof value.reducedMotion === 'boolean' ? value.reducedMotion : false,
    highContrast: typeof value.highContrast === 'boolean' ? value.highContrast : false,
    fontSize: ['normal', 'large', 'xlarge'].includes(value.fontSize) ? value.fontSize : 'normal',
  }
}

function ProfileSettings({ profile, onSave, onClose }) {
  const [draft, setDraft] = useState(profile)
  const [tab, setTab] = useState('personal')
  const [feedback, setFeedback] = useState('')
  const dialogRef = useRef(null)
  const photoInputRef = useRef(null)
  const tabs = [
    ['personal', 'Dados pessoais'], ['security', 'Segurança'],
    ['notifications', 'Notificações'], ['accessibility', 'Acessibilidade'],
  ]
  const tabIcons = { personal: 'user', security: 'key', notifications: 'bell', accessibility: 'settings' }
  useEffect(() => {
    dialogRef.current?.focus()
    function handleKeys(event) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'Tab' && dialogRef.current) {
        const controls = [...dialogRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])')]
        const first = controls[0], last = controls[controls.length - 1]
        if (event.shiftKey && (document.activeElement === dialogRef.current || document.activeElement === first)) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }
    document.addEventListener('keydown', handleKeys)
    return () => document.removeEventListener('keydown', handleKeys)
  }, [onClose])
  function update(key, value) { setDraft(current => ({ ...current, [key]: value })) }
  function submit(event) {
    event.preventDefault()
    if (tab === 'security') { setFeedback('A troca de senha será habilitada com a autenticação real. Nenhuma senha foi alterada.'); return }
    onSave(draft)
  }
  return <div className="settings-modal"><div className="settings-backdrop" onClick={onClose} /><section ref={dialogRef} tabIndex="-1" className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
    <header className="settings-header"><div><p className="eyebrow">CONTA DO ALUNO</p><h2 id="settings-title">Configurações do perfil</h2><p>Atualize seus dados, preferências e segurança.</p></div><button type="button" className="settings-close" onClick={onClose} aria-label="Fechar configurações"><MoveOnIcon name="close"/></button></header>
    <div className="settings-layout"><nav className="settings-tabs" role="tablist" aria-label="Seções do perfil">{tabs.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}><MoveOnIcon name={tabIcons[id]} size={16}/><span>{label}</span></button>)}</nav>
      <form className="settings-content" onSubmit={submit}>
        {tab === 'personal' && <div className="settings-panel" role="tabpanel"><div className="profile-photo-row"><div className="settings-avatar">{draft.photo ? <img src={draft.photo} alt="Foto de perfil" /> : draft.name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()}</div><div><b>Foto do perfil</b><span>PNG, JPG ou WebP de até 1 MB · armazenada neste navegador</span><button type="button" onClick={() => photoInputRef.current?.click()}><MoveOnIcon name="edit" size={16}/>Alterar foto</button><input ref={photoInputRef} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Selecionar foto do perfil" onChange={async event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 1024 * 1024) { setFeedback('Selecione uma imagem PNG, JPG ou WebP de até 1 MB.'); return } try { update('photo', await fileAsDataUrl(file)); setFeedback('Foto atualizada neste navegador.') } catch { setFeedback('Não foi possível ler a imagem selecionada.') } }} /></div></div><div className="form-grid"><label>Nome completo<input value={draft.name} onChange={event => update('name', event.target.value)} required /></label><label>E-mail<input type="email" value={draft.email} onChange={event => update('email', event.target.value)} required /></label><label>Telefone<input value={draft.phone} onChange={event => update('phone', event.target.value)} /></label><label>Data de nascimento<input type="date" value={draft.birthDate} onChange={event => update('birthDate', event.target.value)} /></label></div><div className="account-note"><b>Vínculo acadêmico</b><span>Dados de demonstração local</span><small>Curso e turma são administrados pela secretaria.</small></div></div>}
        {tab === 'security' && <div className="settings-panel" role="tabpanel"><h3>Senha e acesso</h3><p>Proteja sua conta e controle as sessões abertas.</p><div className="form-grid single"><label>Senha atual<input type="password" autoComplete="current-password" /></label><label>Nova senha<input type="password" autoComplete="new-password" placeholder="Mínimo de 8 caracteres" /></label><label>Confirmar nova senha<input type="password" autoComplete="new-password" /></label></div><div className="settings-action-card"><div><b>Sessões conectadas</b><span>Este navegador · ativo agora</span></div><button type="button" onClick={() => setFeedback('Não existem outras sessões conectadas nesta demonstração.')}><MoveOnIcon name="lock" size={16}/>Encerrar outras sessões</button></div></div>}
        {tab === 'notifications' && <div className="settings-panel" role="tabpanel"><h3>Como você quer ser avisado?</h3><p>Escolha os comunicados que fazem sentido para sua rotina.</p>{[['classReminders','Lembretes de aula','Aviso antes dos encontros e prazos.'],['newMaterials','Novos materiais','PDFs, vídeos e atividades adicionados.'],['whatsapp','WhatsApp','Comunicados rápidos no número cadastrado.'],['emailUpdates','E-mail','Resumo de progresso e novidades.']].map(([key,title,description]) => <label className="preference-row" key={key}><span><b>{title}</b><small>{description}</small></span><input type="checkbox" checked={draft[key]} onChange={event => update(key, event.target.checked)} /></label>)}</div>}
        {tab === 'accessibility' && <div className="settings-panel" role="tabpanel"><h3>Experiência e acessibilidade</h3><p>Ajuste a interface para estudar com mais conforto.</p><label className="select-setting">Tamanho do texto<select value={draft.fontSize} onChange={event => update('fontSize', event.target.value)}><option value="normal">Padrão</option><option value="large">Grande</option><option value="xlarge">Extra grande</option></select></label><label className="preference-row"><span><b>Alto contraste</b><small>Reforça a diferença entre fundo, texto e controles.</small></span><input type="checkbox" checked={draft.highContrast} onChange={event => update('highContrast', event.target.checked)} /></label><label className="preference-row"><span><b>Reduzir animações</b><small>Diminui transições e movimentos na plataforma.</small></span><input type="checkbox" checked={draft.reducedMotion} onChange={event => update('reducedMotion', event.target.checked)} /></label><div className="settings-action-card danger"><div><b>Privacidade e dados</b><span>Solicite uma cópia dos seus dados ou a exclusão da conta.</span></div><button type="button" onClick={() => setFeedback('A central de privacidade será conectada ao cadastro real. Nenhum dado foi alterado.')}><MoveOnIcon name="settings" size={16}/>Gerenciar dados</button></div></div>}
        {feedback && <p className="settings-feedback" role="status">{feedback}</p>}
        <footer className="settings-footer"><button type="button" className="outline-button" onClick={onClose}>Cancelar</button><button type="submit" className="primary-button">{tab === 'security' ? <MoveOnIcon name="key" size={16}/> : <MoveOnIcon name="save" size={16}/>}<span>{tab === 'security' ? 'Atualizar senha' : 'Salvar alterações'}</span></button></footer>
      </form>
    </div>
  </section></div>
}

function safeMaterialHref(value) {
  const href = String(value || '').trim()
  if (/^data:(application\/[\w.+-]+|text\/plain|image\/(png|jpeg|webp));base64,/i.test(href)) return href
  try { return new URL(href).protocol === 'https:' ? href : '' } catch { return '' }
}

function materialsForCourses(enrolledCourses = []) {
  return enrolledCourses.flatMap(course => (course.lessons || []).flatMap(lesson => {
    const files = [
      ...(Array.isArray(lesson.materials) ? lesson.materials : []),
      ...(lesson.material ? [{ name: lesson.materialName || 'Material da aula', url: lesson.material }] : []),
    ]
    return files.map((file, index) => {
      const href = safeMaterialHref(file.dataUrl || file.url || file.href)
      if (!href) return null
      const name = String(file.name || file.title || 'Material da aula')
      const extension = name.match(/\.([^.]+)$/)?.[1] || String(file.type || '').split('/').pop() || 'ARQUIVO'
      const size = Number(file.size)
      return { key: `${course.id}-${lesson.id}-${name}-${index}`, course: course.title || course.name, lesson: lesson.title || '', name, href, type: extension.slice(0, 8).toUpperCase(), size: Number.isFinite(size) && size > 0 ? size : null, color: course.id === 'veterinario' ? 'care' : 'creative' }
    }).filter(Boolean)
  }))
}

function formatMaterialSize(bytes) {
  if (!bytes) return ''
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function MaterialsPage({ courses = [] }) {
  const [filter, setFilter] = useState('Todos os cursos')
  const [search, setSearch] = useState('')
  const items = useMemo(() => materialsForCourses(courses), [courses])
  const courseOptions = [...new Set(courses.map(course => course.title || course.name).filter(Boolean))]
  const visible = items.filter(item => (filter === 'Todos os cursos' || item.course === filter) && `${item.name} ${item.course} ${item.lesson} ${item.type}`.toLowerCase().includes(search.toLowerCase()))
  return <section className="feature-page"><header className="feature-hero"><div><p className="eyebrow">ACERVO DOS CURSOS MATRICULADOS</p><h1>Biblioteca de materiais</h1><p>Arquivos anexados às aulas dos seus cursos.</p></div><div className="feature-count"><b>{items.length}</b><span>{items.length === 1 ? 'material disponível' : 'materiais disponíveis'}</span></div></header><div className="feature-toolbar"><div className="filter-pills">{['Todos os cursos', ...courseOptions].map(label => <button type="button" className={filter === label ? 'active' : ''} onClick={() => setFilter(label)} key={label}>{label}</button>)}</div><label className="material-search"><span aria-hidden="true"><MoveOnIcon name="materials" /></span><input aria-label="Buscar materiais" placeholder="Buscar material" value={search} onChange={event => setSearch(event.target.value)} /></label></div>{visible.length ? <div className="materials-grid">{visible.map(item => <article className="material-card" key={item.key}><div className={`material-type ${item.color}`}>{item.type}</div><div><span className={`course-tag ${item.color}`}>{item.course}</span><h2>{item.name}</h2><p>{item.lesson ? `Aula: ${item.lesson}` : item.course}{item.size ? ` · ${formatMaterialSize(item.size)}` : ''}</p></div><a className="material-download" href={item.href} download={item.href.startsWith('data:') ? item.name : undefined} target={item.href.startsWith('data:') ? undefined : '_blank'} rel={item.href.startsWith('data:') ? undefined : 'noopener noreferrer'}><MoveOnIcon name="download" size={16}/>Baixar {item.name}</a></article>)}</div> : <div className="materials-empty" role="status"><span className="materials-empty-icon"><MoveOnIcon name="materials" size={24}/></span><h2>Nenhum material disponível</h2><p>Nenhum material foi disponibilizado para seus cursos.</p><small>Arquivos anexados às aulas dos seus cursos aparecerão aqui.</small></div>}</section>
}

function AgendaPage({ notify, student = DEMO_STUDENTS[0] }) {
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) })
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDate())
  const [events, setEvents] = useState(() => { try { return JSON.parse(localStorage.getItem('moveonAdminEvents') || '[]') } catch { return [] } })
  const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay()
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(month).replace(' de ', ' ').replace(/^./, value => value.toUpperCase())
  const currentMonthEvents = getVisibleStudentEvents(events, student).filter(event => (event.month === undefined || event.month === month.getMonth()) && (event.year === undefined || event.year === month.getFullYear()))
  const visibleEvents = currentMonthEvents.filter(event => selectedDay ? event.day === selectedDay : true)

  return <section className="feature-page"><header className="feature-hero"><div><p className="eyebrow">{monthLabel.toLocaleUpperCase('pt-BR')}</p><h1>Sua agenda</h1><p>Acompanhe aulas, entregas, revisões e eventos importantes da sua jornada.</p></div><button className="outline-button" type="button" onClick={() => notify('A sincronização com calendário será conectada na próxima etapa.')}><MoveOnIcon name="calendar"/>Sincronizar calendário</button></header><div className="agenda-layout"><div className="calendar-card"><div className="calendar-head"><button aria-label="Mês anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><MoveOnIcon name="arrowLeft"/></button><h2>{monthLabel}</h2><button aria-label="Próximo mês" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><MoveOnIcon name="arrowRight"/></button></div><div className="calendar-grid"><b>DOM</b><b>SEG</b><b>TER</b><b>QUA</b><b>QUI</b><b>SEX</b><b>SÁB</b>{Array.from({length:Math.ceil((firstWeekday+days)/7)*7},(_,index)=>{const day=index-firstWeekday+1;const hasEvent=currentMonthEvents.some(event=>event.day===day);return <button type="button" onClick={()=>day>0&&day<=days&&setSelectedDay(day)} className={`${hasEvent?'has-event':''} ${selectedDay===day?'selected':''}`} disabled={day<1||day>days} key={index}>{day>0&&day<=days?day:''}</button>})}</div><div className="calendar-legend"><span><i className="creative" /> Fotografia</span><span><i className="care" /> Auxiliar Veterinário</span></div></div><div className="events-panel"><div className="events-title"><p className="eyebrow">PRÓXIMOS COMPROMISSOS</p><h2>Próximos compromissos</h2></div>{visibleEvents.map(event => { const eventDate = new Date(month.getFullYear(), month.getMonth(), event.day); const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(eventDate).replace('.', '').toUpperCase(); const expiry = event.expiresAt ? new Date(`${event.expiresAt}T12:00:00`).toLocaleDateString('pt-BR') : '—'; return <article className="agenda-event" key={event.id || `${event.day}-${event.title}`}><div className="event-date"><b>{String(event.day).padStart(2, '0')}</b><span>{weekday}</span></div><div><span className={`course-tag ${student.course === 'Fotografia' ? 'creative' : 'care'}`}>{event.recipientType === 'class' ? 'Turma' : 'Aviso'}</span><h3>{event.title}</h3><p>{event.time} · {event.recipientType === 'class' ? student.course : 'Para você'} · Expira em {expiry}</p></div><button type="button" onClick={() => notify('Lembrete demonstrativo marcado neste navegador.')}><MoveOnIcon name="bell" size={16}/>Lembrar</button></article> })}{visibleEvents.length === 0 && <div className="student-agenda-empty" role="status"><span className="student-agenda-empty-icon"><MoveOnIcon name="calendar" size={23}/></span><h3>Nenhum compromisso neste dia</h3><p>Nenhum evento da sua turma para esta data. A agenda reflete os eventos locais criados pelo administrador.</p></div>}</div></div></section>
}

function SupportPage({ notify, profile }) { return <StudentSupportPage notify={notify} profile={profile} /> }

function Dashboard({ onLogout, initialSection = 'home' }) {
  const [demoStudents, setDemoStudents] = useState(readStudentRecords)
  const rememberedStudentId = sessionStorage.getItem('moveonStudentId') || localStorage.getItem('moveonStudentId') || ''
  const demoStudent = demoStudents.find(student => [student.id, student.email].filter(Boolean).map(String).includes(String(rememberedStudentId))) || demoStudents.find(student => student.status === 'Ativo' && (student.courses || []).length > 1) || demoStudents.find(student => student.status === 'Ativo') || demoStudents[0] || DEMO_STUDENTS[0]
  const demoStudentId = demoStudent?.email || demoStudent?.id || DEMO_STUDENTS[0].email
  const profileStorageKey = `moveonProfile:${demoStudent?.id || demoStudentId}`
  const [query, setQuery] = useState('')
  const [studentCourses, setStudentCourses] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('moveonCourses') || 'null')
      if (!Array.isArray(saved)) return courses
      return saved.filter(item => item.title !== 'Atendimento e Vendas').map(item => {
        const base = courses.find(course => course.id === item.id) || {}
        return { ...base, ...item, tag: base.tag || 'Curso', tagClass: base.tagClass || 'creative', meta: `${item.lessons?.length || base.lessons?.length || 0} aulas`, progress: 0, lessons: Array.isArray(item.lessons) && item.lessons.length ? item.lessons : base.lessons || [], description: item.description || base.description || 'Curso demonstrativo criado localmente.' }
      })
    } catch { return courses }
  })
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [selectedLesson, setSelectedLesson] = useState({ id: 'lesson-1', title: 'Fundamentos' })
  const [playbackViews, setPlaybackViews] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 980)
  const [toast, setToast] = useState('')
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [studentSection, setStudentSection] = useState(initialSection)
  const [profile, setProfile] = useState(() => {
    let stored = null
    try { stored = JSON.parse(localStorage.getItem(profileStorageKey) || 'null') || JSON.parse(localStorage.getItem('moveonProfile') || 'null') } catch { stored = null }
    if (stored && (!stored.email || !demoStudent?.email || stored.email === demoStudent.email)) return normalizeProfile(stored)
    return normalizeProfile({ name: demoStudent?.name || defaultProfile.name, email: demoStudent?.email || '' })
  })
  const openerRef = useRef(null)
  const toastTimer = useRef(null)
  const menuButtonRef = useRef(null)
  const sidebarRef = useRef(null)
  const settingsOpenerRef = useRef(null)
  function notify(message) {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 3200)
  }
  function lessonIdentity(course, lessonId = selectedLesson.id) { return { studentId: demoStudentId, courseId: course.id, lessonId } }
  function openCourse(course, initialLesson = null) {
    const lesson = initialLesson || course.lessons?.[0] || { id: 'lesson-1', title: course.id === 'fotografia' ? 'Fundamentos da câmera' : 'Rotina e acolhimento' }
    const used = getLessonViews(lessonIdentity(course, lesson.id))
    if (used >= MAX_LESSON_VIEWS) { notify('Aula já visualizada duas vezes. O acesso está bloqueado neste demo.'); return }
    openerRef.current = document.activeElement; setSelectedLesson(lesson); setPlaybackViews(used); setSelectedCourse(course)
  }
  function selectLesson(course, lesson) {
    const used = getLessonViews(lessonIdentity(course, lesson.id))
    setSelectedLesson(lesson); setPlaybackViews(used)
    if (used >= MAX_LESSON_VIEWS) notify('Aula já visualizada duas vezes. O acesso está bloqueado neste demo.')
  }
  function startPlayback(course, lessonId) {
    const identity = lessonIdentity(course, lessonId)
    if (!canStartLesson(identity)) { notify('Aula já visualizada duas vezes. O acesso está bloqueado neste demo.'); setPlaybackViews(MAX_LESSON_VIEWS); return false }
    return true
  }
  function completePlayback(course, lessonId) {
    const identity = lessonIdentity(course, lessonId)
    const completed = completeLessonView(identity)
    setPlaybackViews(completed)
    if (completed === MAX_LESSON_VIEWS) {
      const lessons = Array.isArray(course.lessons) ? course.lessons : []
      const finishedCount = lessons.filter(lesson => getLessonViews(lessonIdentity(course, lesson.id)) >= MAX_LESSON_VIEWS).length
      const courseProgress = lessons.length ? Math.round((finishedCount / lessons.length) * 100) : 0
      const courseName = course.title || course.name || course.id
      const nextStudents = demoStudents.map(student => {
        if (student.email !== demoStudentId) return student
        const byCourse = { ...(student.courseProgress || {}), [courseName]: courseProgress }
        const enrolledValues = (student.courses || [student.course]).map(name => byCourse[name]).filter(value => Number.isFinite(Number(value)))
        return { ...student, courseProgress: byCourse, progress: enrolledValues.length ? Math.round(enrolledValues.reduce((sum, value) => sum + Number(value), 0) / enrolledValues.length) : courseProgress }
      })
      setDemoStudents(nextStudents)
      try { localStorage.setItem('moveonStudents', JSON.stringify(nextStudents)) }
      catch { notify('A conclusão foi registrada no limite local, mas o progresso não pôde ser salvo.') }
      notify('Aula concluída pela segunda vez; status Visualizado e progresso do curso atualizados neste demo.')
    }
  }
  function closeCourse() { setSelectedCourse(null) }
  function saveProfile(nextProfile) {
    const safeProfile = normalizeProfile(nextProfile)
    setProfile(safeProfile)
    localStorage.setItem('moveonProfile', JSON.stringify(safeProfile))
    localStorage.setItem(profileStorageKey, JSON.stringify(safeProfile))
    setSettingsOpen(false)
    notify('Perfil atualizado com sucesso.')
  }
  function closeSettings() { setSettingsOpen(false) }
  useEffect(() => () => clearTimeout(toastTimer.current), [])
  useEffect(() => {
    if (!selectedCourse && openerRef.current) openerRef.current.focus()
  }, [selectedCourse])
  useEffect(() => {
    if (!settingsOpen && settingsOpenerRef.current) settingsOpenerRef.current.focus()
  }, [settingsOpen])
  useEffect(() => {
    function updateMobile() { setIsMobile(window.innerWidth <= 980) }
    window.addEventListener('resize', updateMobile)
    return () => window.removeEventListener('resize', updateMobile)
  }, [])
  useEffect(() => {
    if (!isMobile) return
    if (menuOpen) sidebarRef.current?.querySelector('a, button')?.focus()
    function handleEscape(event) {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isMobile, menuOpen])
  const enrolledCourses = useMemo(() => studentCourses.filter(course => (demoStudent?.courses || [demoStudent?.course]).includes(course.title)).map(course => {
    const lessonList = Array.isArray(course.lessons) ? course.lessons : []
    const completedCount = lessonList.filter(lesson => getLessonViews(lessonIdentity(course, lesson.id)) >= MAX_LESSON_VIEWS).length
    const progress = lessonList.length ? Math.round((completedCount / lessonList.length) * 100) : 0
    return { ...course, progress, meta: `${lessonList.length} aulas` }
  }), [studentCourses, demoStudent, demoStudentId])
  const filtered = useMemo(() => enrolledCourses.filter(course => `${course.title} ${course.description}`.toLowerCase().includes(query.toLowerCase())), [query, enrolledCourses])
  const continueCourse = enrolledCourses.find(course => course.id === 'fotografia') || enrolledCourses[0] || null
  const continueLesson = continueCourse?.lessons.find(lesson => getLessonViews(lessonIdentity(continueCourse, lesson.id)) < MAX_LESSON_VIEWS) || continueCourse?.lessons[0] || null
  const totalLessons = enrolledCourses.reduce((total, course) => total + (course.lessons?.length || 0), 0)
  const completedLessons = enrolledCourses.reduce((total, course) => total + (course.lessons || []).filter(lesson => getLessonViews(lessonIdentity(course, lesson.id)) >= MAX_LESSON_VIEWS).length, 0)
  const overallProgress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0
  const materialCount = materialsForCourses(enrolledCourses).length
  const upcomingEvents = (() => {
    try {
      const stored = JSON.parse(localStorage.getItem('moveonAdminEvents') || '[]')
      const today = new Date()
      const todayFloor = new Date(today.getFullYear(), today.getMonth(), today.getDate())
      return getVisibleStudentEvents(stored, demoStudent, today).filter(event => new Date(event.year, event.month, event.day) >= todayFloor).slice(0, 3)
    } catch { return [] }
  })()
  const accessibilityClass = `${profile.highContrast ? 'high-contrast' : ''} font-${profile.fontSize} ${profile.reducedMotion ? 'reduce-motion' : ''}`
  return <div className={`app-shell ${accessibilityClass}`}>
    <aside ref={sidebarRef} id="student-navigation" className={`sidebar ${menuOpen ? 'open' : ''}`} inert={(isMobile && !menuOpen) || settingsOpen} aria-hidden={isMobile && !menuOpen ? 'true' : undefined}><a className="app-brand" href="#inicio" onClick={event => { event.preventDefault(); setStudentSection('home'); setMenuOpen(false) }}><img src={publicAssetUrl('assets/img/logo.png')} alt="MoveOn" /></a><nav aria-label="Navegação principal"><a className={`nav-item ${studentSection === 'home' ? 'active' : ''}`} href="#inicio" onClick={event => { event.preventDefault(); setStudentSection('home'); setMenuOpen(false) }}><span className="nav-icon"><MoveOnIcon name="home" /></span> Início</a><a className={`nav-item ${studentSection === 'classes' ? 'active' : ''}`} href="#aulas" onClick={event => { event.preventDefault(); setStudentSection('home'); setTimeout(() => document.getElementById('aulas')?.scrollIntoView(), 0); setMenuOpen(false) }}><span className="nav-icon"><MoveOnIcon name="play" /></span> Minhas aulas <b>{enrolledCourses.reduce((total, course) => total + (course.lessons?.length || 0), 0)}</b></a><a className={`nav-item ${studentSection === 'materials' ? 'active' : ''}`} href="#materiais" onClick={event => { event.preventDefault(); setStudentSection('materials'); setMenuOpen(false) }}><span className="nav-icon"><MoveOnIcon name="materials" /></span> Materiais</a><a className={`nav-item ${studentSection === 'agenda' ? 'active' : ''}`} href="#agenda" onClick={event => { event.preventDefault(); setStudentSection('agenda'); setMenuOpen(false) }}><span className="nav-icon"><MoveOnIcon name="calendar" /></span> Agenda</a><a className={`nav-item ${studentSection === 'support' ? 'active' : ''}`} href="#suporte" onClick={event => { event.preventDefault(); setStudentSection('support'); setMenuOpen(false) }}><span className="nav-icon"><MoveOnIcon name="help" /></span> Suporte</a></nav><div className="sidebar-bottom"><div className="help-card"><span>Precisa de ajuda?</span><b>Fale com a MoveOn</b><button type="button" onClick={() => setStudentSection('support')}><MoveOnIcon name="help" />Abrir suporte <MoveOnIcon name="arrowRight" size={16}/></button></div><button className="logout" type="button" onClick={onLogout}><MoveOnIcon name="logout" />Sair da plataforma</button></div></aside>
    <main className="dashboard" inert={settingsOpen}><header className="topbar"><button ref={menuButtonRef} className="mobile-menu" onClick={() => setMenuOpen(value => !value)} aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menuOpen} aria-controls="student-navigation"><MoveOnIcon name={menuOpen ? 'close' : 'menu'} /></button><div className="search"><span aria-hidden="true"><MoveOnIcon name="search" /></span><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar aula, módulo ou material" aria-label="Buscar aula, módulo ou material" /></div><div className="notification-wrap"><button className="notification" type="button" aria-label="Notificações" aria-expanded={notificationsOpen} aria-controls="student-notifications" onClick={() => { setNotificationsOpen(value => !value); setProfileMenuOpen(false) }}><MoveOnIcon name="bell" />{upcomingEvents.length > 0 && <span className="notification-count" aria-hidden="true">{upcomingEvents.length > 9 ? '9+' : upcomingEvents.length}</span>}</button>{notificationsOpen && <div className="notification-popover" id="student-notifications" role="region" aria-label="Notificações recentes"><h2>Notificações</h2>{upcomingEvents.length ? <ul>{upcomingEvents.map(event => <li key={event.id || event.title}><b>{event.title}</b><span>{new Date(event.year, event.month, event.day).toLocaleDateString('pt-BR')}</span></li>)}</ul> : <p>Sem eventos liberados para esta conta.</p>}<button type="button" className="notification-agenda-link" onClick={() => { setStudentSection('agenda'); setNotificationsOpen(false) }}><MoveOnIcon name="calendar" size={16}/>Abrir agenda</button></div>}</div><div className="profile-wrap"><button ref={settingsOpenerRef} className="profile" type="button" aria-label="Menu do perfil" aria-expanded={profileMenuOpen} aria-haspopup="menu" onClick={() => { setProfileMenuOpen(value => !value); setNotificationsOpen(false) }}><span className="avatar">{profile.photo ? <img src={profile.photo} alt="" /> : profile.name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()}</span><span className="profile-copy"><b>{profile.name}</b><small>Aluno MoveOn</small></span><MoveOnIcon name="chevron" className="profile-chevron" /></button>{profileMenuOpen && <div className="profile-menu" role="menu"><div className="profile-menu-head"><b>{profile.name}</b><span>{profile.email}</span></div><button role="menuitem" type="button" onClick={() => { setProfileMenuOpen(false); setSettingsOpen(true) }}><MoveOnIcon name="settings" />Configurações do perfil</button><button role="menuitem" type="button" onClick={() => { setProfileMenuOpen(false); setStudentSection('support') }}><MoveOnIcon name="help" />Ajuda e suporte</button><button role="menuitem" type="button" className="danger" onClick={onLogout}><MoveOnIcon name="logout" />Sair da plataforma</button></div>}</div></header>
      <div className="dashboard-content">{studentSection === 'home' ? <><section className="welcome" id="inicio"><div><h1>Fala, {profile.name.split(' ')[0]}. <em>Vamos continuar?</em></h1><p>Seu conteúdo fica aqui para você recuperar uma aula, revisar um módulo ou se preparar para o próximo encontro presencial.</p></div><div className="prototype-chip">Demonstração local · dados fictícios</div></section>
        <section className="continue-card"><div className="continue-media">{continueCourse?.image ? <img src={continueCourse.image} alt={continueCourse.title} /> : <div className="continue-empty">Nenhum curso matriculado</div>}<button className="play-button" type="button" disabled={!continueCourse || !continueLesson} onClick={() => continueCourse && continueLesson && openCourse(continueCourse, continueLesson)} aria-label="Continuar aula"><MoveOnIcon name="play" size={20}/></button></div><div className="continue-copy"><span className={`course-tag ${continueCourse?.tagClass || 'creative'}`}>{continueCourse?.title || 'Nenhum curso disponível'}</span><p className="micro">{continueCourse ? 'Próxima aula do seu curso' : 'Nenhuma matrícula ativa'}</p><h2>{continueLesson?.title || 'Nenhuma aula disponível'}</h2><p>{continueCourse?.title || 'Os cursos serão exibidos após a matrícula.'}</p><div className="progress"><span style={{ width: `${continueCourse?.progress || 0}%` }} /></div><div className="progress-copy"><b>{continueCourse?.progress || 0}% das aulas concluídas</b><span>{continueCourse?.meta || 'Sem aulas cadastradas'}</span></div><button className="primary-button" type="button" disabled={!continueCourse || !continueLesson} onClick={() => continueCourse && continueLesson && openCourse(continueCourse, continueLesson)}>Continuar aula <MoveOnIcon name="arrowRight"/></button></div></section>
        <section className="section-head" id="aulas"><div><p className="eyebrow">MEUS CURSOS</p><h2>O que você está aprendendo</h2></div><button className="outline-button" type="button" onClick={() => notify('Todos os cursos já estão visíveis nesta versão.')}><MoveOnIcon name="course" size={16}/>Ver todos os cursos</button></section>
        <div className="course-grid">{filtered.map(course => <article className="course-tile" key={course.id}><div className="course-image"><img src={course.image} alt={course.title} /><span className={course.progress > 0 ? 'status-live' : 'status-new'}>{course.progress > 0 ? 'Em andamento' : 'Não iniciado'}</span></div><div className="course-body"><div className="course-line"><span className={`course-tag ${course.tagClass}`}>{course.tag}</span><span>{course.meta}</span></div><h3>{course.title}</h3><p>{course.description}</p><div className="progress"><span style={{ width: `${course.progress}%` }} /></div><div className="course-actions"><button type="button" onClick={() => openCourse(course)}>Acessar curso <MoveOnIcon name="arrowRight" size={16}/></button><span>{course.progress}%</span></div></div></article>)}</div>
        <section className="dashboard-lower"><div className="activity-panel"><div className="section-head compact"><div><p className="eyebrow">AGENDA</p><h2>Próximos eventos</h2></div><button type="button" onClick={() => setStudentSection('agenda')}><MoveOnIcon name="calendar" size={16}/>Abrir agenda</button></div>{upcomingEvents.length ? <div className="timeline">{upcomingEvents.map(event => <article key={event.id}><div className="date"><b>{event.day}</b><span>{new Intl.DateTimeFormat('pt-BR',{month:'short'}).format(new Date(event.year,event.month,event.day)).replace('.','').toUpperCase()}</span></div><div><span className="course-tag creative">{event.recipientType === 'class' ? event.recipient : 'Pessoal'}</span><h3>{event.title}</h3><p>{event.time || 'Horário não informado'} · {event.expiresAt ? `Expira em ${new Date(`${event.expiresAt}T12:00:00`).toLocaleDateString('pt-BR')}` : 'Sem expiração informada'}</p></div><button type="button" onClick={() => setStudentSection('agenda')}>Abrir</button></article>)}</div> : <p className="timeline-empty">Nenhum próximo evento cadastrado.</p>}</div><aside className="progress-panel"><p className="eyebrow">DEMONSTRAÇÃO LOCAL</p><h2>Seu progresso</h2><div className="progress-ring" style={{'--progress':`${overallProgress}%`}}><div><b>{overallProgress}%</b><span>concluído</span></div></div><dl><div><dt>Aulas visualizadas</dt><dd>{completedLessons}</dd></div><div><dt>Atividades</dt><dd>Sem dados</dd></div><div><dt>Materiais disponíveis</dt><dd>{materialCount}</dd></div></dl><p className="encouragement">O progresso só avança após duas conclusões completas registradas neste navegador.</p></aside></section>
        <footer className="app-footer"><span>MoveOn · Plataforma de aprendizagem</span><span>Plataforma React oficial</span></footer></> : studentSection === 'materials' ? <MaterialsPage courses={enrolledCourses} /> : studentSection === 'agenda' ? <AgendaPage notify={notify} student={demoStudent} /> : <SupportPage notify={notify} profile={profile} />}
      </div>
    </main>
    {selectedCourse && <StudentLessonPlayer course={selectedCourse} studentId={demoStudentId} lessonId={selectedLesson.id} lessonTitle={selectedLesson.title} viewsUsed={playbackViews} onPlaybackStart={() => startPlayback(selectedCourse, selectedLesson.id)} onPlaybackComplete={() => completePlayback(selectedCourse, selectedLesson.id)} onSelectLesson={lesson => selectLesson(selectedCourse, lesson)} getViewCount={lesson => getLessonViews(lessonIdentity(selectedCourse, lesson.id))} onClose={closeCourse} notify={notify} />}
    {settingsOpen && <ProfileSettings profile={profile} onSave={saveProfile} onClose={closeSettings} />}
    <div className={`toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">{toast}</div>
  </div>
}

function AdminAgenda({ notify, students = DEMO_STUDENTS, courses = DEMO_COURSES }) {
  const [classes] = useState(() => {
    try { const value = JSON.parse(localStorage.getItem('moveonAdminClasses') || '[]'); return Array.isArray(value) ? value : [] }
    catch { return [] }
  })
  const studentId = student => String(student?.id ?? student?.email ?? student?.name ?? '')
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) })
  const [events, setEvents] = useState(() => {
    try { return JSON.parse(localStorage.getItem('moveonAdminEvents') || '[]') }
    catch { return [] }
  })
  const [selected, setSelected] = useState(null)
  const [day, setDay] = useState(() => new Date().getDate())
  const [draft, setDraft] = useState({ title: '', time: '19:00', recipientType: 'class', recipientId: classes[0]?.id || '', expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) })
  const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay()
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(month).replace(' de ', ' ').replace(/^./, value => value.toUpperCase())
  function openEvent(event = null, targetDay = day) {
    setDay(targetDay)
    const recipientType = event?.recipientType || 'class'
    const firstChoice = recipientType === 'class' ? classes[0]?.id : studentId(students[0])
    setDraft(event ? { ...event, recipientType, recipientId: event.recipientId || event.classId || event.recipientIds?.[0] || firstChoice || '', expiresAt: event.expiresAt || '' } : { title: '', time: '19:00', recipientType: 'class', recipientId: classes[0]?.id || '', expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) })
    setSelected(event || { id: '' })
  }
  function saveEvent(event) {
    event.preventDefault()
    if (!draft.title.trim()) return
    if (!draft.expiresAt || new Date(`${draft.expiresAt}T23:59:59`) < new Date(month.getFullYear(), month.getMonth(), day)) { notify('Defina uma expiração igual ou posterior à data do evento.'); return }
    const recipientClass = draft.recipientType === 'class' ? classes.find(item => item.id === draft.recipientId) : null
    const recipientStudent = draft.recipientType === 'student' ? students.find(item => studentId(item) === draft.recipientId) : null
    if (!recipientClass && !recipientStudent) { notify(draft.recipientType === 'class' ? 'Selecione uma turma cadastrada antes de salvar o evento.' : 'Selecione um aluno antes de salvar o evento.'); return }
    const recipientIds = recipientClass
      ? (recipientClass.studentIds || []).map(String).filter(id => students.some(student => studentId(student) === id))
      : [studentId(recipientStudent)]
    if (!recipientIds.length) { notify('A turma selecionada ainda não possui alunos vinculados.'); return }
    const courseName = recipientClass ? courses.find(course => course.id === recipientClass.courseId)?.name || courses.find(course => course.id === recipientClass.courseId)?.title || '' : ''
    const payload = { ...draft, id: selected?.id || crypto.randomUUID(), recipient: recipientClass ? recipientClass.name : recipientStudent.name, recipientId: draft.recipientId, recipientIds, studentIds: recipientIds, ...(recipientClass ? { classId: recipientClass.id, className: recipientClass.name, course: courseName } : {}), day, month: month.getMonth(), year: month.getFullYear(), date: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`, createdAt: selected?.createdAt || new Date().toISOString(), source: 'local-demo' }
    const next = selected?.id
      ? events.map(item => item.id === selected.id ? payload : item)
      : [...events, payload]
    setEvents(next)
    localStorage.setItem('moveonAdminEvents', JSON.stringify(next))
    setSelected(null)
    notify('Evento salvo neste navegador (modo demonstrativo).')
  }
  function removeEvent() {
    const next = events.filter(item => item.id !== selected.id)
    setEvents(next); localStorage.setItem('moveonAdminEvents', JSON.stringify(next)); setSelected(null)
    notify('Evento removido do calendário demonstrativo.')
  }
  return <section className="admin-section-page">
    <div className="admin-page-title"><div><p className="eyebrow">PLANEJAMENTO · DADOS LOCAIS</p><h2>Agenda acadêmica</h2><p>Crie eventos para uma turma ou para um aluno específico. Os dados ficam neste navegador.</p></div><button className="primary-button" type="button" onClick={() => openEvent(null, day)}><MoveOnIcon name="plus"/>Novo evento</button></div>
    <div className="admin-agenda-grid"><div className="admin-card admin-month"><div className="calendar-head"><button aria-label="Mês anterior" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><MoveOnIcon name="arrowLeft"/></button><h2>{monthLabel}</h2><button aria-label="Próximo mês" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><MoveOnIcon name="arrowRight"/></button></div><div className="calendar-grid"><b>DOM</b><b>SEG</b><b>TER</b><b>QUA</b><b>QUI</b><b>SEX</b><b>SÁB</b>{Array.from({ length: Math.ceil((firstWeekday + days) / 7) * 7 }, (_, i) => { const d = i - firstWeekday + 1; const hasEvent = events.some(item => item.day === d && (item.month === undefined || item.month === month.getMonth()) && (item.year === undefined || item.year === month.getFullYear())); return <button key={i} type="button" disabled={d < 1 || d > days} className={`${hasEvent ? 'has-event' : ''} ${day === d ? 'selected' : ''}`} onClick={() => { setDay(d); openEvent(null, d) }}>{d > 0 && d <= days ? d : ''}</button> })}</div><small className="demo-data-note">Calendário demonstrativo local</small></div>
    <div className="admin-card admin-day-list"><p className="eyebrow">{day} DE {monthLabel.toLocaleUpperCase('pt-BR')}</p><h2>Eventos do dia</h2>{events.filter(item => item.day === day && (item.month === undefined || item.month === month.getMonth()) && (item.year === undefined || item.year === month.getFullYear())).map(item => <article key={item.id}><span>{item.time}</span><div><b>{item.title}</b><small>{item.recipientType === 'class' ? `Turma: ${item.recipient}` : `Aluno: ${item.recipient}`}</small></div><button type="button" onClick={() => openEvent(item, day)}><MoveOnIcon name="edit" size={15}/>Editar</button></article>)}{!events.some(item => item.day === day && (item.month === undefined || item.month === month.getMonth()) && (item.year === undefined || item.year === month.getFullYear())) && <div className="admin-day-empty" role="status"><span><MoveOnIcon name="calendar" size={20}/></span><div><strong>Nenhum evento neste dia</strong><p>Selecione uma data ou crie um evento.</p></div></div>}<button className="outline-button" type="button" onClick={() => openEvent(null, day)}><MoveOnIcon name="plus"/>Adicionar neste dia</button></div></div>
    {selected && <div className="player-modal open"><div className="player-backdrop" onClick={() => setSelected(null)} /><section className="player-dialog admin-form-dialog" role="dialog" aria-modal="true" aria-labelledby="event-dialog-title"><button className="player-close" type="button" aria-label="Fechar" onClick={() => setSelected(null)}><MoveOnIcon name="close"/></button><p className="eyebrow">AGENDA DEMONSTRATIVA</p><h2 id="event-dialog-title">{selected.id ? 'Editar evento' : 'Novo evento'}</h2><form onSubmit={saveEvent}><label>Título<input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} required /></label><label>Horário<input type="time" value={draft.time} onChange={e => setDraft({ ...draft, time: e.target.value })} /></label><label>Destinatários<select aria-label="Destinatários" value={draft.recipientType} onChange={e => { const recipientType = e.target.value; setDraft({ ...draft, recipientType, recipientId: recipientType === 'class' ? classes[0]?.id || '' : studentId(students[0]) }) }}><option value="class">Turma</option><option value="student">Aluno específico</option></select></label><label>{draft.recipientType === 'class' ? 'Turma' : 'Aluno'}<select required value={draft.recipientId} onChange={e => setDraft({ ...draft, recipientId: e.target.value })}>{draft.recipientType === 'class' ? <>{!classes.length && <option value="">Nenhuma turma cadastrada</option>}{classes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</> : students.map(student => <option key={studentId(student)} value={studentId(student)}>{student.name || student.email}</option>)}</select></label><label>Expira em<input type="date" aria-label="Data de expiração" value={draft.expiresAt || ''} onChange={e => setDraft({ ...draft, expiresAt: e.target.value })} required /></label><footer><button className="primary-button" type="submit"><MoveOnIcon name="save"/>Salvar evento</button>{selected.id && <button className="text-button danger" type="button" onClick={removeEvent}><MoveOnIcon name="trash" size={15}/>Excluir evento</button>}</footer></form></section></div>}
  </section>
}

function AdminCourseManager({ notify, onCoursesChange = () => {} }) {
  const seed = [
    { id: 'fotografia', title: 'Fotografia', students: DEMO_STUDENTS.filter(student => (student.courses || [student.course]).includes('Fotografia')).length, image: publicAssetUrl('assets/img/fotografia.webp'), lessons: [{ id: 'lesson-1', title: 'Fundamentos da câmera', image: '', videoUrl: '', material: '', materials: [] }, { id: 'lesson-2', title: 'Direção e intensidade da luz', image: '', videoUrl: '', material: '', materials: [] }, { id: 'lesson-3', title: 'Exercício de composição', image: '', videoUrl: '', material: '', materials: [] }] },
    { id: 'veterinario', title: 'Auxiliar Veterinário', students: DEMO_STUDENTS.filter(student => (student.courses || [student.course]).includes('Auxiliar Veterinário')).length, image: publicAssetUrl('assets/img/auxiliar-veterinario.webp'), lessons: [{ id: 'lesson-1', title: 'Rotina e acolhimento', image: '', videoUrl: '', material: '', materials: [] }, { id: 'lesson-2', title: 'Sinais vitais', image: '', videoUrl: '', material: '', materials: [] }, { id: 'lesson-3', title: 'Prática de rotina clínica', image: '', videoUrl: '', material: '', materials: [] }] },
  ]
  const [courses, setCourses] = useState(() => { try { const saved = JSON.parse(localStorage.getItem('moveonCourses') || 'null'); return Array.isArray(saved) ? saved.filter(item => item.title !== 'Atendimento e Vendas') : seed } catch { return seed } })
  const [editing, setEditing] = useState(null)
  const [lessonCountInput, setLessonCountInput] = useState('')
  const [error, setError] = useState('')
  function start(course = null) {
    setError('')
    const source = course ? JSON.parse(JSON.stringify(course)) : { id: `local-${Date.now()}`, title: '', students: 0, image: '', lessons: [] }
    const lessons = Array.isArray(source.lessons) ? source.lessons : []
    if (!lessons.length) lessons.push({ id: 'lesson-1', title: 'Aula 1', image: '', videoUrl: '', material: '', materials: [] })
    setLessonCountInput(String(lessons.length || 1))
    setEditing({ ...source, lessonCount: lessons.length, lessons: lessons.map((lesson, index) => ({ ...lesson, id: lesson.id || `lesson-${index + 1}`, materials: Array.isArray(lesson.materials) ? lesson.materials : [] })) })
  }
  function resizeLessons(rawCount) {
    const count = Math.max(1, Math.min(50, Number(rawCount) || 1))
    setLessonCountInput(String(count))
    setEditing(current => {
      const lessons = [...current.lessons].slice(0, count)
      while (lessons.length < count) lessons.push({ id: `lesson-${lessons.length + 1}`, title: `Aula ${lessons.length + 1}`, image: '', videoUrl: '', material: '', materials: [] })
      return { ...current, lessonCount: count, lessons }
    })
  }
  function addLesson() {
    const index = editing.lessons.length
    setLessonCountInput(String(index + 1))
    setEditing(current => ({ ...current, lessons: [...current.lessons, { id: `lesson-${index + 1}`, title: `Aula ${index + 1}`, image: '', videoUrl: '', material: '', materials: [] }] }))
  }
  function removeLesson(index) {
    const nextCount = Math.max(1, editing.lessons.length - 1)
    setLessonCountInput(String(nextCount))
    setEditing(current => ({ ...current, lessons: current.lessons.filter((_, itemIndex) => itemIndex !== index) }))
  }
  async function setCoverFile(file) {
    if (!file) return
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 1024 * 1024) { setError('A capa deve ser PNG, JPG ou WebP de até 1 MB.'); return }
    try { const image = await fileAsDataUrl(file); setEditing(current => ({ ...current, image, coverName: file.name })); setError('') } catch { setError('Não foi possível ler a imagem de capa.') }
  }
  async function setLessonImageFile(index, file) {
    if (!file) return
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 1024 * 1024) { setError('A imagem da aula deve ser PNG, JPG ou WebP de até 1 MB.'); return }
    try { const image = await fileAsDataUrl(file); changeLesson(index, 'image', image); setError('') } catch { setError('Não foi possível ler a imagem da aula.') }
  }
  async function replaceLessonMaterials(index, fileList) {
    const files = Array.from(fileList || [])
    if (!files.length) return
    const allowed = /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|zip|txt)$/i
    if (files.some(file => !allowed.test(file.name) || file.size > 512 * 1024) || files.reduce((sum, file) => sum + file.size, 0) > 1536 * 1024) { setError('Anexe PDF, Office, ZIP ou TXT; até 512 KB por arquivo e 1,5 MB no total da aula.'); return }
    try {
      const materials = await Promise.all(files.map(async file => ({ name: file.name, type: file.type, size: file.size, dataUrl: await fileAsDataUrl(file) })))
      setEditing(current => ({ ...current, lessons: current.lessons.map((lesson, i) => i === index ? { ...lesson, materials } : lesson) }))
      setError('')
    } catch { setError('Não foi possível ler os anexos.') }
  }
  function removeLessonMaterial(index, materialIndex) {
    setEditing(current => ({ ...current, lessons: current.lessons.map((lesson, i) => i === index ? { ...lesson, materials: lesson.materials.filter((_, j) => j !== materialIndex) } : lesson) }))
  }
  function changeLesson(index, key, value) { setEditing(current => ({ ...current, lessons: current.lessons.map((lesson, i) => i === index ? { ...lesson, [key]: value } : lesson) })) }
  function save(event) {
    event.preventDefault()
    const urls = [editing.image, ...editing.lessons.flatMap(lesson => [lesson.image, lesson.videoUrl, lesson.material, ...(lesson.materials || []).map(material => material.dataUrl || material.url)])].filter(Boolean)
    if (urls.some(value => { if (value.startsWith('/assets/img/') || /^data:image\/(png|jpeg|webp);base64,/i.test(value) || /^data:application\/[\w.+-]+;base64,/i.test(value)) return false; try { return new URL(value).protocol !== 'https:' } catch { return true } })) { setError('Use links HTTPS válidos ou arquivos locais compatíveis para imagens, vídeos e materiais.'); return }
    if (!editing.title.trim()) { setError('Informe o nome do curso.'); return }
    const next = courses.some(item => item.id === editing.id) ? courses.map(item => item.id === editing.id ? editing : item) : [...courses, editing]
    setCourses(next); localStorage.setItem('moveonCourses', JSON.stringify(next)); onCoursesChange(next); setEditing(null); notify('Curso salvo localmente (modo demonstrativo).')
  }
  return <section className="admin-section-page"><div className="admin-page-title"><div><p className="eyebrow">CONTEÚDO ACADÊMICO · DADOS LOCAIS</p><h2>Cursos e aulas</h2><p>Gerencie cursos, imagens, links de vídeo e materiais nesta demonstração local.</p></div><button className="primary-button" type="button" onClick={() => start()}><MoveOnIcon name="plus"/>Criar curso</button></div><p className="demo-data-note">Dados salvos apenas neste navegador. Nenhum vídeo ou arquivo é enviado para um servidor.</p><div className="admin-course-grid">{courses.map(course => <article className="admin-course-card" key={course.id}><img src={course.image || publicAssetUrl('assets/img/fotografia.webp')} alt="" /><div><span className="admin-status active">Demonstração local</span><h3>{course.title}</h3><p>{course.students} alunos · {course.lessons.length} aulas</p><footer><button type="button" onClick={() => start(course)} aria-label={`Gerenciar curso ${course.title}`}><MoveOnIcon name="edit" size={16}/>Gerenciar curso</button></footer></div></article>)}</div>
    {editing && <div className="player-modal open"><div className="player-backdrop" onClick={() => setEditing(null)} /><section className="player-dialog admin-form-dialog course-editor" role="dialog" aria-modal="true" aria-labelledby="course-editor-title"><button className="player-close" type="button" aria-label="Fechar" onClick={() => setEditing(null)}><MoveOnIcon name="close"/></button><p className="eyebrow">EDITOR LOCAL · SEM BACKEND</p><h2 id="course-editor-title">{courses.some(item => item.id === editing.id) ? 'Editar curso' : 'Criar curso'}</h2><form onSubmit={save}><label>Nome do curso<input aria-label="Nome do curso" value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} required /></label><label>Número de aulas<input aria-label="Número de aulas" type="number" min="1" max="50" value={lessonCountInput} onChange={e => { const value = e.target.value; setLessonCountInput(value); if (value !== '' && Number(value) >= 1) resizeLessons(value) }} onBlur={() => { if (!lessonCountInput || Number(lessonCountInput) < 1) resizeLessons(1) }} required /></label><label>Imagem de capa (URL HTTPS)<input value={editing.image} onChange={e => setEditing({ ...editing, image: e.target.value })} placeholder="https://..." /></label><label>Arquivo de capa (PNG/JPG/WebP, até 1 MB)<input aria-label="Arquivo de capa" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setCoverFile(e.target.files?.[0])} /></label><div className="lesson-editor-list">{editing.lessons.map((lesson, i) => <fieldset key={i}><legend>Aula {i + 1}</legend><label>Título<input value={lesson.title} onChange={e => changeLesson(i, 'title', e.target.value)} /></label><label>Imagem da aula (URL HTTPS)<input value={lesson.image} onChange={e => changeLesson(i, 'image', e.target.value)} placeholder="https://..." /></label><label>Arquivo de imagem da aula (até 1 MB)<input aria-label={`Arquivo de imagem da aula ${i + 1}`} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setLessonImageFile(i, e.target.files?.[0])} /></label><label>Link do vídeo (URL HTTPS)<input value={lesson.videoUrl} onChange={e => changeLesson(i, 'videoUrl', e.target.value)} placeholder="Link aprovado do provedor" /></label><label>Material complementar (URL HTTPS)<input value={lesson.material} onChange={e => changeLesson(i, 'material', e.target.value)} placeholder="Substitua o link ou deixe vazio para remover" /></label><label>Anexos da aula (arquivos novos substituem os atuais; até 512 KB cada)<input aria-label={`Anexos da aula ${i + 1}`} type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt" onChange={e => { replaceLessonMaterials(i, e.target.files); e.target.value = '' }} /></label>{(lesson.materials || []).map((material, materialIndex) => <div className="lesson-material-row" key={`${material.name}-${materialIndex}`}><a href={material.dataUrl || material.url} download={material.name}>{material.name}</a><button type="button" aria-label={`Remover material ${material.name}`} onClick={() => removeLessonMaterial(i, materialIndex)}><MoveOnIcon name="trash" size={15}/>Remover material</button></div>)}<button className="text-button danger" type="button" onClick={() => removeLesson(i)} disabled={editing.lessons.length === 1}><MoveOnIcon name="trash" size={15}/>Remover aula/material</button></fieldset>)}</div><button className="outline-button" type="button" onClick={addLesson}><MoveOnIcon name="plus"/>Adicionar aula</button>{error && <p role="alert" className="login-error">{error}</p>}<footer><button className="primary-button" type="submit"><MoveOnIcon name="save"/>Salvar curso</button></footer></form></section></div>}
  </section>
}

function AdminPlaybackLimits({ students, notify }) {
  const [studentEmail, setStudentEmail] = useState(students[0]?.[4] || '')
  const [lessonId, setLessonId] = useState('lesson-1')
  const student = students.find(row => row[4] === studentEmail) || students[0]
  const courseId = student?.[1] === 'Fotografia' ? 'fotografia' : 'veterinario'
  const [courseRecords] = useState(() => { try { const value = JSON.parse(localStorage.getItem('moveonCourses') || '[]'); return Array.isArray(value) ? value : [] } catch { return [] } })
  const courseRecord = courseRecords.find(course => course.id === courseId)
  const lessonCount = courseRecord?.lessons?.length || 3
  const identity = { studentId: student?.[4] || '', courseId, lessonId }
  const [views, setViews] = useState(() => student ? getLessonViews(identity) : 0)
  useEffect(() => { setViews(student ? getLessonViews(identity) : 0) }, [studentEmail, lessonId])
  function reset() { setViews(resetLessonViews(identity)); notify(`Contador zerado para ${student?.[0]} · ${lessonId.replace('lesson-', 'Aula ')} (demonstração local).`) }
  return <section className="admin-card playback-limits"><div><p className="eyebrow">ACESSO ÀS AULAS · DADOS LOCAIS</p><h2>Limite de visualizações</h2><p>O limite local é de duas conclusões completas por aula; o backend deverá aplicar a regra de forma autoritativa.</p></div><div className="playback-controls"><label>Aluno<select aria-label="Aluno do contador" value={studentEmail} onChange={event => setStudentEmail(event.target.value)}>{students.map(([name, , , , email]) => <option value={email} key={email}>{name} — {email}</option>)}</select></label><label>Aula<select aria-label="Aula do contador" value={lessonId} onChange={event => setLessonId(event.target.value)}>{Array.from({ length: lessonCount }, (_, index) => <option key={index} value={`lesson-${index + 1}`}>{courseRecord?.lessons?.[index]?.title || `Aula ${index + 1}`}</option>)}</select></label><strong>{views} / {MAX_LESSON_VIEWS} visualizações</strong><button className="outline-button" type="button" onClick={reset}>Zerar visualizações</button></div></section>
}

function AdminClassList({ notify }) {
  const classes = DEMO_COURSES.map(course => ({ ...course, students: DEMO_STUDENTS.filter(student => student.course === course.name).length }))
  return <section className="admin-section-page"><div className="admin-page-title"><div><p className="eyebrow">ORGANIZAÇÃO ACADÊMICA · DADOS DE TESTE</p><h2>Gestão de turmas</h2><p>As matrículas listadas são sintéticas. Horários, professores e capacidade ainda dependem de dados oficiais.</p></div><button className="primary-button" type="button" onClick={() => notify('Cadastro real de turma será habilitado após integração do backend.')}>+ Nova turma</button></div><div className="class-grid">{classes.map((course, index) => <article className="class-card" key={course.name}><header><span>{index === 0 ? 'TURMA DEMO FOT' : 'TURMA DEMO VET'}</span><span className="admin-status warning">Dados sintéticos</span></header><h3>{course.name}</h3><dl><div><dt>Alunos no teste</dt><dd>{course.students}</dd></div><div><dt>Horários</dt><dd>Pendentes</dd></div><div><dt>Professor</dt><dd>Pendente</dd></div></dl><button type="button" onClick={() => notify(`Turma demonstrativa de ${course.name}: sem calendário ou professor oficial cadastrado.`)}>Ver turma →</button></article>)}</div></section>
}

function AdminSectionContent({ section, notify, students, courses = DEMO_COURSES, onStudentsChange = () => {}, onCoursesChange = () => {} }) {

  const [studentSearch, setStudentSearch] = useState('')
  const [courseFilter, setCourseFilter] = useState('Todos os cursos')
  const [statusFilter, setStatusFilter] = useState('Todos os status')
  const [reportCourse, setReportCourse] = useState('Todos os cursos')
  if (section === 'Alunos') return <AdminStudentManager students={students} courses={courses} onChange={onStudentsChange} notify={notify} />
  if (section === 'Turmas') return <AdminClassManager students={students} courses={courses} notify={notify} />
  if (section === 'Cursos e aulas') return <AdminCourseManager notify={notify} onCoursesChange={onCoursesChange} />
  if (section === 'Agenda') return <AdminAgenda notify={notify} students={students} courses={courses} />
  const filteredStudents = students.filter(([name, course, , status, email = '']) => (name.toLowerCase().includes(studentSearch.toLowerCase()) || email.toLowerCase().includes(studentSearch.toLowerCase())) && (courseFilter === 'Todos os cursos' || course === courseFilter) && (statusFilter === 'Todos os status' || status === statusFilter))
  const reportStudents = students.filter(([, course]) => reportCourse === 'Todos os cursos' || course === reportCourse)
  const reportActive = reportStudents.filter(([, , , status]) => status === 'Ativo').length
  const reportAverage = reportStudents.length ? Math.round(reportStudents.reduce((total, [, , progress]) => total + Number.parseInt(progress, 10), 0) / reportStudents.length) : 0
  if (section === 'Alunos') return <section className="admin-section-page"><div className="admin-page-title"><div><p className="eyebrow">CADASTROS E PROGRESSO</p><h2>Gestão de alunos</h2><p>Consulte matrículas, acompanhe o desempenho e gerencie o acesso dos estudantes.</p></div><button className="primary-button" type="button" onClick={() => notify('Formulário de cadastro de aluno aberto em modo demonstrativo.')}>+ Novo aluno</button></div><div className="admin-filterbar"><label><span>⌕</span><input aria-label="Buscar aluno" placeholder="Buscar por nome ou e-mail" value={studentSearch} onChange={event => setStudentSearch(event.target.value)} /></label><select aria-label="Filtrar curso" value={courseFilter} onChange={event => setCourseFilter(event.target.value)}><option>Todos os cursos</option><option>Fotografia</option><option>Auxiliar Veterinário</option></select><select aria-label="Filtrar status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option>Todos os status</option><option>Ativo</option><option>Atenção</option></select></div><div className="admin-card students-table"><div className="admin-card-head"><div><p className="eyebrow">{filteredStudents.length} REGISTROS FICTÍCIOS</p><h2>Alunos cadastrados</h2></div><button className="outline-button" type="button" onClick={() => notify('Lista de alunos preparada para exportação.')}>Exportar lista</button></div><div className="table-wrap"><table><thead><tr><th>Aluno</th><th>Curso</th><th>Progresso</th><th>Status</th><th>Ações</th></tr></thead><tbody>{filteredStudents.map(([name,course,progress,status,email]) => <tr key={name}><td><span className="student-initials">{name.split(' ').map(part => part[0]).slice(0,2).join('')}</span><div><b>{name}</b><small>{email}</small></div></td><td>{course}</td><td><div className="table-progress"><span style={{width:progress}} /></div><small>{progress}</small></td><td><span className={`admin-status ${status==='Ativo'?'active':'warning'}`}>{status}</span></td><td><button type="button" onClick={() => notify(`Cadastro de ${name} aberto.`)}>Gerenciar</button></td></tr>)} </tbody></table></div></div><AdminPlaybackLimits students={students} notify={notify} /></section>
  if (section === 'Cursos e aulas') return <AdminCourseManager notify={notify} onCoursesChange={onCoursesChange} />
  if (section === 'Turmas') return <AdminClassList notify={notify} />
  if (section === 'Turmas') return <section className="admin-section-page"><div className="admin-page-title"><div><p className="eyebrow">ORGANIZAÇÃO ACADÊMICA</p><h2>Gestão de turmas</h2><p>Acompanhe capacidade, horários, professores e desempenho de cada grupo.</p></div><button className="primary-button" type="button" onClick={() => notify('Formulário de nova turma aberto em modo demonstrativo.')}>+ Nova turma</button></div><div className="class-grid">{[['FOT-2026-N1','Fotografia','Terças · 19h','38 / 40 alunos','Prof. Rafael'],['VET-2026-N2','Auxiliar Veterinário','Quintas · 18h30','36 / 40 alunos','Profa. Camila'],['FOT-2026-S1','Fotografia','Sábados · 09h','28 / 35 alunos','Prof. Rafael']].map(([code,course,time,capacity,teacher])=><article className="class-card" key={code}><header><span>{code}</span><span className="admin-status active">Em andamento</span></header><h3>{course}</h3><p>{time}</p><dl><div><dt>Professor</dt><dd>{teacher}</dd></div><div><dt>Ocupação</dt><dd>{capacity}</dd></div><div><dt>Frequência média</dt><dd>87%</dd></div></dl><button type="button" onClick={() => notify(`Turma ${code} aberta para gestão.`)}>Abrir turma →</button></article>)}</div></section>
  if (section === 'Agenda') return <AdminAgenda notify={notify} students={students} courses={courses} />
  return <section className="admin-section-page"><div className="admin-page-title"><div><p className="eyebrow">ANÁLISE DE DESEMPENHO</p><h2>Relatórios e indicadores</h2><p>Compare períodos, identifique riscos e acompanhe os resultados da operação.</p></div><button className="primary-button" type="button" onClick={() => notify('Relatório consolidado preparado para exportação.')}>Exportar relatório</button></div><div className="report-filters"><span className="report-context">Histórico temporal ainda não disponível</span><select aria-label="Curso do relatório" value={reportCourse} onChange={event => setReportCourse(event.target.value)}><option>Todos os cursos</option><option>Fotografia</option><option>Auxiliar Veterinário</option></select></div><p className="report-context" role="status">Conjunto demonstrativo local · recorte: {reportCourse} · sem histórico real de acesso, presença ou frequência.</p><div className="metric-grid"><article><p>Alunos no recorte</p><b>{reportStudents.length}</b><small>Registros fictícios de teste</small></article><article><p>Progresso médio do recorte</p><b>{reportAverage}%</b><small>Calculado pelos cadastros do demo</small></article><article><p>Ativos no cadastro</p><b>{reportActive}</b><small>Não representa acesso recente</small></article><article><p>Inativos no cadastro</p><b>{reportStudents.length - reportActive}</b><small>Marcação do conjunto fictício</small></article></div><div className="admin-grid"><article className="admin-card"><div className="admin-card-head"><div><p className="eyebrow">EVOLUÇÃO</p><h2>Conclusão por mês</h2></div></div><div className="empty-state">Ainda não há séries temporais registradas. Os indicadores acima são apenas cadastros e progresso fictícios do teste.</div></article><article className="admin-card report-list"><p className="eyebrow">RELATÓRIOS RÁPIDOS</p><h2>Gerar análise</h2>{['Engajamento por turma','Alunos com baixa frequência','Atividades pendentes','Progresso por curso'].map(report=><button key={report} onClick={()=>notify(`${report}: relatório preparado.`)}>{report}<span>→</span></button>)}</article></div></section>
}

function AdminAccountMenu({ onLogout, notify }) {
  const [open, setOpen] = useState(false)
  const [dialog, setDialog] = useState('')
  const [profile, setProfile] = useState(() => { try { return JSON.parse(localStorage.getItem('moveonAdminProfile') || '{"name":"Lucas Augusto","photo":""}') } catch { return { name: 'Lucas Augusto', photo: '' } } })
  const [admins, setAdmins] = useState(() => { try { return JSON.parse(localStorage.getItem('moveonDemoAdmins') || '[]') } catch { return [] } })
  const [draft, setDraft] = useState({ name: '', email: '', password: '' })
  function saveProfile(event) { event.preventDefault(); localStorage.setItem('moveonAdminProfile', JSON.stringify(profile)); setDialog(''); notify('Perfil salvo neste navegador (demonstração).') }
  function choosePhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 1024 * 1024) { notify('Escolha uma imagem de até 1 MB.'); return }
    const reader = new FileReader(); reader.onload = () => setProfile(current => ({ ...current, photo: String(reader.result) })); reader.readAsDataURL(file)
  }
  function createAdmin(event) { event.preventDefault(); const next = [...admins, { name: draft.name.trim(), email: draft.email.trim().toLowerCase() }]; setAdmins(next); localStorage.setItem('moveonDemoAdmins', JSON.stringify(next)); setDraft({ name: '', email: '', password: '' }); setDialog(''); notify('Registro demonstrativo criado. Credenciais reais dependem do backend seguro.') }
  return <div className="admin-account"><button type="button" className="admin-avatar" aria-label="Menu da conta administrativa" aria-expanded={open} onClick={() => setOpen(value => !value)}>{profile.photo ? <img src={profile.photo} alt="" /> : profile.name.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()}</button>{open && <div className="profile-menu admin-profile-menu" role="menu"><b>{profile.name}</b><span>Administração MoveOn · modo local</span><button type="button" role="menuitem" onClick={() => { setOpen(false); setDialog('profile') }}><MoveOnIcon name="settings" />Configurações do perfil</button><button type="button" role="menuitem" onClick={() => { setOpen(false); setDialog('admin') }}><MoveOnIcon name="users" />Criar administrador</button><button type="button" role="menuitem" className="danger" onClick={onLogout}><MoveOnIcon name="logout" />Sair da plataforma</button></div>}{dialog && <div className="player-modal open"><div className="player-backdrop" onClick={() => setDialog('')} /><section className="player-dialog admin-form-dialog" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title"><button type="button" className="player-close" aria-label="Fechar" onClick={() => setDialog('')}><MoveOnIcon name="close"/></button><h2 id="account-dialog-title">{dialog === 'profile' ? 'Configurações do perfil' : 'Criar administrador'}</h2>{dialog === 'profile' ? <form onSubmit={saveProfile}><label>Nome<input value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} required /></label><label>Foto de perfil<input aria-label="Foto de perfil" type="file" accept="image/*" onChange={choosePhoto} /></label><small>A foto fica apenas neste navegador. Senhas não são armazenadas aqui.</small><button className="primary-button" type="submit"><MoveOnIcon name="save"/>Salvar perfil</button></form> : <form onSubmit={createAdmin}><label>Nome do administrador<input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} required /></label><label>E-mail<input type="email" value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} required /></label><label>Senha provisória<input type="password" autoComplete="new-password" value={draft.password} onChange={e => setDraft({ ...draft, password: e.target.value })} required minLength={12} /></label><small>A senha é usada somente para validar o formulário e não é salva. Conta real exige Auth/backend seguro. Registros locais: {admins.length}.</small><button className="primary-button" type="submit"><MoveOnIcon name="users"/>Registrar em modo demo</button></form>}</section></div>}</div>
}

function AdminDashboard({ onLogout }) {

  const [section, setSection] = useState('Visão geral')
  const [message, setMessage] = useState('')
  const messageTimer = useRef(null)
  const [studentRecords, setStudentRecords] = useState(() => {
    try { const stored = JSON.parse(localStorage.getItem('moveonStudents') || 'null'); return Array.isArray(stored) ? stored : DEMO_STUDENTS.map(student => ({ ...student, courses: [...student.courses], courseProgress: { ...student.courseProgress } })) }
    catch { return DEMO_STUDENTS.map(student => ({ ...student, courses: [...student.courses], courseProgress: { ...student.courseProgress } })) }
  })
  function updateStudents(next) { setStudentRecords(next); try { localStorage.setItem('moveonStudents', JSON.stringify(next)) } catch { inform('Não foi possível persistir os dados do demo neste navegador.') } }
  const students = studentRecords
  function updateCourses(next) { try { localStorage.setItem('moveonCourses', JSON.stringify(next)); setCourseVersion(value => value + 1); inform('Curso atualizado no armazenamento local de demonstração.') } catch { inform('Não foi possível persistir os cursos neste navegador.') } }
  const [courseVersion, setCourseVersion] = useState(0)
  const adminCourses = (() => { void courseVersion
    try {
      const stored = JSON.parse(localStorage.getItem('moveonCourses') || 'null')
      if (Array.isArray(stored) && stored.length) return stored.filter(course => (course.title || course.name) !== 'Atendimento e Vendas').map(course => ({ ...course, name: course.name || course.title }))
    } catch { /* fall through to seed */ }
    return [
      { ...DEMO_COURSES[0], title: 'Fotografia', lessons: [{ id: 'lesson-1', title: 'Fundamentos' }] },
      { ...DEMO_COURSES[1], title: 'Auxiliar Veterinário', lessons: [{ id: 'lesson-1', title: 'Rotina e acolhimento' }] },
    ]
  })()
  const counts = { activeStudents: students.filter(student => student.status === 'Ativo').length, publishedCourses: adminCourses.length }
  const averageProgress = students.length ? Math.round(students.reduce((total, student) => total + (Number(student.progress) || 0), 0) / students.length) : 0
  const courseStats = adminCourses.map(course => { const rows = students.filter(student => (student.courses || [student.course]).includes(course.name || course.title)); return { ...course, count: rows.length, average: rows.length ? Math.round(rows.reduce((sum, student) => sum + (Number(student.progress) || 0), 0) / rows.length) : 0 } })
  function inform(text) { setMessage(text); clearTimeout(messageTimer.current); messageTimer.current = setTimeout(() => setMessage(''), 2800) }
  function selectSection(item) { setSection(item); if (item !== 'Visão geral') inform(`${item}: módulo demonstrativo selecionado.`) }
  useEffect(() => () => clearTimeout(messageTimer.current), [])
  return <div className="admin-shell">
    <aside className="admin-sidebar"><div className="admin-brand"><img src={publicAssetUrl('assets/img/logo.png')} alt="MoveOn" /></div><p className="admin-nav-label">GESTÃO</p><nav>{[['Visão geral','chart'],['Alunos','users'],['Cursos e aulas','course'],['Turmas','group'],['Agenda','calendar']].map(([item, icon]) => <button type="button" className={section === item ? 'active' : ''} onClick={() => selectSection(item)} key={item}><MoveOnIcon name={icon} />{item}</button>)}</nav><div className="admin-sidebar-bottom"><button type="button" onClick={() => location.href = publicAssetUrl('')}><MoveOnIcon name="home" />Área do aluno</button><button type="button" className="logout" onClick={onLogout}><MoveOnIcon name="logout" />Sair da plataforma</button><span>MoveOn · Administração</span></div></aside>
    <main className="admin-main"><header className="admin-topbar"><div><p className="eyebrow">PAINEL ADMINISTRATIVO</p><h1>Gestão da plataforma</h1></div><label className="admin-mobile-select"><span>Seção</span><select value={section} onChange={event => selectSection(event.target.value)}>{['Visão geral','Alunos','Cursos e aulas','Turmas','Agenda'].map(item => <option key={item}>{item}</option>)}</select></label><div className="admin-actions"><AdminAccountMenu onLogout={onLogout} notify={inform} /></div></header>
      <div className="admin-content">{section === 'Visão geral' ? <AdminOverview students={students} courses={adminCourses.map(course => course.name || course.title)} notify={inform} /> : <AdminSectionContent section={section} notify={inform} students={students} courses={adminCourses} onStudentsChange={updateStudents} onCoursesChange={updateCourses} />}
      </div>
    </main><div className={`toast ${message ? 'show' : ''}`} role="status">{message}</div>
  </div>
}

export function App({ initialScreen }) {
  const requestedView = new URLSearchParams(window.location.search).get('view')
  const authenticated = sessionStorage.getItem('moveonDemo') === '1' || localStorage.getItem('moveonDemo') === '1'
  const role = sessionStorage.getItem('moveonRole') || localStorage.getItem('moveonRole')
  const adminAuthorized = authenticated && role === 'admin'
  const requestedScreen = requestedView === 'admin' ? (adminAuthorized ? 'admin' : null) : ['materials', 'agenda', 'support'].includes(requestedView) ? 'dashboard' : null
  const urlScreen = authenticated ? requestedScreen : null
  const initialSection = ['materials', 'agenda', 'support'].includes(requestedView) ? requestedView : 'home'
  const [screen, setScreen] = useState(initialScreen || urlScreen || (authenticated && requestedView !== 'admin' ? 'dashboard' : 'login'))
  function logout() { sessionStorage.removeItem('moveonDemo'); sessionStorage.removeItem('moveonRole'); sessionStorage.removeItem('moveonStudentId'); localStorage.removeItem('moveonDemo'); localStorage.removeItem('moveonRole'); localStorage.removeItem('moveonStudentId'); setScreen('login') }
  if (screen === 'admin') return <AdminDashboard onLogout={logout} />
  return screen === 'dashboard' ? <Dashboard onLogout={logout} initialSection={initialSection} /> : <Login adminMode={requestedView === 'admin'} onLogin={target => setScreen(target)} />
}
