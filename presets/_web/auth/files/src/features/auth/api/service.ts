import type {
  AuthChangePasswordRequest,
  AuthForgotPasswordRequest,
  AuthLoginRequest,
  AuthLogoutRequest,
  AuthRegisterRequest,
  AuthResetPasswordRequest,
  AuthSessionResponse,
  AuthVerifyEmailRequest,
  MeDto,
} from '{{contracts}}'
import { apiClient } from '@/shared/lib/api-client'
import { ApiError } from '@/shared/types'

type Envelope<Data> = { data: Data }

export const authService = {
  login: (body: AuthLoginRequest) =>
    apiClient
      .post<Envelope<AuthSessionResponse>>('/v1/auth/login', body)
      .then((res) => res.data.data),
  register: (body: AuthRegisterRequest) =>
    apiClient
      .post<Envelope<AuthSessionResponse>>('/v1/auth/register', body)
      .then((res) => res.data.data),
  forgotPassword: (body: AuthForgotPasswordRequest) =>
    apiClient.post('/v1/auth/password/forgot', body).then(() => undefined),
  resetPassword: (body: AuthResetPasswordRequest) =>
    apiClient
      .post<Envelope<AuthSessionResponse>>('/v1/auth/password/reset', body)
      .then((res) => res.data.data),
  changePassword: (body: AuthChangePasswordRequest) =>
    apiClient
      .put<Envelope<AuthSessionResponse>>('/v1/me/password', body)
      .then((res) => res.data.data),
  verifyEmail: (body: AuthVerifyEmailRequest) =>
    apiClient.post('/v1/auth/email/verify', body).then(() => undefined),
  logout: (body: AuthLogoutRequest) =>
    apiClient.post('/v1/auth/logout', body).then(() => undefined),
  /** The signed-in user, or `null` when there is no session. */
  me: () =>
    apiClient
      .get<Envelope<MeDto>>('/v1/me', { quietAuth: true })
      .then((res) => res.data.data)
      .catch((error: unknown) => {
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 404)
        ) {
          return null
        }
        throw error
      }),
}
