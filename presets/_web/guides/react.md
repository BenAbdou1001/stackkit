# React

```tsx
interface OrderRowProps {
  order: Order
  onCancel: (id: string) => void
}

export function OrderRow({ order, onCancel }: OrderRowProps) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <span>{order.total}</span>
      {order.isOpen ? (
        <Button variant="ghost" onClick={() => onCancel(order.id)}>
          Cancel
        </Button>
      ) : null}
    </li>
  )
}
```

## Components

- A named function with a `<Component>Props` interface; no `React.FC`; one component per file.
- Split a component past roughly 150 lines or three levels of JSX nesting. Never define a component inside another.
- Accept `className` and merge it with `cn`. Prefer composition (`children`, slots) over boolean props.
- Conditional rendering with a ternary, not `&&` (a `0` would render). Keys are stable ids, never indexes (**checked**).
- React 19: `ref` is a prop; no `forwardRef` outside `components/ui`.

## Effects

| Need | Use |
| --- | --- |
| derive a value from props or state | compute it during render |
| react to a user action | the event handler |
| server data | TanStack Query |
| reset state when an id changes | `key={id}` |
| sync with something outside React (subscription, DOM API, timer) | `useEffect` with cleanup |

```ts
export function useOnline(): boolean {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener('online', notify)
      window.addEventListener('offline', notify)
      return () => {
        window.removeEventListener('online', notify)
        window.removeEventListener('offline', notify)
      }
    },
    () => navigator.onLine,
    () => true,
  )
}
```

Hooks obey the rules of hooks and list every dependency (**checked**). `useState` holds transient UI only.

## Every view has four states

Pending (skeleton of the same size), error (message and retry), empty (what to do next), success. Disable a control while its
mutation is pending; destructive actions confirm first or offer undo. Navigation is a link, an action is a button.

Measure before memoising. Related: [state](state.md), [ui](ui.md). Skill `vercel-react-best-practices`.
