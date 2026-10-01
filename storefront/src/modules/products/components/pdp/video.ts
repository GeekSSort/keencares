export type ProductVideo = { url: string; title?: string }
export type ParsedVideo = {
  kind: "youtube" | "facebook" | "file"
  url: string
  title?: string
  embed: string
  thumb: string | null
  vertical: boolean
}

/** Turns a YouTube / Shorts / Facebook / .mp4 link into something we can embed. */
export function parseVideo(v: ProductVideo): ParsedVideo | null {
  const url = (v?.url || "").trim()
  if (!url) return null
  const yt =
    url.match(/youtube\.com\/shorts\/([\w-]{6,})/) ||
    url.match(/[?&]v=([\w-]{6,})/) ||
    url.match(/youtu\.be\/([\w-]{6,})/) ||
    url.match(/youtube\.com\/embed\/([\w-]{6,})/)
  if (yt) {
    const id = yt[1]
    return {
      kind: "youtube",
      url,
      title: v.title,
      embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      vertical: url.includes("/shorts/"),
    }
  }
  if (/facebook\.com|fb\.watch/.test(url)) {
    return {
      kind: "facebook",
      url,
      title: v.title,
      embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&autoplay=true&show_text=false`,
      thumb: null,
      vertical: /reel/.test(url),
    }
  }
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) {
    return { kind: "file", url, title: v.title, embed: url, thumb: null, vertical: false }
  }
  return null
}

export const productVideos = (metadata: Record<string, unknown> | null | undefined) =>
  (Array.isArray(metadata?.kc_videos) ? (metadata!.kc_videos as ProductVideo[]) : [])
    .map(parseVideo)
    .filter((v): v is ParsedVideo => !!v)
