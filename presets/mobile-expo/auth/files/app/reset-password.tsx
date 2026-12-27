import { useLocalSearchParams } from 'expo-router'
import { ResetPasswordScreen } from '@/features/auth'

export default function Route() {
  const { token } = useLocalSearchParams<{ token?: string }>()
  return <ResetPasswordScreen token={token} />
}
