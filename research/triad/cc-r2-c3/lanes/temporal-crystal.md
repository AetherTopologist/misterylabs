# The Temporal Crystal — comparison framework (independent L-T lane; design only)

**Status: design; NOT IMPLEMENTED.** TRIAD's 0/120/240° source phases are **imposed** by the drive at the drive frequency. They break no time-translation symmetry spontaneously and give no subharmonic response. **No time-crystal inference is drawn from 0/120/240.**

## Criteria for a discrete time crystal (as used in the literature: Wilczek 2012; Else, Bauer & Nayak 2016; Yao et al. 2017; experiments: Zhang et al. 2017, Choi et al. 2017)

| Criterion | Test | TRIAD |
|---|---|---|
| Periodic drive of period T | external drive | yes (RF at f) |
| Response at a period nT, n > 1 (subharmonic) | spectrum of an observable | no: all fields are at f (linear, frequency-preserving) |
| Spontaneous (not imposed) | phase of the response is chosen by the system, ±π for n = 2 | no: phases are set by the controller |
| Rigidity | subharmonic survives drive imperfection ε | not applicable |
| Many-body interactions, persistence | order lifetime ≫ microscopic times, in the thermodynamic limit | no interacting degrees of freedom are modelled |

## Nested temporal organization (Bandyopadhyay)

Bandyopadhyay and co-workers propose a nested hierarchy of resonant frequencies ("time crystals" in a loose, non-DTC sense) in biomolecular structures. **This is treated as a hypothesis**: its use of "time crystal" differs from the DTC definition above, and its measurements are not reproduced here. The framework compares any candidate system on the same table: drive, observable, subharmonic yes/no, spontaneity, rigidity, interaction model, independent replication.

## Lane contents (future)

A taxonomy table and a simulator of a minimal kicked Ising chain (known DTC) to show what a positive result looks like, run side by side with TRIAD's linear phase pattern to show what a negative one looks like.
