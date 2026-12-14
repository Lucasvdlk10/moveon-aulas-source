import { useCallback, useEffect, useRef, useState } from 'react'
import { classifyRestrictedVideo } from './restrictedVideo.js'
import './RestrictedLessonPlayer.css'
import MoveOnIcon from './MoveOnIcon.jsx'

const VIMEO_SDK_URL = 'https://player.vimeo.com/api/player.js'

function loadVimeoSdk() {
  if (window.Vimeo?.Player) return Promise.resolve(window.Vimeo)
  if (window.__moveOnVimeoSdkPromise) return window.__moveOnVimeoSdkPromise
  window.__moveOnVimeoSdkPromise = new Promise((resolve, reject) => {
    let script = document.querySelector(`script[src="${VIMEO_SDK_URL}"]`)
    const cleanup = () => { script?.removeEventListener('load', onLoad); script?.removeEventListener('error', onError) }
    const onLoad = () => { cleanup(); window.Vimeo?.Player ? resolve(window.Vimeo) : reject(new Error('Vimeo SDK unavailable')) }
    const onError = () => { cleanup(); window.__moveOnVimeoSdkPromise = null; reject(new Error('Unable to load Vimeo SDK')) }
    if (!script) {
      script = document.createElement('script')
      script.src = VIMEO_SDK_URL
      script.async = true
      document.head.appendChild(script)
    }
    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', onError, { once: true })
    if (window.Vimeo?.Player) onLoad()
  })
  return window.__moveOnVimeoSdkPromise
}

function formatTime(seconds = 0) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const value = Math.floor(seconds)
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`
}

function VimeoPlayer({ video, onComplete, onStart }) {
  const frameRef = useRef(null)
  const playerRef = useRef(null)
  const reachedRef = useRef(0)
  const completedRef = useRef(false)
  const onCompleteRef = useRef(onComplete)
  const onStartRef = useRef(onStart)
  const [state, setState] = useState({ isPlaying: false, seconds: 0, duration: 0, error: '' })
  onCompleteRef.current = onComplete
  onStartRef.current = onStart

  useEffect(() => {
    let active = true
    let player
    loadVimeoSdk().then(({ Player }) => {
      if (!active || !frameRef.current) return
      player = new Player(frameRef.current, {
        url: video.embedUrl,
        controls: false,
        keyboard: false,
        skipping_forward: false,
        progress_bar: false,
        title: false,
        byline: false,
        portrait: false,
      })
      playerRef.current = player
      player.on('play', () => {
        if (completedRef.current) { completedRef.current = false; reachedRef.current = 0; setState(value => ({ ...value, seconds: 0 })) }
        setState(value => ({ ...value, isPlaying: true, error: '' }))
      })
      player.on('pause', () => setState(value => ({ ...value, isPlaying: false })))
      player.on('timeupdate', ({ seconds = 0, duration = 0 }) => {
        if (!Number.isFinite(seconds) || !Number.isFinite(duration)) return
        if (seconds > reachedRef.current) reachedRef.current = seconds
        setState(value => ({ ...value, seconds, duration }))
      })
      player.on('seeked', async ({ seconds = 0 }) => {
        if (Math.abs(seconds - reachedRef.current) > 1) {
          try { await player.setCurrentTime(reachedRef.current) } catch { /* player may have closed */ }
        }
      })
      player.on('ended', async () => {
        try {
          const [duration, currentTime] = await Promise.all([player.getDuration(), player.getCurrentTime()])
          if (!completedRef.current && duration > 0 && currentTime >= duration - 0.75) {
            completedRef.current = true
            setState(value => ({ ...value, isPlaying: false, seconds: duration, duration }))
            await onCompleteRef.current?.()
          }
        } catch { /* an unconfirmed end must not count */ }
      })
      player.ready().catch(() => setState(value => ({ ...value, error: 'O player Vimeo não pôde ser inicializado.' })))
    }).catch(() => { if (active) setState(value => ({ ...value, error: 'Não foi possível carregar o player Vimeo. Verifique a conexão e tente novamente.' })) })
    return () => { active = false; playerRef.current = null; player?.destroy().catch(() => {}) }
  }, [video.embedUrl])

  async function togglePlayback() {
    const player = playerRef.current
    if (!player) return
    if (state.isPlaying) { await player.pause().catch(() => {}); return }
    if (await onStartRef.current?.() === false) return
    await player.play().catch(() => setState(value => ({ ...value, error: 'Não foi possível iniciar este vídeo.' })))
  }

  const percent = state.duration > 0 ? Math.min(100, (state.seconds / state.duration) * 100) : 0
  return <div className="rlp-vimeo-shell">
    <div ref={frameRef} className="rlp-vimeo-frame" aria-label="Vídeo da aula" />
    <div className="rlp-control-bar">
      <button type="button" aria-label={state.isPlaying ? 'Pausar aula' : 'Reproduzir aula'} onClick={togglePlayback}>{state.isPlaying ? <MoveOnIcon name="pause" size={16}/> : <MoveOnIcon name="play" size={16}/>}</button>
      <div className="rlp-progress" role="progressbar" aria-label="Progresso da aula" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(percent)}><span style={{ width: `${percent}%` }} /></div>
      <span className="rlp-time">{formatTime(state.seconds)} / {formatTime(state.duration)}</span>
    </div>
    {state.error && <p className="rlp-error" role="alert">{state.error}</p>}
  </div>
}

function DirectPlayer({ video, onComplete, onStart }) {
  const ref = useRef(null)
  const reached = useRef(0)
  const completed = useRef(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState('')

  const handleSeeking = () => {
    const element = ref.current
    if (!element) return
    if (completed.current && element.currentTime < 1) {
      completed.current = false
      reached.current = 0
      setProgress(0)
      return
    }
    if (Math.abs(element.currentTime - reached.current) > 0.75) element.currentTime = reached.current
  }
  const handleTimeUpdate = () => {
    const element = ref.current
    if (!element) return
    if (element.currentTime > reached.current) reached.current = element.currentTime
    if (Number.isFinite(element.duration) && element.duration > 0) {
      setDuration(element.duration)
      setProgress(Math.min(100, (element.currentTime / element.duration) * 100))
    }
  }
  const handlePlay = () => {
    if (completed.current) { completed.current = false; reached.current = 0; setProgress(0) }
    setIsPlaying(true)
    setError('')
  }
  const handlePause = () => setIsPlaying(false)
  const handleEnded = async () => {
    const element = ref.current
    if (element && !completed.current && element.duration > 0 && element.currentTime >= element.duration - 0.25) {
      completed.current = true
      setIsPlaying(false)
      setProgress(100)
      await onComplete?.()
    }
  }
  async function togglePlayback() {
    const element = ref.current
    if (!element) return
    if (!element.paused) { element.pause(); return }
    if (await onStart?.() === false) return
    try { await element.play() } catch { setError('Não foi possível iniciar este vídeo neste navegador.') }
  }

  return <div className="rlp-direct-shell">
    <video ref={ref} className="rlp-direct-video" aria-label="Vídeo da aula" src={video.directUrl} controls={false} controlsList="noplaybackrate nodownload" disablePictureInPicture onSeeking={handleSeeking} onTimeUpdate={handleTimeUpdate} onPlay={handlePlay} onPause={handlePause} onEnded={handleEnded} playsInline>
      Seu navegador não reproduz este vídeo.
    </video>
    <div className="rlp-control-bar">
      <button type="button" aria-label={isPlaying ? 'Pausar aula' : 'Reproduzir aula'} onClick={togglePlayback}>{isPlaying ? <MoveOnIcon name="pause" size={16}/> : <MoveOnIcon name="play" size={16}/>}</button>
      <div className="rlp-progress" role="progressbar" aria-label="Progresso da aula" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(progress)}><span style={{ width: `${progress}%` }} /></div>
      <span className="rlp-time">{formatTime(ref.current?.currentTime || 0)} / {formatTime(duration)}</span>
    </div>
    {error && <p className="rlp-error" role="alert">{error}</p>}
  </div>
}

export default function RestrictedLessonPlayer({ videoUrl, viewsUsed = 0, onStart = () => true, onComplete = () => {}, className = '', serverEnforced = false }) {
  const video = classifyRestrictedVideo(videoUrl)
  const used = Math.min(2, Math.max(0, Number.isFinite(Number(viewsUsed)) ? Number(viewsUsed) : 0))
  const locked = used >= 2
  const onStartRef = useRef(onStart)
  const onCompleteRef = useRef(onComplete)
  onStartRef.current = onStart
  onCompleteRef.current = onComplete
  const startCallback = useCallback(() => onStartRef.current?.(), [])
  const completionCallback = useCallback(() => onCompleteRef.current?.(), [])

  return <section className={`restricted-lesson-player ${className}`.trim()} aria-label="Restricted lesson player">
    <div className="rlp-header"><strong>Vídeo da aula</strong><span>Visualizações disponíveis: {2 - used}/2</span></div>
    {locked ? <p className="rlp-message" role="status"><MoveOnIcon name="lock" size={18}/><span>Limite de duas visualizações completas atingido.</span></p> : video.eligible ? (
      video.provider === 'vimeo' ? <VimeoPlayer video={video} onComplete={completionCallback} onStart={startCallback} /> : <DirectPlayer video={video} onComplete={completionCallback} onStart={startCallback} />
    ) : <div className="rlp-message" role="status"><span className="rlp-message-icon"><MoveOnIcon name={!videoUrl ? 'play' : 'info'} size={22}/></span>
      <p>{!videoUrl ? 'O vídeo desta aula ainda não foi configurado.' : video.provider === 'youtube' ? 'YouTube não permite aplicar esta regra sem alterar a experiência padrão do player.' : video.provider === 'drive' ? 'Google Drive não permite verificar uma conclusão integral com segurança.' : 'Este formato de vídeo não é compatível com a regra de conclusão restrita.'}</p>
      {video.previewUrl && <a href={video.previewUrl} target="_blank" rel="noopener noreferrer">Abrir prévia do vídeo</a>}
    </div>}
    {!serverEnforced && <small className="rlp-demo-note">Demonstração visual: o limite não é aplicado nem validado no servidor.</small>}
  </section>
}
