# UI

- Primitives come from react-native-reusables into `shared/components/ui`:
  `pnpm dlx @react-native-reusables/cli@0.7.1 add <component>`. Compose them; do not edit one for a single feature.
- Style with NativeWind classes. Colours are the tokens of `global.css` (light and dark switch there), mapped in
  `tailwind.config.js`: no hex, `rgb()` or `hsl()` literals (**checked**), no `dark:` colour overrides.
- Every screen uses `Screen` and handles loading, empty (`EmptyState`), error with retry, and success.
- One primary action per screen.
- Touch targets are at least 44 points; every control has `accessibilityRole` and a name; text scales with Dynamic Type.
- Lay out with `ps-`/`pe-`, `ms-`/`me-` so right-to-left works. Respect reduced motion.

Skills `expo-design-system`, `expo-native-ui`.
