import { describe, expect, it } from 'vitest'
import { isLocalPath } from '@/features/auth/lib/next-path'

describe('isLocalPath', () => {
  it('refuses targets that leave the site', () => {
    expect(isLocalPath('/account')).toBe(true)
    for (const target of ['//evil.example', '/\\evil.example', 'https://x.io']) {
      expect(isLocalPath(target)).toBe(false)
    }
  })
})
