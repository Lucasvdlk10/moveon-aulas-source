export function getVideoEmbedUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  let url
  try { url = new URL(value.trim()) } catch { return null }
  if (url.protocol !== 'https:') return null
  const host = url.hostname.toLowerCase().replace(/^www\./, '')

  if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
    let id = ''
    if (url.pathname === '/watch') id = url.searchParams.get('v') || ''
    else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,20})/)?.[1] || ''
    return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null
  }
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0] || ''
    return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube.com/embed/${id}` : null
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const parts = url.pathname.split('/').filter(Boolean)
    const id = host === 'player.vimeo.com' ? parts[1] : parts[0]
    if (!/^\d{6,12}$/.test(id || '')) return null
    const embed = new URL(`https://player.vimeo.com/video/${id}`)
    const hash = parts.length > 1 && host === 'vimeo.com' && /^[a-f\d]{6,20}$/i.test(parts[1]) ? parts[1] : url.searchParams.get('h')
    if (hash) embed.searchParams.set('h', hash)
    return embed.toString()
  }

  if (host === 'drive.google.com') {
    const id = url.pathname.match(/^\/file\/d\/([\w-]{5,100})\/(?:view|preview)$/)?.[1]
    return id ? `https://drive.google.com/file/d/${id}/preview` : null
  }
  return null
}
