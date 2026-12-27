import { Text } from 'react-native'
import { toFormFailure } from '../api/mappers'
import { useVerifyEmail } from '../api/mutations'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'
import { SubmitButton } from './SubmitButton'

export function VerifyEmailScreen({ token }: { token?: string }) {
  const verify = useVerifyEmail()

  return (
    <AuthShell title="Confirm your email">
      {verify.error ? (
        <FormAlert message={toFormFailure(verify.error).message} />
      ) : null}
      {verify.isSuccess ? (
        <Text className="text-foreground">Your email is confirmed.</Text>
      ) : (
        <SubmitButton
          label="Confirm email"
          disabled={!token || verify.isPending}
          onPress={() => verify.mutate(token ?? '')}
        />
      )}
    </AuthShell>
  )
}
