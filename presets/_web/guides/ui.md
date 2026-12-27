# UI

- Use shadcn/ui primitives: `pnpm dlx shadcn@4.24.1 add <component>`. Never edit a generated primitive for one feature: compose
  it in the feature or in `shared/components/common`.
- Colours, radius and fonts come from the tokens in `shared/styles/globals.css`: no hex, `rgb()` or `oklch()` literals, no
  `dark:` colour overrides (**checked**). Light and dark both work because tokens switch.
- Mobile first: the layout works from 320px wide.
- Lay out with logical properties (`ps-`, `me-`, `start-`), so right-to-left works without changes. No translation library is
  installed: ask the owner before adding a second language.
- One primary action per view. Loading, empty, error and success are all designed, not left to chance.

Related: [react](react.md), [security-a11y-performance](security-a11y-performance.md). Skills `web-design-guidelines`,
`tailwind-design-system`.
