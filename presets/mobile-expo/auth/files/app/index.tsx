import { Link } from 'expo-router'
import { useSession } from '@/features/auth'
import { EmptyState } from '@/shared/components/common/EmptyState'
import { Screen } from '@/shared/components/common/Screen'

export default function Home() {
  const { user } = useSession()
  return (
    <Screen>
      <EmptyState
        title="{{name}}"
        action={
          <Link
            href={user ? '/account' : '/login'}
            className="text-foreground underline"
          >
            {user ? 'Your account' : 'Sign in'}
          </Link>
        }
      />
    </Screen>
  )
}
