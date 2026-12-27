import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Text } from 'react-native'
import { toFormFailure } from '../api/mappers'
import { useResetPassword } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { resetSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'
import { SubmitButton } from './SubmitButton'

export function ResetPasswordScreen({ token }: { token?: string }) {
  const reset = useResetPassword(token ?? '')
  const [failure, setFailure] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { password: '' },
    validators: { onChange: resetSchema },
    onSubmit: async ({ value }) => {
      setFailure(null)
      try {
        await reset.mutateAsync(value.password)
      } catch (error) {
        setFailure(toFormFailure(error).message)
      }
    },
  })

  if (!token) {
    return (
      <AuthShell title="Link not valid">
        <Text className="text-foreground">Ask for a new reset link.</Text>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Set a new password">
      {failure ? <FormAlert message={failure} /> : null}
      {reset.isSuccess ? (
        <Text className="text-foreground">Password saved. You are signed in.</Text>
      ) : null}
      <form.Field name="password">
        {(field) => (
          <TextField
            label="New password"
            secureTextEntry
            autoComplete="new-password"
            value={field.state.value}
            onBlur={field.handleBlur}
            onChangeText={field.handleChange}
            error={fieldError(field)}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <SubmitButton
            label="Save password"
            disabled={isSubmitting}
            onPress={() => void form.handleSubmit()}
          />
        )}
      </form.Subscribe>
    </AuthShell>
  )
}
