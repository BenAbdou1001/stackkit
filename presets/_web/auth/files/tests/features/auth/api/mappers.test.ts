import { describe, expect, it } from 'vitest'
import { isTokenInvalid, toFormFailure } from '@/features/auth/api/mappers'
import { ApiError } from '@/shared/types'

const failure = (statusCodeKey: string, metadata?: object) =>
  new ApiError(400, 'From the API', { statusCodeKey, metadata })

describe('auth mappers', () => {
  it('shows the minutes left when throttled, else the API message', () => {
    expect(
      toFormFailure(failure('tooManyAttempts', { retryAfterSeconds: 90 }))
        .message,
    ).toBe('Too many attempts. Try again in 2 min.')
    expect(toFormFailure(failure('emailTaken')).message).toBe('From the API')
    expect(toFormFailure(new Error('x')).message).toContain('went wrong')
  })

  it('recognises a dead emailed link', () => {
    expect(isTokenInvalid(failure('tokenInvalid'))).toBe(true)
    expect(isTokenInvalid(null)).toBe(false)
  })
})
