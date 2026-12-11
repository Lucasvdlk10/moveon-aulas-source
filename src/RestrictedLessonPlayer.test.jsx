import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RestrictedLessonPlayer from './RestrictedLessonPlayer.jsx'

afterEach(() => { vi.restoreAllMocks(); delete window.Vimeo; delete window.__moveOnVimeoSdkPromise })

describe('RestrictedLessonPlayer', () => {
  it('does not expose a scrub bar and provides custom play/pause controls for a direct mp4', async () => {
    const user = userEvent.setup()
    const onStart = vi.fn(() => true)
    render(<RestrictedLessonPlayer videoUrl="https://cdn.example/aula.mp4" viewsUsed={0} onStart={onStart} />)
    const video = screen.getByLabelText('Vídeo da aula')
    expect(video).not.toHaveAttribute('controls')
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reproduzir aula' }).querySelector('svg[data-icon="play"]')).toBeInTheDocument()
    const play = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(video, 'play', { configurable: true, value: play })
    await user.click(screen.getByRole('button', { name: 'Reproduzir aula' }))
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(play).toHaveBeenCalledTimes(1)
    fireEvent.play(video)
    expect(screen.getByRole('button', { name: 'Pausar aula' }).querySelector('svg[data-icon="pause"]')).toBeInTheDocument()
  })

  it('counts only confirmed full endings and allows two separate complete plays', () => {
    const onComplete = vi.fn()
    render(<RestrictedLessonPlayer videoUrl="https://cdn.example/aula.mp4" viewsUsed={0} onStart={() => true} onComplete={onComplete} />)
    const video = screen.getByLabelText('Vídeo da aula')
    Object.defineProperty(video, 'duration', { configurable: true, value: 20 })
    Object.defineProperty(video, 'currentTime', { configurable: true, writable: true, value: 0 })
    fireEvent.play(video)
    video.currentTime = 20
    fireEvent.ended(video)
    expect(onComplete).toHaveBeenCalledTimes(1)
    fireEvent.play(video)
    video.currentTime = 20
    fireEvent.ended(video)
    expect(onComplete).toHaveBeenCalledTimes(2)
  })

  it('locks at two completed views and does not render an eligible player', () => {
    render(<RestrictedLessonPlayer videoUrl="https://cdn.example/aula.mp4" viewsUsed={2} />)
    expect(screen.getByText(/limite de duas visualizações/i)).toBeInTheDocument()
    expect(screen.queryByLabelText('Vídeo da aula')).not.toBeInTheDocument()
  })

  it('does not alter YouTube playback and offers a safe preview link instead', () => {
    render(<RestrictedLessonPlayer videoUrl="https://youtu.be/abc123_XYZ" />)
    expect(screen.getByRole('link', { name: 'Abrir prévia do vídeo' })).toHaveAttribute('href', 'https://youtu.be/abc123_XYZ')
    expect(screen.queryByTitle(/aula/i)).not.toBeInTheDocument()
  })

  it('uses Vimeo SDK custom controls and allows exactly two confirmed ended events', async () => {
    const user = userEvent.setup()
    const handlers = {}
    let playerInstance
    class FakeVimeoPlayer {
      constructor(_target, options) { this.options = options; playerInstance = this }
      on(name, callback) { handlers[name] = callback }
      ready() { return Promise.resolve() }
      play() { handlers.play?.(); return Promise.resolve() }
      pause() { handlers.pause?.(); return Promise.resolve() }
      getDuration() { return Promise.resolve(12) }
      getCurrentTime() { return Promise.resolve(12) }
      setCurrentTime() { return Promise.resolve() }
      destroy() { return Promise.resolve() }
    }
    window.Vimeo = { Player: FakeVimeoPlayer }
    const onStart = vi.fn(() => true)
    const onComplete = vi.fn()
    render(<RestrictedLessonPlayer videoUrl="https://vimeo.com/123456" viewsUsed={0} onStart={onStart} onComplete={onComplete} />)
    await waitFor(() => expect(playerInstance).toBeTruthy())
    expect(playerInstance.options).toMatchObject({ controls: false, keyboard: false, skipping_forward: false, progress_bar: false })
    await user.click(screen.getByRole('button', { name: 'Reproduzir aula' }))
    await act(async () => { await handlers.ended() })
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onComplete).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Reproduzir aula' }))
    await act(async () => { await handlers.ended() })
    expect(onStart).toHaveBeenCalledTimes(2)
    expect(onComplete).toHaveBeenCalledTimes(2)
  })
  it('shows a branded icon in the placeholder when no lesson video is configured', () => {
    render(<RestrictedLessonPlayer videoUrl="" />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('O vídeo desta aula ainda não foi configurado.')
    expect(status.querySelector('svg')).not.toBeNull()
  })
})
