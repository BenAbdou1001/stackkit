import axios from 'axios'
import type { AxiosError } from 'axios'
import { env } from './env'
import { ApiError } from '../types/api-error'

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Set on the one retry after a refresh, so a second 401 is not refreshed again. */
    _retried?: boolean
    /** A failed refresh is the answer ("not signed in"), not a reason to leave the page. */
    quietAuth?: boolean
  }
}

const CSRF_COOKIE = '{{name}}_csrf'
const SAFE_METHODS = new Set(['get', 'head', 'options'])
const LOGIN_EXPIRED = '/login?expired=1'

// The one axios instance. Never call axios or fetch anywhere else: configure here, use everywhere.
export const apiClient = axios.create({
  baseURL: env.VITE_API_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

function csrfToken(): string | undefined {
  if (typeof document === 'undefined') {
    return undefined
  }
  return document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith(`${CSRF_COOKIE}=`))
    ?.slice(CSRF_COOKIE.length + 1)
}

apiClient.interceptors.request.use((config) => {
  const csrf = csrfToken()
  if (csrf && !SAFE_METHODS.has(config.method?.toLowerCase() ?? 'get')) {
    config.headers.set('x-csrf-token', csrf)
  }
  return config
})

let pending: Promise<unknown> | null = null

/** Concurrent 401s await the same refresh. */
function refresh(): Promise<unknown> {
  pending ??= apiClient
    .post('/v1/auth/refresh', { client: 'web' })
    .finally(() => {
      pending = null
    })
  return pending
}

function toApiError(error: AxiosError): ApiError {
  const body: unknown = error.response?.data
  const message =
    typeof body === 'object' &&
    body !== null &&
    'message' in body &&
    typeof body.message === 'string'
      ? body.message
      : error.message
  return new ApiError(error.response?.status ?? 0, message, body)
}

apiClient.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError(error)) {
    throw error
  }
  const config = error.config
  if (
    error.response?.status !== 401 ||
    !config ||
    config._retried ||
    config.url?.startsWith('/v1/auth/')
  ) {
    throw toApiError(error)
  }
  try {
    await refresh()
  } catch {
    if (!config.quietAuth && typeof window !== 'undefined') {
      window.location.assign(LOGIN_EXPIRED)
    }
    throw toApiError(error)
  }
  return apiClient.request({ ...config, _retried: true })
})
