import { Text } from 'react-native'
import { useLogout } from '../api/mutations'
import { useMe } from '../api/queries'
import { Button } from '@/shared/components/ui/button'
import { Text as ButtonText } from '@/shared/components/ui/text'
import { AuthShell } from './AuthShell'
import { ChangePasswordForm } from './ChangePasswordForm'

export function AccountScreen() {
  const me = useMe().data
  const logout = useLogout()

  if (!me) {
    return null
  }

  return (
    <AuthShell title={me.displayName}>
      <Text className="text-muted-foreground">
        {me.email}
        {me.emailVerified ? '' : ' (not confirmed yet)'}
      </Text>
      {me.hasPassword ? <ChangePasswordForm /> : null}
      <Button
        variant="outline"
        disabled={logout.isPending}
        onPress={() => logout.mutate()}
      >
        <ButtonText>Sign out</ButtonText>
      </Button>
    </AuthShell>
  )
}
