# Forms

<!-- with:form -->
TanStack Form with one Zod schema per form, in the feature's `lib/`.

```tsx
const form = useForm({
  defaultValues: { note: '' },
  validators: { onChange: orderNoteSchema },
  onSubmit: async ({ value }) => {
    await addNote.mutateAsync(value)
  },
})

<form.Field name="note">
  {(field) => (
    <TextField
      label="Note"
      value={field.state.value}
      onBlur={field.handleBlur}
      onChangeText={field.handleChange}
      error={fieldError(field)}
      returnKeyType="done"
    />
  )}
</form.Field>
```

- A field component in `shared/components/common` carries the label, the accessible name and the error (`TextField` ships with
  sign-in; otherwise write it once). `fieldError(field)` shows nothing before the field was left or the form submitted.
- Set `keyboardType`, `autoCapitalize`, `autoComplete`, `textContentType` and `secureTextEntry` on every input.
- Disable the submit button while sending; keep what was typed after a failure.
- Map server errors by `statusCodeKey`. The API validates again.
- Warn before leaving a dirty long form.

Skill `tanstack-form`.

<!-- /form -->
