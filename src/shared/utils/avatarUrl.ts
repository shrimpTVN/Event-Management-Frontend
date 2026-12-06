const CLOUDINARY_UPLOAD_RE = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/
const CLOUDINARY_SIZE_SEGMENT_RE = /(?:^|,)(?:c|w|h)_/

/**
 * Inserts Cloudinary square thumbnail transforms for crisp small avatars.
 * Non-Cloudinary URLs and URLs that already contain size/crop transforms are returned unchanged.
 */
export function optimizeAvatarUrl(url?: string | null, size = 160): string | undefined {
  if (!url) return undefined
  const trimmed = url.trim()
  if (!trimmed) return undefined
  const match = trimmed.match(CLOUDINARY_UPLOAD_RE)
  if (!match) return trimmed
  const [, prefix, rest] = match
  const firstSegment = rest.split('/')[0] ?? ''
  if (CLOUDINARY_SIZE_SEGMENT_RE.test(firstSegment)) return trimmed
  return `${prefix}c_fill,w_${size},h_${size},q_auto,f_auto/${rest}`
}
