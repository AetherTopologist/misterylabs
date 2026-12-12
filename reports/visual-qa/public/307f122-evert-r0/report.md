# EVERT-R0 visual QA

Feature commit: `307f122`
Viewports: 1440×900 and 390×844.
Basename: `/misterylabs/`.

## Before

Not captured. `/observatory/evert` did not exist on main, and the west side of the observation disc had no Conformal Gate. Empty frames were not invented.

## After

- `after/desktop-1440.png` — sealed record, desktop. Status reads COMING SOON · SEALED. No ride control.
- `after/mobile-390.png` — same record at 390×844. No horizontal overflow.
- `extra/atlas-gate-eyes.jpg` — first-person view of the Conformal Gate inside the cenotaph. Lettering reads EVERT, COMING SOON, GET INSIDe.
- `extra/atlas-seal-panel.jpg` — desktop interaction. The seal says the threshold does not open.
- `extra/atlas-seal-mobile.jpg` — same seal after a tap on a 390×844 viewport. Prompt height 44px. No horizontal overflow.
- `extra/atlas-penrose-talk.jpg` — Jedi Penrose framed plate and dialogue. Attribution states he is not Roger Penrose.

## Interaction

- Desktop and mobile: approach the gate, activate “Read the Conformal Gate”, read the seal. Link goes to the sealed record, not a ride.
- Desktop: approach Jedi Penrose. Intro types, then the question menu offers The Light Side, EVERT, The vacuum, The entrance, and Leave.
- Console: no page errors on the sealed record. Atlas interaction checks reported none.

## Checks

- `npx vitest run src/interactive-atlas src/instruments/evert` — 25 files, 136 tests, passed.
- `npm run build` — passed.
