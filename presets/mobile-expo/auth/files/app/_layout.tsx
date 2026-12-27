import '../global.css'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useSession } from '@/features/auth'
import { QueryProvider } from '@/integrations/tanstack-query/provider'
import { EmptyState } from '@/shared/components/common/EmptyState'
import { Screen } from '@/shared/components/common/Screen'
import { Button } from '@/shared/components/ui/button'
import { Text } from '@/shared/components/ui/text'

// Protected screens are navigation only: the API checks every request.
function Navigator() {
  const { user, isPending, isError, retry } = useSession()

  if (isPending) {
    return null
  }
  if (isError) {
    return (
      <Screen>
        <EmptyState
          title="Cannot reach the server"
          action={
            <Button onPress={retry}>
              <Text>Try again</Text>
            </Button>
          }
        />
      </Screen>
    )
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>
      <Stack.Protected guard={user !== null}>
        <Stack.Screen name="account" />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryProvider>
        <StatusBar style="auto" />
        <Navigator />
      </QueryProvider>
    </SafeAreaProvider>
  )
}
