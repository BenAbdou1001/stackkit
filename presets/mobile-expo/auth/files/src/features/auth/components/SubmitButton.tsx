import { Button } from '@/shared/components/ui/button'
import { Text } from '@/shared/components/ui/text'

interface SubmitButtonProps {
  label: string
  onPress: () => void
  disabled?: boolean
}

export function SubmitButton({ label, onPress, disabled }: SubmitButtonProps) {
  return (
    <Button onPress={onPress} disabled={disabled}>
      <Text>{label}</Text>
    </Button>
  )
}
