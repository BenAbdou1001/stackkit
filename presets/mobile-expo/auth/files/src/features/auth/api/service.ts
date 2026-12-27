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

const session = (url: string, body: object) =>
  apiClient
    .post<Envelope<AuthSessionResponse>>(url, body)
    .then((res) => res.data.data)

export const authService = {
  login: (body: AuthLoginRequest) => session('/v1/auth/login', body),
  register: (body: AuthRegisterRequest) => session('/v1/auth/register', body),
  google: (idToken: string) => session('/v1/auth/google/token', { idToken }),
  resetPassword: (body: AuthResetPasswordRequest) =>
    session('/v1/auth/password/reset', body),
  forgotPassword: (body: AuthForgotPasswordRequest) =>
    apiClient.post('/v1/auth/password/forgot', body).then(() => undefined),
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
      .get<Envelope<MeDto>>('/v1/me')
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
