import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { toFormFailure } from '../api/mappers'
import { useChangePassword } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { changeSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { Button } from '@/shared/components/ui/button'
import { FormAlert } from './FormAlert'

export function ChangePasswordForm() {
  const change = useChangePassword()
  const [failure, setFailure] = useState<string | null>(null)
  const form = useForm({
    defaultValues: { currentPassword: '', newPassword: '' },
    validators: { onChange: changeSchema },
    onSubmit: async ({ value, formApi }) => {
      setFailure(null)
      try {
        await change.mutateAsync(value)
      } catch (error) {
        setFailure(toFormFailure(error).message)
        return
      }
      formApi.reset()
    },
  })

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-medium">Change password</h2>
      {failure ? <FormAlert message={failure} /> : null}
      {change.isSuccess ? <output>Password changed.</output> : null}
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <form.Field name="currentPassword">
          {(field) => (
            <TextField
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
              error={fieldError(field)}
            />
          )}
        </form.Field>
        <form.Field name="newPassword">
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
              Change password
            </Button>
          )}
        </form.Subscribe>
      </form>
    </section>
  )
}
