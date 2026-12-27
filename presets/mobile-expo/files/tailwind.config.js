// NativeWind v4 runs on Tailwind v3. Colours are the CSS variables of global.css, so light and dark switch
// without `dark:` overrides.
const token = (name) => `hsl(var(--${name}))`
const pair = (name) => ({ DEFAULT: token(name), foreground: token(`${name}-foreground`) })

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: token('background'),
        foreground: token('foreground'),
        card: pair('card'),
        popover: pair('popover'),
        primary: pair('primary'),
        secondary: pair('secondary'),
        muted: pair('muted'),
        accent: pair('accent'),
        destructive: pair('destructive'),
        border: token('border'),
        input: token('input'),
        ring: token('ring'),
      },
    },
  },
}
