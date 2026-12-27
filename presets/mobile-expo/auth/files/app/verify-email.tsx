import { useLocalSearchParams } from 'expo-router'
import { VerifyEmailScreen } from '@/features/auth'

export default function Route() {
  const { token } = useLocalSearchParams<{ token?: string }>()
  return <VerifyEmailScreen token={token} />
}
