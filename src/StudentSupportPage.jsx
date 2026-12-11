import { useMemo, useState } from 'react'
import MoveOnIcon from './MoveOnIcon.jsx'
import { postMoveOnSupportRequest, resolveOfficialWhatsAppUrl } from './moveonSupport.js'

const HELP_TOPICS = [
  { id: 'classes', icon: 'play', title: 'Aulas e conteúdos', description: 'Abrir cursos, escolher aulas e retomar de onde parou.', terms: /aula|conteúdo|conteudo|vídeo|video|módulo|modulo|atividade/i, guidance: 'No menu, abra Minhas aulas, escolha um curso matriculado e selecione uma aula. O progresso do protótipo é local; a reprodução e a regra de conclusão dependem do vídeo configurado para a aula.' },
  { id: 'access', icon: 'user', title: 'Acesso e conta', description: 'Orientações sobre login, perfil e dados de acesso.', terms: /acesso|senha|login|conta|perfil/i, guidance: 'Confira o e-mail cadastrado e o status da matrícula. As opções de perfil ficam no cartão com seu nome. Recuperação de senha só estará disponível quando a autenticação segura estiver conectada.' },
  { id: 'materials', icon: 'materials', title: 'Materiais', description: 'Encontrar e baixar arquivos anexados às aulas.', terms: /material|download|pdf|arquivo/i, guidance: 'Abra Materiais no menu e filtre pelo curso matriculado. A biblioteca mostra somente arquivos anexados às aulas; se estiver vazia, a secretaria ainda não disponibilizou arquivos para seus cursos.' },
]

export default function StudentSupportPage({ notify = () => {}, profile = {} }) {
  const [query, setQuery] = useState('')
  const [activeGuide, setActiveGuide] = useState('')
  const [name, setName] = useState(profile.name || '')
  const [email, setEmail] = useState(profile.email || '')
  const [subject, setSubject] = useState('Acesso à plataforma')
  const [priority, setPriority] = useState('Normal')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const whatsappUrl = resolveOfficialWhatsAppUrl()
  const visibleTopics = useMemo(() => {
    const value = query.trim()
    return value ? HELP_TOPICS.filter(topic => topic.terms.test(value) || `${topic.title} ${topic.description}`.toLowerCase().includes(value.toLowerCase())) : HELP_TOPICS
  }, [query])

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setStatus('')
    try {
      const result = await postMoveOnSupportRequest({ name: name.trim(), email: email.trim(), subject, priority, description: description.trim(), source: 'moveon-student-support' })
      if (result.status === 'not-configured') {
        setStatus('A solicitação não foi enviada: integração da secretaria não configurada.')
        return
      }
      setStatus('Solicitação enviada à equipe MoveOn.')
      setDescription('')
      notify('Solicitação enviada à equipe MoveOn.')
    } catch {
      setStatus('Não foi possível enviar agora. Tente novamente mais tarde ou use um canal oficial configurado.')
    } finally {
      setSubmitting(false)
    }
  }

  return <section className="feature-page student-support-page">
    <header className="support-hero">
      <p className="eyebrow">CENTRAL DE SUPORTE</p><h1>Como podemos ajudar?</h1>
      <p>Orientações para aulas, acesso à conta e materiais dos cursos.</p>
      <label><span aria-hidden="true"><MoveOnIcon name="help" /></span><input aria-label="Buscar na central de ajuda" placeholder="Buscar por aula, acesso ou material" value={query} onChange={event => setQuery(event.target.value)} /></label>
      {query && <p className="support-search-result" role="status">{visibleTopics.length ? `${visibleTopics.length} orientação(ões) encontrada(s).` : 'Nenhuma orientação encontrada. Use o formulário abaixo.'}</p>}
    </header>
    <div className="support-grid">
      {visibleTopics.map(topic => <article key={topic.id}><span className="support-topic-icon"><MoveOnIcon name={topic.icon} size={22} /></span><h2>{topic.title}</h2><p>{topic.description}</p><button type="button" aria-expanded={activeGuide === topic.id} onClick={() => setActiveGuide(activeGuide === topic.id ? '' : topic.id)}>{activeGuide===topic.id?'Ocultar orientação':'Ver orientações'} <MoveOnIcon name="arrowRight"/></button></article>)}
    </div>
    {activeGuide && <section className="support-guidance" aria-live="polite"><h3>{HELP_TOPICS.find(topic => topic.id === activeGuide)?.title}</h3><p>{HELP_TOPICS.find(topic => topic.id === activeGuide)?.guidance}</p></section>}
    <div className="support-lower">
      <form className="support-form" onSubmit={submit}>
        <p className="eyebrow">FALE COM A EQUIPE</p><h2>Enviar uma solicitação</h2>
        <div className="form-grid">
          <label>Nome<input autoComplete="name" value={name} onChange={event => setName(event.target.value)} required /></label>
          <label>E-mail para retorno<input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /></label>
          <label>Assunto<select value={subject} onChange={event => setSubject(event.target.value)}><option>Acesso à plataforma</option><option>Aulas e conteúdos</option><option>Materiais</option><option>Atividades e prazos</option><option>Outro</option></select></label>
          <label>Prioridade<select value={priority} onChange={event => setPriority(event.target.value)}><option>Normal</option><option>Urgente</option></select></label>
        </div>
        <label>Descreva sua dúvida<textarea value={description} onChange={event => setDescription(event.target.value)} required placeholder="Conte o que aconteceu e, se possível, informe o curso ou aula." /></label>
        <button className="primary-button" type="submit" aria-label="Enviar solicitação" disabled={submitting}>{submitting ? 'Enviando…' : <>Enviar solicitação <MoveOnIcon name="arrowRight" size={16}/></>}</button>
        {status && <p className="support-feedback" role="status" aria-live="polite">{status}</p>}
        <small className="support-local-note">O formulário só transmite dados quando a MoveOn configurar um endpoint seguro. Esta demonstração não guarda a mensagem localmente.</small>
      </form>
      <aside className="support-contact"><p className="eyebrow">ATENDIMENTO OFICIAL</p><h2>Fale com a secretaria</h2>
        <div className="support-contact-channel"><b>WhatsApp MoveOn</b>{whatsappUrl ? <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MoveOnIcon name="whatsapp" /> Abrir WhatsApp oficial</a> : <><span>Número oficial ainda não informado.</span><button type="button" disabled aria-label="WhatsApp oficial pendente"><MoveOnIcon name="whatsapp" /> Contato pendente</button></>}</div>
        <p className="support-contact-pending">Telefone e endereço da secretaria ainda não foram informados.</p>
      </aside>
    </div>
  </section>
}
