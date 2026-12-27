import { createFileRoute, Link } from '@tanstack/react-router'
import { useMe } from '@/features/auth'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  const me = useMe().data
  return (
    <main className="flex flex-col gap-3 p-6">
      <h1 className="text-2xl font-semibold">{{name}}</h1>
      <Link to={me ? '/account' : '/login'} className="underline">
        {me ? 'Your account' : 'Sign in'}
      </Link>
    </main>
  )
}
