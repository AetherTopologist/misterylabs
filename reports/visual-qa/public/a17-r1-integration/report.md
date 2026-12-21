# A17-R1 integration — visual check

Route: `/observatory/apollo17`
Basename: `/misterylabs/`
Viewports: 390×844 and 1440×900, production preview.

## Before

The route did not exist on `main` (`e0a9e268`). No before plate is stored, because a blank 404 would not be the previous instrument. The Atlas and Cenotaph pages were already public.

## After

- `after/desktop-1440.png` — photographic plate, registration gate, Flip normal.
- `after/desktop-bench.png` — known surfaces.
- `after/desktop-preset.png` — original 17 shown, still outside the fit.
- `after/mobile-390.png` — same plate, no horizontal overflow (scroll width 390).
- `after/atlas-mobile.png` — X-TRINSIC card on the Atlas index.

Checked in the browser: title and subtitle, unmatched-crop refusal, normal flip, bench names, 418.8 km disclosure, NASA/Wikipedia links, direct route load, plate JPEG, qualification JSON. Console had no page errors on the instrument.
