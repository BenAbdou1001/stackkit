import axios from 'axios'
import { env } from './env'
import { ApiError } from '../types/api-error'

// The one axios instance. Never call axios or fetch anywhere else: configure here, use everywhere.
export const apiClient = axios.create({
  baseURL: env.VITE_API_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (!axios.isAxiosError(error)) {
    throw error
  }
  const body: unknown = error.response?.data
  const message =
    typeof body === 'object' &&
    body !== null &&
    'message' in body &&
    typeof body.message === 'string'
      ? body.message
      : error.message
  throw new ApiError(error.response?.status ?? 0, message, body)
})
