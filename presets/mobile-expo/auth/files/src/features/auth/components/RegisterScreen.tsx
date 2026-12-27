import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { toFormFailure } from '../api/mappers'
import { useRegister } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { registerSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'
import { SubmitButton } from './SubmitButton'
import { GoogleButton } from './GoogleButton'

export function RegisterScreen() {
  const register = useRegister()
  const [failure, setFailure] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { displayName: '', email: '', password: '' },
    validators: { onChange: registerSchema },
    onSubmit: async ({ value }) => {
      setFailure(null)
      try {
        await register.mutateAsync({ ...value, email: value.email.trim() })
      } catch (error) {
        setFailure(toFormFailure(error).message)
      }
    },
  })

  return (
    <AuthShell title="Create an account">
      {failure ? <FormAlert message={failure} /> : null}
      <GoogleButton />
      <form.Field name="displayName">
        {(field) => (
          <TextField
            label="Name"
            autoComplete="name"
            value={field.state.value}
            onBlur={field.handleBlur}
            onChangeText={field.handleChange}
            error={fieldError(field)}
          />
        )}
      </form.Field>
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
      <form.Field name="password">
        {(field) => (
          <TextField
            label="Password"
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
            label="Create account"
            disabled={isSubmitting}
            onPress={() => void form.handleSubmit()}
          />
        )}
      </form.Subscribe>
    </AuthShell>
  )
}
