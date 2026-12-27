import { useNavigate } from '@tanstack/react-router'
import { useLogout } from '../api/mutations'
import { useMe } from '../api/queries'
import { Button } from '@/shared/components/ui/button'
import { AuthShell } from './AuthShell'
import { ChangePasswordForm } from './ChangePasswordForm'

export function AccountPage() {
  const me = useMe().data
  const logout = useLogout()
  const navigate = useNavigate()

  if (!me) {
    return null
  }

  return (
    <AuthShell title={me.displayName}>
      <p className="text-muted-foreground">
        {me.email}
        {me.emailVerified ? '' : ' (not confirmed yet)'}
      </p>
      {me.hasPassword ? <ChangePasswordForm /> : null}
      <Button
        variant="outline"
        disabled={logout.isPending}
        onClick={() =>
          logout.mutate(undefined, {
            onSuccess: () => void navigate({ to: '/' }),
          })
        }
      >
        Sign out
      </Button>
    </AuthShell>
  )
}
