import { describe, expect, it } from 'vitest'
import { classifyRestrictedVideo } from './restrictedVideo.js'

describe('classifyRestrictedVideo', () => {
  it('allows eligible Vimeo URLs and extracts player video path', () => {
    expect(classifyRestrictedVideo('https://vimeo.com/123456789')).toMatchObject({ provider: 'vimeo', eligible: true, embedUrl: 'https://player.vimeo.com/video/123456789' })
    expect(classifyRestrictedVideo('https://player.vimeo.com/video/123456789?h=abc123')).toMatchObject({ provider: 'vimeo', eligible: true })
  })
  it('allows direct mp4 only from safe HTTPS URL', () => {
    expect(classifyRestrictedVideo('https://cdn.example/video.mp4')).toMatchObject({ provider: 'direct', eligible: true })
    expect(classifyRestrictedVideo('http://cdn.example/video.mp4').eligible).toBe(false)
  })
  it('marks YouTube and Drive ineligible and retains safe preview links', () => {
    expect(classifyRestrictedVideo('https://youtu.be/abc123_XYZ')).toMatchObject({ provider: 'youtube', eligible: false, previewUrl: 'https://youtu.be/abc123_XYZ' })
    expect(classifyRestrictedVideo('https://drive.google.com/file/d/FILE_ID/view')).toMatchObject({ provider: 'drive', eligible: false, previewUrl: 'https://drive.google.com/file/d/FILE_ID/view' })
  })
  it('rejects unknown, malformed, and unsafe links', () => {
    for (const url of ['', 'javascript:alert(1)', 'https://evil.example/x', 'https://vimeo.com/not-a-video', 'https://drive.google.com.evil.com/file/d/FILE_ID/view']) {
      expect(classifyRestrictedVideo(url).eligible).toBe(false)
    }
  })
})
