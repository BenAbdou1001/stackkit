# Forms and tables

<!-- with:form -->
## Forms: TanStack Form + Zod

```tsx
const orderNoteSchema = z.object({
  note: z.string().trim().min(1, 'Write a note').max(500, 'Too long'),
})

const form = useForm({
  defaultValues: { note: '' },
  validators: { onChange: orderNoteSchema },
  onSubmit: async ({ value }) => {
    await addNote.mutateAsync(value)
  },
})

return (
  <form
    noValidate
    onSubmit={(event) => {
      event.preventDefault()
      void form.handleSubmit()
    }}
  >
    <form.Field name="note">
      {(field) => (
        <TextField
          label="Note"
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
          Save
        </Button>
      )}
    </form.Subscribe>
  </form>
)
```

- One Zod schema per form, in the feature's `lib/`. The API validates again; the form's copy is for the person.
- A field component in `shared/components/common` wires the label, `aria-invalid` and `aria-describedby`
  (`TextField` ships with sign-in; otherwise write it once). `fieldError(field)` returns the first message, and nothing before
  the field was left or the form submitted.
- Map server errors by `statusCodeKey` to a field or a form alert.
- Keep what the person typed after a failure. Warn before leaving a dirty long form.

<!-- /form -->
<!-- with:table -->
## Tables: TanStack Table

- Add the primitive with `pnpm dlx shadcn@4.24.1 add table`; write one `DataTable` in `shared/components/common` and reuse it.
- Column definitions live outside the component (stable reference).
- A table has a caption or accessible name and header cells with `scope`.
- Sorting, filters and page live in search params; the server does them for lists that can grow.

Skills `tanstack-form`, `tanstack-table`.

<!-- /table -->
