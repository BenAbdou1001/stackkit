import { Link } from '@tanstack/react-router'
import { toFormFailure } from '../api/mappers'
import { useVerifyEmail } from '../api/mutations'
import { Button } from '@/shared/components/ui/button'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'

// A button, not an effect: mail scanners open links, and the token works once.
export function VerifyEmailPage({ token }: { token?: string }) {
  const verify = useVerifyEmail()

  return (
    <AuthShell title="Confirm your email">
      {verify.error ? (
        <FormAlert message={toFormFailure(verify.error).message} />
      ) : null}
      {verify.isSuccess ? (
        <output>Your email is confirmed.</output>
      ) : (
        <Button
          disabled={!token || verify.isPending}
          onClick={() => verify.mutate(token ?? '')}
        >
          Confirm email
        </Button>
      )}
      <Link to="/account" className="text-sm underline">
        Go to your account
      </Link>
    </AuthShell>
  )
}
