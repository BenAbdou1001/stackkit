import { createFileRoute } from '@tanstack/react-router'
import { redirectSignedIn } from '@/features/auth'

export const Route = createFileRoute('/_auth')({
  beforeLoad: ({ context }) => redirectSignedIn(context.queryClient),
})
