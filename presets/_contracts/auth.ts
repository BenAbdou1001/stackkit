// Wire types of authentication, shared by the API and its clients.

/** @public */
export const AUTH_CLIENTS = ['web', 'mobile'] as const
/** @public */
export type AuthClient = (typeof AUTH_CLIENTS)[number]

/**
 * The signed-in user. Never carries a password hash or a Google id.
 * @public
 */
export interface MeDto {
  id: string
  email: string
  emailVerified: boolean
  displayName: string
  avatarUrl: string | null
  hasPassword: boolean
  hasGoogle: boolean
}

/**
 * Body of POST /v1/auth/register.
 * @public
 */
export interface AuthRegisterRequest {
  email: string
  /** 10–128 characters. */
  password: string
  /** 1–80 characters. */
  displayName: string
  client: AuthClient
}

/**
 * Body of POST /v1/auth/login.
 * @public
 */
export interface AuthLoginRequest {
  email: string
  password: string
  client: AuthClient
}

/**
 * Body of POST /v1/auth/refresh. Web reads the refresh cookie; mobile sends `refreshToken`.
 * @public
 */
export interface AuthRefreshRequest {
  client: AuthClient
  refreshToken?: string
}

/**
 * Body of POST /v1/auth/logout. Same transport as refresh.
 * @public
 */
export interface AuthLogoutRequest {
  client: AuthClient
  refreshToken?: string
}

/**
 * Body of POST /v1/auth/google/token: the Google ID token the mobile app obtained.
 * @public
 */
export interface AuthGoogleTokenRequest {
  idToken: string
}

/**
 * Body of POST /v1/auth/password/forgot. Always answered 202, whether the email exists or not.
 * @public
 */
export interface AuthForgotPasswordRequest {
  email: string
}

/**
 * Body of POST /v1/auth/password/reset. Answered like login: the user is signed in.
 * @public
 */
export interface AuthResetPasswordRequest {
  /** The `token` of the emailed link. */
  token: string
  /** 10–128 characters. */
  password: string
  client: AuthClient
}

/**
 * Body of PUT /v1/me/password. Answered like login: every session ends and this client gets a new one.
 * @public
 */
export interface AuthChangePasswordRequest {
  currentPassword: string
  /** 10–128 characters. */
  newPassword: string
  client: AuthClient
}

/**
 * Body of POST /v1/auth/email/verify. Answered 204.
 * @public
 */
export interface AuthVerifyEmailRequest {
  /** The `token` of the emailed link. */
  token: string
}

/**
 * Tokens returned in the body for the mobile client only.
 * @public
 */
export interface AuthTokensDto {
  accessToken: string
  refreshToken: string
}

/**
 * Answer of register, login and refresh. `tokens` is null for the web client (cookies carry them).
 * @public
 */
export interface AuthSessionResponse {
  user: MeDto
  tokens: AuthTokensDto | null
}
