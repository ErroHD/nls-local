# TikTok Studio

**Theme: `h-instrument` -- locked.** Graphit-Grund, drei Zustandsfarben mit fester Bedeutung
(wartend / aktiv / geprüft) plus Fehler, Radius 4, Haarlinien statt Erhebung, alle Zahlen
tabellarisch. Die eine gefüllte Pille pro Ansicht ist die Hauptaktion.

Do not switch themes and do not mix in a second preset.

**Pattern: `src/patterns/smoked-glass.css`** -- liquid-glass adapted to H, not a second
theme. Panels are smoked glass (ground at `--glass-fill`) over an ambient light made from the
user's own footage (`components/Ambient.tsx`), exposure-capped at `--ambient-cap`. ink-300
sits at Lc 60.3, so the glass may tint but never brighten: `verify-tokens.mjs` reads the four
glass numbers and judges every text colour on the worst case. Only the player halo may exceed
the cap, because no text can sit on it.

## Canon

`C:\Users\ErroHD\Desktop\Design System\` -- read `DESIGN-SYSTEM.md` before changing any UI.
Tokens live in `src/tokens.css` and `src/themes/h-instrument.css`; both are copies of the canon.

## Checks

    node scripts/verify-tokens.mjs   # must exit 0 after any token edit
    npm test
    npm run build

## Run

    npm run dev     # http://localhost:5180 (Vite-Middleware im Express-Server)
    npm start       # gebautes dist/ ausliefern

## Stack

Vite, React 19, TypeScript strict, Tailwind v4 (`@theme` in CSS), `lucide-react`, Express 5
über `tsx`, vitest, ffmpeg 8 (whisper, silencedetect, ass, zscale, h264_amf).
Server imports shared types relatively; no path aliases on the server.
