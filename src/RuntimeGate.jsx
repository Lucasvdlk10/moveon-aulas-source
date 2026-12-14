import './RuntimeGate.css'

export function RuntimeGate({ mode }) {
  const title = mode === 'backend-pending' ? 'A integração está em preparação.' : 'A plataforma ainda não está publicada para acesso.'
  const detail = mode === 'backend-pending'
    ? 'A configuração do Supabase foi detectada, mas login, permissões e dados reais ainda não foram ativados. Nenhum acesso de demonstração será usado neste ambiente.'
    : 'Este ambiente está configurado para não iniciar a demonstração. Confira a configuração de produção antes de liberar o endereço.'
  return <main className="runtime-gate" role="status">
    <div className="runtime-gate-card">
      <img src={`${import.meta.env.BASE_URL}assets/img/logo.png`} alt="MoveOn" />
      <p className="runtime-gate-eyebrow">MOVEON · ACESSO SEGURO</p>
      <h1>{title}</h1>
      <p>{detail}</p>
      <small>Não use este ambiente para cadastrar ou inserir dados de alunos.</small>
    </div>
  </main>
}
