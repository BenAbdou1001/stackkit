import { useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  AuthChangePasswordRequest,
  AuthLoginRequest,
  AuthRegisterRequest,
  AuthSessionResponse,
} from '{{contracts}}'
import { tokenStore } from '@/shared/lib/secure-store'
import { authKeys } from './keys'
import { authService } from './service'

// The answer carries the tokens and the user: keep the first, show the second.
function useSessionMutation<Values>(
  call: (values: Values) => Promise<AuthSessionResponse | null>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (values: Values) => {
      const session = await call(values)
      if (session?.tokens) {
        await tokenStore.save(session.tokens)
      }
      return session
    },
    onSuccess: (session) => {
      if (session) {
        queryClient.setQueryData(authKeys.me, session.user)
      }
    },
  })
}

export const useLogin = () =>
  useSessionMutation((values: Omit<AuthLoginRequest, 'client'>) =>
    authService.login({ ...values, client: 'mobile' }),
  )

export const useRegister = () =>
  useSessionMutation((values: Omit<AuthRegisterRequest, 'client'>) =>
    authService.register({ ...values, client: 'mobile' }),
  )

/** `getIdToken` answers `null` when the person closes the Google sheet. */
export const useGoogleLogin = () =>
  useSessionMutation(async (getIdToken: () => Promise<string | null>) => {
    const idToken = await getIdToken()
    return idToken ? authService.google(idToken) : null
  })

export const useResetPassword = (token: string) =>
  useSessionMutation((password: string) =>
    authService.resetPassword({ password, token, client: 'mobile' }),
  )

export const useChangePassword = () =>
  useSessionMutation((values: Omit<AuthChangePasswordRequest, 'client'>) =>
    authService.changePassword({ ...values, client: 'mobile' }),
  )

export const useForgotPassword = () =>
  useMutation({ mutationFn: authService.forgotPassword })

export const useVerifyEmail = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (token: string) => authService.verifyEmail({ token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.me }),
  })
}

export const useLogout = () =>
  useMutation({
    mutationFn: async () => {
      const refreshToken = (await tokenStore.refresh()) ?? undefined
      // signing out must work offline: the tokens leave the device whatever the API says
      await authService
        .logout({ client: 'mobile', refreshToken })
        .catch(() => undefined)
      await tokenStore.clear()
    },
  })
