import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Link, useNavigate } from '@tanstack/react-router'
import { toFormFailure } from '../api/mappers'
import { useLogin } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { loginSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { Button } from '@/shared/components/ui/button'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'
import { GoogleButton } from './GoogleButton'

interface LoginPageProps {
  /** `?next=`: a local path to return to. */
  next?: string
  /** `?error=google`: the Google round trip failed. */
  googleFailed?: boolean
  /** `?expired=1`: the session ran out. */
  expired?: boolean
}

export function LoginPage({ next, googleFailed, expired }: LoginPageProps) {
  const login = useLogin()
  const navigate = useNavigate()
  const [failure, setFailure] = useState<string | null>(
    googleFailed ? 'Google sign-in failed. Try again.' : null,
  )
  const form = useForm({
    defaultValues: { email: '', password: '' },
    validators: { onChange: loginSchema },
    onSubmit: async ({ value }) => {
      setFailure(null)
      try {
        await login.mutateAsync({ ...value, email: value.email.trim() })
      } catch (error) {
        setFailure(toFormFailure(error).message)
        return
      }
      await navigate({ href: next ?? '/account' })
    },
  })

  return (
    <AuthShell title="Sign in">
      {expired ? <FormAlert message="Your session ended. Sign in again." /> : null}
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
              autoComplete="current-password"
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
              Sign in
            </Button>
          )}
        </form.Subscribe>
      </form>
      <Link to="/forgot-password" className="text-sm underline">
        Forgot your password?
      </Link>
      <Link to="/register" className="text-sm underline">
        Create an account
      </Link>
    </AuthShell>
  )
}
