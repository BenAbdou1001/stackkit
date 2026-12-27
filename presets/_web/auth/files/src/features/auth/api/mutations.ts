import { useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  AuthChangePasswordRequest,
  AuthLoginRequest,
  AuthRegisterRequest,
  AuthSessionResponse,
} from '{{contracts}}'
import { authKeys } from './keys'
import { authService } from './service'

// The answer already carries the signed-in user, so `me` is filled from it instead of fetched again.
function useSessionMutation<Values>(
  call: (values: Values) => Promise<AuthSessionResponse>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: call,
    onSuccess: ({ user }) => queryClient.setQueryData(authKeys.me, user),
  })
}

export const useLogin = () =>
  useSessionMutation((values: Omit<AuthLoginRequest, 'client'>) =>
    authService.login({ ...values, client: 'web' }),
  )

export const useRegister = () =>
  useSessionMutation((values: Omit<AuthRegisterRequest, 'client'>) =>
    authService.register({ ...values, client: 'web' }),
  )

export const useResetPassword = (token: string) =>
  useSessionMutation((password: string) =>
    authService.resetPassword({ password, token, client: 'web' }),
  )

export const useChangePassword = () =>
  useSessionMutation((values: Omit<AuthChangePasswordRequest, 'client'>) =>
    authService.changePassword({ ...values, client: 'web' }),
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

export const useLogout = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => authService.logout({ client: 'web' }),
    // Empty the cache: no page may show the old user's data again.
    onSuccess: () => queryClient.clear(),
  })
}
