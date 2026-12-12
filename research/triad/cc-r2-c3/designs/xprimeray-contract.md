# xPRIMEray interoperability contract (design only; the xPRIMEray repository is not modified)

A portable, versioned description of a **constitutive region** that TRIAD (or any producer) can hand to a ray/wave renderer. One region per record.

```jsonc
{
  "schema": "triad.constitutive-region/0.1",
  "snapshotId": "sha256 of the canonical record",            // immutable identity
  "provenance": {
    "producer": "misterylabs/triad",
    "commit": "<git sha>",
    "module": "finiteRegion.ts",
    "kind": "prescribed",                                     // prescribed | computed | measured
    "sources": ["citation or dataset id"],                    // never a redistributed restricted dataset
    "createdUtc": "ISO-8601"
  },
  "frame": { "name": "ENU" | "formation" | "ECEF", "origin": [x,y,z], "axes": [[..],[..],[..]], "handedness": "right" },
  "units": { "length": "m", "time": "s", "frequency": "Hz" },
  "phasorConvention": "exp(+j omega t), peak; passive Im(eps) <= 0",
  "geometry": { "kind": "sphere|ellipsoid|cylinder|box|shell|voxel", "params": {..}, "voxel": { "d": 0.1, "dims": [nx,ny,nz], "data": "uri" } },
  "constitutive": {
    "isotropic": true,
    "bands": [                                                // ε(ω) ONLY where it was established
      { "fMinHz": 9e7, "fMaxHz": 1.1e8, "epsR": [re, im], "muR": [1, 0], "status": "prescribed reference" }
    ],
    "model": null                                             // optional dispersion model WITH its own validity band
  },
  "derived": { "n": "computed by the consumer from eps,mu in the same band", "alphaNperM": "ditto" },
  "resolution": { "cellM": 0.1, "cellsPerMaterialWavelength": 10 },
  "validity": { "bandOnly": true, "geometricOptics": { "requires": "L >> lambda_material and |grad n| lambda / n << 1" } }
}
```

## Rules

1. **Never** reuse a 100 MHz ε as an optical refractive index. A consumer requesting a frequency outside every band gets "no data", not an extrapolation.
2. n = √(ε_r μ_r) with the branch Im n ≤ 0 (exp(+jωt)); absorption α = −k₀ Im n (Np/m), computed by the consumer and labelled derived.
3. **Ray / wave / geodesic are different models.** A ray (eikonal) trace is valid only where the region size and the scale of ∇n are much larger than the material wavelength; at TRIAD sizes and radio frequencies (λ ~ 3 m, region ~10–100 m) geometric optics is marginal and the C3-B wave solution is the reference. A geodesic trace (L-S metric) is a separate model and never consumes ε.
4. The snapshot ID changes whenever any field changes; consumers cache by ID.
5. Restricted data (e.g. LXCat-derived cross sections) are referenced by citation, never embedded.
