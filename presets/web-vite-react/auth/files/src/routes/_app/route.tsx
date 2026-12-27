import { createFileRoute } from '@tanstack/react-router'
import { requireSession } from '@/features/auth'

export const Route = createFileRoute('/_app')({
  beforeLoad: ({ context, location }) => requireSession(context.queryClient, location.href),
})
