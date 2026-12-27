import { Link } from 'expo-router'
import { EmptyState } from '@/shared/components/common/EmptyState'
import { Screen } from '@/shared/components/common/Screen'

export default function NotFound() {
  return (
    <Screen>
      <EmptyState
        title="Page not found"
        action={
          <Link href="/" className="text-primary">
            Back to the start
          </Link>
        }
      />
    </Screen>
  )
}
