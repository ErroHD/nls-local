# nls-studio

**Theme: `f-dark-kinetic` + liquid glass -- locked (since 2026-11-06, the user rejected k-command and h-instrument: wants glassmorphism, rounded, Apple-style, taste-skill anti-slop).** Near-black ground under a pre-blurred wallpaper from NLS footage (public/media/wallpaper-sunset.jpg, scrim >= 78 %), glass panels (top-lit white fill + hairline edge + lit top rim, NO live backdrop blur: it caused the scroll lag; only the phone tab bar and the sheet keep a blur), radius 24 panels / 16 cards / pill buttons, light blue `accent` as the one accent (dark text on it), ok/warn/alert text colours only for state. Onest + IBM Plex Mono (self-hosted). No uppercase eyebrows, no em-dashes, no decorative dots.

Do not switch themes and do not mix in a second preset. The six themes contradict each other
by design; that is what keeps each one coherent.

## Canon

`C:\Users\ErroHD\Desktop\Design System\` -- read `DESIGN-SYSTEM.md` before changing any UI.
Tokens live in `src/tokens.css` and `src/themes/f-dark-kinetic.css`; both are copies of the canon.
If a token is wrong here, fix it in the canon first, then re-copy.

## Checks

```
node scripts/verify-tokens.mjs   # must exit 0 after any token edit
npm run build
```

## Stack

Vite, React 19, TypeScript strict, Tailwind v4 (`@theme` in CSS -- there is no
`tailwind.config.js`), `lucide-react`, `motion`. `@/` resolves to `src/`.