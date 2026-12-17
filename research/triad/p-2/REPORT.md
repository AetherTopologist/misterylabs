# P-2 visual consolidation

Continues `triad-p1-presentation` from `fc9a5eb`. The seal and the P-1 journey both stay. Nothing was merged or deployed.

## What changed

One observatory. `TriadPage` always mounts `ObservatoryFrame`. The 3D aircraft viewport stays up. The five chapters and four depths remain in the Journey sheet (`experience/`, still importing only `presentation`). Six tabs sit beside it: Journey, Formation, Fields, Material, Metric, Laboratory. `/observatory/triad/bureau` opens the Laboratory sheet instead of a second page. The ride clock is the existing 1/60 integrator, still not stepped per animation frame.

The red E/Es and hypothesis copy moved off the fuselage into a compact top-right HUD (`data-p2-hud`). The sentences are the same claims, shorter on screen. Expanded mode adds Play, Pause, Stop, Restart, Exit, and an Esc legend. Esc and Exit only clear the expanded flag. Stop holds the clock; it does not rewind. A unit test covers both.

## Vacuum bore and the metric sheet

The existing bore graphic (swept cylinder and lead) draws only when the hypothesis toggle is on **and** the Metric sheet or Parting the Waters chapter is active. E/Es does not arm it. Alcubierre and Natário are wire sketches on a display clock (`performance.now`), labeled as prescribed, not produced by the orbs, and not a vacuum-energy density. The brass line is nose-to-tail. The blue ring is the transverse orbital plane of the source ring, not a field sample.

## Coordinates

See [COORDINATES.md](COORDINATES.md). Orbital and perpendicular field grids are shown only if a survey already stored them. Top and side cameras do not pretend to be new slices. The finite-region plates stay off the airframe.

## Checks

- `npx vitest run src/instruments/triad --testTimeout 20000`: 25 files, **276 passed** (the previous 274 plus two transport tests).
- `seal-manifest.ts --verify`: clean.
- `npm run build`: succeeded.
- Browser, production preview: no page errors. Esc closes expanded mode. Phone width 390 does not overflow. Enter remains in the journey sheet. Captures are in `captures/`.

## Unresolved

- No longitudinal top or side **field** sample exists for this airframe.
- Perpendicular sample is absent until a survey stores one. This sheet does not start that solve.
- Mode D and the three Bureau-only experiments still have no presentation adapter.
- `main` has diverged (Babel, PRIME, Flat Moon). The plan is [INTEGRATION.md](INTEGRATION.md). It was not executed.
