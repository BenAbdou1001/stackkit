import { Button } from '@/shared/components/ui/button'
import { env } from '@/shared/lib/env'

// A real link: the API starts the redirect.
export function GoogleButton() {
  return (
    <Button asChild variant="outline" className="w-full">
      <a href={`${env.VITE_API_URL}/v1/auth/google`}>Continue with Google</a>
    </Button>
  )
}
