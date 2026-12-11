const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com'])

function safeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' ? url : null
  } catch { return null }
}

function vimeoId(url) {
  const host = url.hostname.toLowerCase()
  const parts = url.pathname.split('/').filter(Boolean)
  const id = host === 'player.vimeo.com' && parts[0] === 'video' ? parts[1] : parts[0]
  return /^\d{6,12}$/.test(id || '') ? id : null
}

function vimeoEmbed(url, id) {
  const embed = new URL(`https://player.vimeo.com/video/${id}`)
  const hash = url.searchParams.get('h') || (url.hostname !== 'player.vimeo.com' && /^[a-f\d]{6,20}$/i.test(url.pathname.split('/').filter(Boolean)[1] || '') ? url.pathname.split('/').filter(Boolean)[1] : '')
  if (hash) embed.searchParams.set('h', hash)
  return embed.toString()
}

function isYoutube(url) {
  const host = url.hostname.toLowerCase()
  if (!YOUTUBE_HOSTS.has(host)) return false
  if (host.includes('youtu.be')) return /^\/[\w-]{6,20}\/?$/.test(url.pathname)
  return url.searchParams.has('v') || /^\/(?:embed|shorts|live)\/[\w-]{6,20}/.test(url.pathname)
}

function isDrive(url) {
  return url.hostname.toLowerCase() === 'drive.google.com' && /^\/file\/d\/[\w-]{5,100}\/(?:view|preview)\/?$/.test(url.pathname)
}

export function classifyRestrictedVideo(value) {
  const url = safeHttpUrl(value)
  if (!url) return { provider: 'unsupported', eligible: false, previewUrl: null, embedUrl: null, directUrl: null }
  const host = url.hostname.toLowerCase()
  const id = (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') ? vimeoId(url) : null
  if (id) return { provider: 'vimeo', eligible: true, previewUrl: url.toString(), embedUrl: vimeoEmbed(url, id), directUrl: null }
  if (/\.mp4$/i.test(url.pathname)) return { provider: 'direct', eligible: true, previewUrl: url.toString(), embedUrl: null, directUrl: url.toString() }
  if (isYoutube(url)) return { provider: 'youtube', eligible: false, previewUrl: url.toString(), embedUrl: null, directUrl: null }
  if (isDrive(url)) return { provider: 'drive', eligible: false, previewUrl: url.toString(), embedUrl: null, directUrl: null }
  return { provider: 'unsupported', eligible: false, previewUrl: null, embedUrl: null, directUrl: null }
}
