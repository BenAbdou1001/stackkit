import axios from 'axios'
import type { AxiosError } from 'axios'
import { ApiError } from '../types/api-error'
import { env } from './env'
import { tokenStore } from './secure-store'

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Set on the one retry after a refresh, so a second 401 is not refreshed again. */
    _retried?: boolean
  }
}

// The one axios instance. Never call axios or fetch anywhere else; only features/<feature>/api/service.ts uses it.
export const apiClient = axios.create({
  baseURL: env.EXPO_PUBLIC_API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15_000,
})

apiClient.interceptors.request.use(async (config) => {
  const token = await tokenStore.access()
  if (token && !config.url?.startsWith('/v1/auth/')) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

let pending: Promise<void> | null = null

async function renew(): Promise<void> {
  const refreshToken = await tokenStore.refresh()
  if (!refreshToken) {
    throw new ApiError(401, 'Not signed in')
  }
  try {
    const response = await apiClient.post<{
      data: { tokens: { accessToken: string; refreshToken: string } }
    }>('/v1/auth/refresh', { client: 'mobile', refreshToken })
    await tokenStore.save(response.data.data.tokens)
  } catch (error) {
    // only a refusal ends the session: being offline must not sign anyone out
    if (error instanceof ApiError && error.status === 401) {
      await tokenStore.clear()
    }
    throw error
  }
}

/** Concurrent 401s await the same refresh: a rotated token must be used once. */
function refresh(): Promise<void> {
  pending ??= renew().finally(() => {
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
    throw toApiError(error)
  }
  return apiClient.request({ ...config, _retried: true })
})
