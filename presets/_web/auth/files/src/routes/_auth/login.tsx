import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { LoginPage, isLocalPath } from '@/features/auth'

// `next` is where the guard turned the visitor away; anything but a path on this site is dropped.
const loginSearch = z.object({
  next: z.string().refine(isLocalPath).optional().catch(undefined),
  error: z.literal('google').optional().catch(undefined),
  expired: z.literal([1, '1']).optional().catch(undefined),
})

export const Route = createFileRoute('/_auth/login')({
  validateSearch: loginSearch,
  component: LoginRoute,
})

function LoginRoute() {
  const { next, error, expired } = Route.useSearch()
  return (
    <LoginPage
      next={next}
      googleFailed={error === 'google'}
      expired={expired !== undefined}
    />
  )
}
