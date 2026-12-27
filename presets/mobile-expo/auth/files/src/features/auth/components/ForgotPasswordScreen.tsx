import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Text } from 'react-native'
import { toFormFailure } from '../api/mappers'
import { useForgotPassword } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { forgotSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'
import { SubmitButton } from './SubmitButton'

export function ForgotPasswordScreen() {
  const forgot = useForgotPassword()
  const [failure, setFailure] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { email: '' },
    validators: { onChange: forgotSchema },
    onSubmit: async ({ value }) => {
      setFailure(null)
      try {
        await forgot.mutateAsync({ email: value.email.trim() })
      } catch (error) {
        setFailure(toFormFailure(error).message)
      }
    },
  })

  return (
    <AuthShell title="Reset your password">
      {failure ? <FormAlert message={failure} /> : null}
      {forgot.isSuccess ? (
        <Text className="text-foreground">
          If an account exists for that email, a link is on its way.
        </Text>
      ) : null}
      <form.Field name="email">
        {(field) => (
          <TextField
            label="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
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
            label="Send link"
            disabled={isSubmitting}
            onPress={() => void form.handleSubmit()}
          />
        )}
      </form.Subscribe>
    </AuthShell>
  )
}
