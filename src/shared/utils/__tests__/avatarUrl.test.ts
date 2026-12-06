import { describe, expect, it } from 'vitest'
import { optimizeAvatarUrl } from '../avatarUrl'

describe('optimizeAvatarUrl', () => {
  it('injects Cloudinary fill/resize/quality transforms for raw upload URLs', () => {
    expect(
      optimizeAvatarUrl(
        'https://res.cloudinary.com/depaiphq0/image/upload/v1796600784/ctu-event/seed-demo/avatars/avatar_01.jpg',
        160
      )
    ).toBe(
      'https://res.cloudinary.com/depaiphq0/image/upload/c_fill,w_160,h_160,q_auto,f_auto/v1796600784/ctu-event/seed-demo/avatars/avatar_01.jpg'
    )
  })

  it('keeps URLs unchanged if they already contain Cloudinary resize/crop transforms', () => {
    const alreadyTransformed =
      'https://res.cloudinary.com/depaiphq0/image/upload/c_fill,w_80,h_80/v1796600784/avatar_01.jpg'
    expect(optimizeAvatarUrl(alreadyTransformed, 160)).toBe(alreadyTransformed)
  })

  it('passes through non-Cloudinary URLs and handles empty values', () => {
    expect(optimizeAvatarUrl(undefined)).toBeUndefined()
    expect(optimizeAvatarUrl(null)).toBeUndefined()
    expect(optimizeAvatarUrl('   ')).toBeUndefined()
    expect(optimizeAvatarUrl('https://example.com/avatar.png')).toBe(
      'https://example.com/avatar.png'
    )
  })
})
