import { ApiError } from '@/shared/types'
import type { FormFailure } from '../types'

interface ErrorBody {
  statusCodeKey?: string
  metadata?: { retryAfterSeconds?: number }
}

const bodyOf = (error: unknown): ErrorBody =>
  error instanceof ApiError && typeof error.body === 'object' && error.body
    ? (error.body as ErrorBody)
    : {}

/** The emailed link is unknown, expired or already used. */
export const isTokenInvalid = (error: unknown): boolean =>
  bodyOf(error).statusCodeKey === 'tokenInvalid'

/** The API error as the message to show. */
export function toFormFailure(error: unknown): FormFailure {
  const { statusCodeKey, metadata } = bodyOf(error)
  if (statusCodeKey === 'tooManyAttempts') {
    const seconds = metadata?.retryAfterSeconds ?? 60
    const minutes = Math.max(1, Math.ceil(seconds / 60))
    return { message: `Too many attempts. Try again in ${minutes} min.` }
  }
  return {
    message:
      error instanceof ApiError
        ? error.message
        : 'Something went wrong. Try again.',
  }
}
