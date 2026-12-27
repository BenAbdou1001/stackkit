# Where state lives

| State | Lives in |
| --- | --- |
| server data | TanStack Query |
| navigation (ids, filters, tab) | route params |
<!-- with:form -->
| form | TanStack Form |
<!-- /form -->
<!-- with:zustand -->
| client state shared across features | a Zustand store in `shared/stores/` |
<!-- /zustand -->
<!-- with:zustand -->
| client state inside one feature | a Zustand store in `features/<f>/stores/` |
<!-- /zustand -->
| transient UI | `useState` |
| secrets (tokens) | SecureStore, through `shared/lib/secure-store.ts` |

<!-- with:zustand -->
```ts
// features/orders/stores/order-draft-store.ts
export const useOrderDraftStore = create<OrderDraftState>()((set) => ({
  quantities: {},
  setQuantity: (productId, quantity) =>
    set((state) => ({ quantities: { ...state.quantities, [productId]: quantity } })),
  clear: () => set({ quantities: {} }),
}))

const quantity = useOrderDraftStore((state) => state.quantities[productId] ?? 0)
```

<!-- /zustand -->
- Never copy server data into a store or into `useState`.
- Read a store through a selector. Derive totals instead of storing them.
- Clear every user-bound store and cached query on sign-out.
