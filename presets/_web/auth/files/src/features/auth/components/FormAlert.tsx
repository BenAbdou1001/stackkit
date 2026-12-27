export function FormAlert({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-md border border-destructive p-3 text-sm">
      {message}
    </p>
  )
}
