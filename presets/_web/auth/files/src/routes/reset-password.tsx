import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { ResetPasswordPage } from '@/features/auth'

const search = z.object({
  token: z.string().min(1).optional().catch(undefined),
})

export const Route = createFileRoute('/reset-password')({
  validateSearch: search,
  component: TokenRoute,
})

function TokenRoute() {
  const { token } = Route.useSearch()
  return <ResetPasswordPage token={token} />
}
