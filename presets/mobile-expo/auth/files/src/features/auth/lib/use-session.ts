import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { tokenStore } from '@/shared/lib/secure-store'
import { authKeys } from '../api/keys'
import { useMe } from '../api/queries'

/** Who is signed in, for the root navigator. Dropping the tokens anywhere signs the screens out. */
export function useSession() {
  const queryClient = useQueryClient()
  const me = useMe()

  useEffect(
    () =>
      tokenStore.onCleared(() => {
        queryClient.removeQueries({
          predicate: (query) => query.queryKey[0] !== authKeys.all[0],
        })
        queryClient.setQueryData(authKeys.me, null)
      }),
    [queryClient],
  )

  return {
    user: me.data ?? null,
    isPending: me.isPending,
    isError: me.isError,
    retry: () => void me.refetch(),
  }
}
