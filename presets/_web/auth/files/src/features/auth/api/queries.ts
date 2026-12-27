import { queryOptions, useQuery } from '@tanstack/react-query'
import { authKeys } from './keys'
import { authService } from './service'

// `null` is a real answer: nobody is signed in. Sign-in seeds the same key (see mutations.ts).
export const meQueryOptions = () =>
  queryOptions({
    queryKey: authKeys.me,
    queryFn: () => authService.me(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  })

export const useMe = () => useQuery(meQueryOptions())
