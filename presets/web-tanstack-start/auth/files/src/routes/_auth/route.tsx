import { createFileRoute } from '@tanstack/react-router'
import { redirectSignedIn } from '@/features/auth'

export const Route = createFileRoute('/_auth')({
  // the session cookie belongs to the API: these pages render in the browser
  ssr: false,
  beforeLoad: ({ context }) => redirectSignedIn(context.queryClient),
})
