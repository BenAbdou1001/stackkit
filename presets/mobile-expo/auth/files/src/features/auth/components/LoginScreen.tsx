import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Link } from 'expo-router'
import { toFormFailure } from '../api/mappers'
import { useLogin } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { loginSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'
import { SubmitButton } from './SubmitButton'
import { GoogleButton } from './GoogleButton'

export function LoginScreen() {
  const login = useLogin()
  const [failure, setFailure] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { email: '', password: '' },
    validators: { onChange: loginSchema },
    onSubmit: async ({ value }) => {
      setFailure(null)
      try {
        await login.mutateAsync({ ...value, email: value.email.trim() })
      } catch (error) {
        setFailure(toFormFailure(error).message)
      }
    },
  })

  return (
    <AuthShell title="Sign in">
      {failure ? <FormAlert message={failure} /> : null}
      <GoogleButton />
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
            autoComplete="current-password"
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
            label="Sign in"
            disabled={isSubmitting}
            onPress={() => void form.handleSubmit()}
          />
        )}
      </form.Subscribe>
      <Link href="/forgot-password" className="text-foreground underline">
        Forgot your password?
      </Link>
      <Link href="/register" className="text-foreground underline">
        Create an account
      </Link>
    </AuthShell>
  )
}
