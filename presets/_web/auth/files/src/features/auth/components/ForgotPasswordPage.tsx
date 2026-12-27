import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Link } from '@tanstack/react-router'
import { toFormFailure } from '../api/mappers'
import { useForgotPassword } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { forgotSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { Button } from '@/shared/components/ui/button'
import { AuthShell } from './AuthShell'
import { FormAlert } from './FormAlert'

export function ForgotPasswordPage() {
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
        <output>If an account exists for that email, a link is on its way.</output>
      ) : null}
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
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting}>
              Send link
            </Button>
          )}
        </form.Subscribe>
      </form>
      <Link to="/login" className="text-sm underline">
        Back to sign in
      </Link>
    </AuthShell>
  )
}
