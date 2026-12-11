import { describe, expect, it } from 'vitest'
import { getVideoEmbedUrl } from './videoEmbed.js'

describe('approved video provider links', () => {
  it('normalizes supported YouTube formats', () => {
    expect(getVideoEmbedUrl('https://youtu.be/abc123_XYZ')).toBe('https://www.youtube.com/embed/abc123_XYZ')
    expect(getVideoEmbedUrl('https://www.youtube.com/watch?v=abc123_XYZ&t=15')).toBe('https://www.youtube.com/embed/abc123_XYZ')
  })
  it('normalizes Vimeo public links and Drive preview links', () => {
    expect(getVideoEmbedUrl('https://vimeo.com/123456789')).toBe('https://player.vimeo.com/video/123456789')
    expect(getVideoEmbedUrl('https://drive.google.com/file/d/FILE_ID/view?usp=sharing')).toBe('https://drive.google.com/file/d/FILE_ID/preview')
  })
  it('rejects non-HTTPS, unknown providers, and malformed IDs', () => {
    expect(getVideoEmbedUrl('javascript:alert(1)')).toBeNull()
    expect(getVideoEmbedUrl('https://evil.example/video/123')).toBeNull()
    expect(getVideoEmbedUrl('https://youtube.com/watch?v=')).toBeNull()
  })
})
