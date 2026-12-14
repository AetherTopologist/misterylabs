# Example payloads (presentation contract)

| file | experiment | status | tier / solver status | validator |
|---|---|---|---|---|
| finite-region.default-sphere.json | finite-region | ok | candidate-domain / CANDIDATE DOMAIN | valid |
| finite-region.mie-reference.json | finite-region | ok | reference-qualified / REFERENCE | valid |
| finite-region.outside-candidate.json | finite-region | ok | implemented / NOT QUALIFIED | valid |
| living-continuum-a.one-day.json | living-continuum-a | ok | candidate-domain / CANDIDATE DOMAIN | valid |
| boundary.absorbing.json | boundary | ok | reference-qualified / REFERENCE PRESET | valid |
| refused.invalid-parameter.json | finite-region | refused (invalid-request) | candidate-domain / REFUSED | valid |
| refused.not-runnable.json | parting-the-waters | refused (not-runnable) | not-implemented / REFUSED | valid |
| refused.living-continuum-outside-candidate.json | living-continuum-a | refused (refused) | candidate-domain / REFUSED | valid |

`registry.json` is the full experiment registry (descriptors) as served by `EXPERIMENTS`.
