import { Text } from 'react-native'

export function FormAlert({ message }: { message: string }) {
  return (
    <Text
      accessibilityRole="alert"
      className="rounded-md border border-destructive p-3 text-foreground"
    >
      {message}
    </Text>
  )
}
