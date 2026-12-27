import { Text, TextInput, View } from 'react-native'
import type { TextInputProps } from 'react-native'

type TextFieldProps = TextInputProps & { label: string; error?: string }

export function TextField({ label, error, ...props }: TextFieldProps) {
  return (
    <View className="gap-1">
      <Text className="text-foreground">{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={label}
        className="rounded-md border border-input px-3 py-3 text-foreground"
      />
      {error ? <Text className="text-destructive">{error}</Text> : null}
    </View>
  )
}
