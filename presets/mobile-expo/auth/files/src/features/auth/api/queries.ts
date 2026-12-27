import { queryOptions, useQuery } from '@tanstack/react-query'
import { tokenStore } from '@/shared/lib/secure-store'
import { authKeys } from './keys'
import { authService } from './service'

// `null` is a real answer: nobody is signed in. Without a stored token the API is not asked.
export const meQueryOptions = () =>
  queryOptions({
    queryKey: authKeys.me,
    queryFn: async () =>
      (await tokenStore.refresh()) ? authService.me() : null,
    staleTime: 5 * 60 * 1000,
  })

export const useMe = () => useQuery(meQueryOptions())
