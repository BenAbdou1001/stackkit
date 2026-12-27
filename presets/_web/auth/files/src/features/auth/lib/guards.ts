import type { QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'
import { meQueryOptions } from '../api/queries'

// A guard is navigation only: the API is what protects the data.

/** Signed-out visitors go to sign-in and come back to `href`. */
export async function requireSession(
  queryClient: QueryClient,
  href: string,
): Promise<void> {
  const user = await queryClient.ensureQueryData(meQueryOptions())
  if (!user) {
    throw redirect({ to: '/login', search: { next: href } })
  }
}

/** Sign-in and sign-up pages: a signed-in user goes to the account. A failed lookup never blocks them. */
export async function redirectSignedIn(
  queryClient: QueryClient,
): Promise<void> {
  const user = await queryClient
    .ensureQueryData(meQueryOptions())
    .catch(() => null)
  if (user) {
    throw redirect({ to: '/account' })
  }
}
