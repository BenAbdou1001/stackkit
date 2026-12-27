import { toFormFailure } from '../api/mappers'
import { useGoogleLogin } from '../api/mutations'
import { googleIdToken } from '../lib/google'
import { Button } from '@/shared/components/ui/button'
import { Text } from '@/shared/components/ui/text'
import { FormAlert } from './FormAlert'

export function GoogleButton() {
  const google = useGoogleLogin()

  return (
    <>
      {google.error ? (
        <FormAlert message={toFormFailure(google.error).message} />
      ) : null}
      <Button
        variant="outline"
        disabled={google.isPending}
        onPress={() => google.mutate(googleIdToken)}
      >
        <Text>Continue with Google</Text>
      </Button>
    </>
  )
}
