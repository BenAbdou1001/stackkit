# React Native

```tsx
export function OrderRow({ order, onPress }: OrderRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Order ${order.number}`}
      className="min-h-11 flex-row items-center justify-between gap-4 py-3"
      onPress={() => onPress(order.id)}
    >
      <Text className="text-foreground">{order.number}</Text>
      <Text className="text-muted-foreground">{order.total}</Text>
    </Pressable>
  )
}
```

## Rules

- Text only inside `<Text>`; layout is flexbox; `Pressable` for touch, never an `onPress` on a plain `View`.
- Every screen uses `Screen` (safe areas, padding). Never nest a list inside a scroll view: use `<Screen scroll={false}>`.
- Conditional rendering with a ternary, not `&&`: a stray string or `0` crashes the screen.
- Keys are stable ids, never indexes.
- A named component with a `<Component>Props` interface, one per file; no component defined inside another.

## Lists

| Rows | Use |
| --- | --- |
| a few, fixed (about 20 or less) | `map` inside the screen |
| long or unbounded | `FlatList` with `keyExtractor`; FlashList needs the owner's yes (a new dependency) |

## Effects and lifecycle

Derive during render; react to the person in the handler; effects only to sync with something outside React, with cleanup.
The app can be suspended at any moment: recompute on foreground, never count on a background `setInterval`.

## Platforms

Test both iOS and Android. Use `Platform.select` for real differences only. Respect the keyboard (`KeyboardAvoidingView`), the
Android back button and Dynamic Type (no fixed heights around text).

Skills `vercel-react-native-skills`, `react-native-best-practices`.
