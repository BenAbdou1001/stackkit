import { createFileRoute } from '@tanstack/react-router'
import { requireSession } from '@/features/auth'

export const Route = createFileRoute('/_app')({
  // the session cookie belongs to the API: these pages render in the browser
  ssr: false,
  beforeLoad: ({ context, location }) => requireSession(context.queryClient, location.href),
})
