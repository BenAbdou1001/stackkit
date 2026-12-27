import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Link, useNavigate } from '@tanstack/react-router'
import { isTokenInvalid, toFormFailure } from '../api/mappers'
import { useResetPassword } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { resetSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { Button } from '@/shared/components/ui/button'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'

export function ResetPasswordPage({ token }: { token?: string }) {
  const reset = useResetPassword(token ?? '')
  const navigate = useNavigate()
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
        return
      }
      await navigate({ to: '/account' })
    },
  })

  if (!token || isTokenInvalid(reset.error)) {
    return (
      <AuthShell title="Link not valid">
        <p>This link expired or was already used.</p>
        <Link to="/forgot-password" className="text-sm underline">
          Ask for a new one
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Set a new password">
      {failure ? <FormAlert message={failure} /> : null}
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <form.Field name="password">
          {(field) => (
            <TextField
              label="New password"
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
              Save password
            </Button>
          )}
        </form.Subscribe>
      </form>
    </AuthShell>
  )
}
