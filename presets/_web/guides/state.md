# Where state lives

| State | Lives in |
| --- | --- |
| server data | TanStack Query |
| URL (filters, tabs, page) | route search params, validated with Zod |
<!-- with:form -->
| form | TanStack Form |
<!-- /form -->
<!-- with:zustand -->
| client state shared across features | a Zustand store in `shared/stores/` |
<!-- /zustand -->
<!-- with:zustand -->
| client state inside one feature | a Zustand store in `features/<f>/stores/` |
<!-- /zustand -->
| transient UI (open, hover, input not yet a form) | `useState` |

<!-- with:zustand -->
```ts
// features/orders/stores/order-draft-store.ts
interface OrderDraftState {
  quantities: Record<string, number>
  setQuantity: (productId: string, quantity: number) => void
  clear: () => void
}

export const useOrderDraftStore = create<OrderDraftState>()((set) => ({
  quantities: {},
  setQuantity: (productId, quantity) =>
    set((state) => ({ quantities: { ...state.quantities, [productId]: quantity } })),
  clear: () => set({ quantities: {} }),
}))

// in a component: subscribe to the slice you read
const quantity = useOrderDraftStore((state) => state.quantities[productId] ?? 0)
```

<!-- /zustand -->
- Never copy server data into a store or into `useState`: it goes stale.
<!-- with:zustand -->
- One small store per concern, always read through a selector.
<!-- /zustand -->
- Browser storage is touched only in `src/shared/lib` (**checked**). Never store tokens or personal data there.
- Derive instead of storing: a total is computed from the items, not kept beside them.

Related: [data-fetching](data-fetching.md), [react](react.md).
