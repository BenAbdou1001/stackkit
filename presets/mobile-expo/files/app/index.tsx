import { EmptyState } from '@/shared/components/common/EmptyState'
import { Screen } from '@/shared/components/common/Screen'

export default function Home() {
  return (
    <Screen>
      <EmptyState title="{{name}}" />
    </Screen>
  )
}
