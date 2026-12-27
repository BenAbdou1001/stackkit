import { TanStackDevtools } from '@tanstack/react-devtools'
import type { QueryClient } from '@tanstack/react-query'
import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { Toaster } from '@/shared/components/ui/sonner'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({ component: Root })

function Root() {
  return (
    <>
      <Outlet />
      <Toaster />
      <TanStackDevtools
        plugins={[
          { name: 'Router', render: <TanStackRouterDevtoolsPanel /> },
          { name: 'Query', render: <ReactQueryDevtoolsPanel /> },
        ]}
      />
    </>
  )
}
