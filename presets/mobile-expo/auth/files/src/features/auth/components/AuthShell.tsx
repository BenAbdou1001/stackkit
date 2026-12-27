import type { ReactNode } from 'react'
import { Text } from 'react-native'
import { Screen } from '@/shared/components/common/Screen'

export function AuthShell({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <Screen>
      <Text accessibilityRole="header" className="font-bold text-2xl text-foreground">
        {title}
      </Text>
      {children}
    </Screen>
  )
}
