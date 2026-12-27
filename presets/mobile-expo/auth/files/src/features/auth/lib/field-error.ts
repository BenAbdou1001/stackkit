/** What `fieldError` reads from a TanStack Form field. */
interface FieldLike {
  state: { meta: { errors: readonly unknown[]; isBlurred: boolean } }
  form: { state: { submissionAttempts: number } }
}

/** The first validation message of a field. None while the person is still typing and before the first submit. */
export function fieldError(field: FieldLike): string | undefined {
  const { errors, isBlurred } = field.state.meta
  if (!isBlurred && field.form.state.submissionAttempts === 0) {
    return undefined
  }
  for (const error of errors) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'message' in error &&
      typeof error.message === 'string'
    ) {
      return error.message
    }
  }
  return undefined
}
