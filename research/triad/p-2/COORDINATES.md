# Coordinate-frame audit (P-2)

Read-only. No solver file was edited. The mappings below are what the sealed engine and the live survey already do.

## Airframe

`sim/airframe.ts`: body axes are **+x right, +y up, +z nose**. The solid is a schematic Boeing 777-200ER (length 63.7 m, span 60.9 m, height 18.5 m), not a loft. The viewport draws that mesh and applies `engine.display` position and quaternion. P-2 adds a brass line in that same local frame from the tail toward the nose. It is a diagram of the axis, not a velocity and not a metric.

## Emitter ring

`engine.ts` `ringPoint` places a source at angle θ and radius R in the current `OrbitPlane`:

`x = R (cos θ · e1 + sin θ · e2)`, and the same for y and z.

`orbitPlane` chooses that plane from the geo frame, without a new sample:

| Frame | Normal | Disk |
|---|---|---|
| `world` | world up | level ring, does not bank |
| `body` | body up | wing plane, banks with attitude |
| `bore` | body forward (`+z` nose) | disk orthogonal to the nose axis |
| `velocity` | flight path | perpendicular to velocity, not the nose, unless speed is ~0 |

The blue ring in the viewport is this plane at `orbitRadius`. It is the transverse orbital diagram of the source ring. It is not a field texture.

## Field samples that already exist

`topology.ts` `sliceAxes`:

- `orbit` uses the survey axes as stored.
- `perp` swaps `e2` with `n`. That grid is integrated on the swapped axes. It is a different sample, not a rotation of the orbital image.

`FieldLines` already places each grid with `makeBasis` from `engine.display.plane`. P-2 only chooses which stored grid to show. If `view.perp` is null, the Fields sheet says the perpendicular sample was not computed. It does not invent one.

Camera guides (`transverse`, `top`, `side`, `nose`) move the viewpoint once. They do not write `params.viewpoint` and they do not resample.

- **Transverse** looks along the orbital-plane normal (`plane.n`).
- **Top** is a longitudinal top-down camera on the airframe.
- **Side** is a longitudinal side camera.
- **Nose** looks back along the nose axis.

Top and side do **not** have a computed field slice on this aircraft. Showing the airframe from those cameras is not a new cross-section.

## What is not an aircraft slice

`finiteRegionView.ts` slices are `xy | xz | yz` through a **prescribed sphere or shape** in a plane wave. Those plates stay in the journey and the laboratory cards. They are not painted on the 777 mesh.

## Missing adapters (documented, not built)

- Longitudinal top-down field sample on the airframe.
- Longitudinal side field sample on the airframe.
- A presentation adapter that would place the finite-region grid in aircraft coordinates.
- Vacuum-field, immersed-field, and medium-gate presentation adapters (still Bureau-only, from P-1).
- Finite-region mode D (engine snapshot), still Bureau-only.
