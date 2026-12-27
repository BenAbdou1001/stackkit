import { useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { Text, View } from 'react-native'
import { toFormFailure } from '../api/mappers'
import { useChangePassword } from '../api/mutations'
import { fieldError } from '../lib/field-error'
import { changeSchema } from '../lib/schemas'
import { TextField } from '@/shared/components/common/TextField'
import { FormAlert } from './FormAlert'
import { SubmitButton } from './SubmitButton'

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
    <View className="gap-3">
      {failure ? <FormAlert message={failure} /> : null}
      {change.isSuccess ? (
        <Text className="text-foreground">Password changed.</Text>
      ) : null}
      <form.Field name="currentPassword">
        {(field) => (
          <TextField
            label="Current password"
            secureTextEntry
            autoComplete="current-password"
            value={field.state.value}
            onBlur={field.handleBlur}
            onChangeText={field.handleChange}
            error={fieldError(field)}
          />
        )}
      </form.Field>
      <form.Field name="newPassword">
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
            label="Change password"
            disabled={isSubmitting}
            onPress={() => void form.handleSubmit()}
          />
        )}
      </form.Subscribe>
    </View>
  )
}
