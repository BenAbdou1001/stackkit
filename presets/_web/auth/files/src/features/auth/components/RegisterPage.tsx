import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Link, useNavigate } from '@tanstack/react-router'
import { toFormFailure } from '../api/mappers'
import { useRegister } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { registerSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { Button } from '@/shared/components/ui/button'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'
import { GoogleButton } from './GoogleButton'

export function RegisterPage() {
  const register = useRegister()
  const navigate = useNavigate()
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
        return
      }
      await navigate({ to: '/account' })
    },
  })

  return (
    <AuthShell title="Create an account">
      {failure ? <FormAlert message={failure} /> : null}
      <GoogleButton />
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <form.Field name="displayName">
          {(field) => (
            <TextField
              label="Name"
              type="text"
              autoComplete="name"
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              error={fieldError(field)}
            />
          )}
        </form.Field>
        <form.Field name="email">
          {(field) => (
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              error={fieldError(field)}
            />
          )}
        </form.Field>
        <form.Field name="password">
          {(field) => (
            <TextField
              label="Password"
              type="password"
              autoComplete="new-password"
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              error={fieldError(field)}
            />
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting}>
              Create account
            </Button>
          )}
        </form.Subscribe>
      </form>
      <Link to="/login" className="text-sm underline">
        Already have an account? Sign in
      </Link>
    </AuthShell>
  )
}
