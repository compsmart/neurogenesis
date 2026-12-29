# Roadmap

## Current evidence

- [Lab 04](../growth/README.md) tests ordinary relational examples, active verification and navigation. The active policy outperformed fixed blocks on a synthetic budget test. The learned transition table failed after the environment changed. Next, compare recovery speed after a change and test whether an independent slow memory can preserve useful skills after fast memory removal.
- [Lab 03](../english/README.md) adds restricted English, parallel input, explicit teaching and source traces. It needs a labelled demonstration to activate a comparison rule.
- [Lab 01](../LAB.md) demonstrates delayed reward learning in a fixed circuit. The [counterbalanced audit](../validate/RESULTS.md) found that an explicit sharing rule gave the same benefit to a simple table.
- [Lab 02](../adaptive/RESULTS.md) demonstrates bounded growth, long-delay recall and transfer on synthetic mappings. It executes a supplied sequence of steps. Selecting a plan independently remains open.
- The memory retained all six older associations with twelve slots after learning six more. With eight slots, only two older associations remained per world. Scaling is limited by the slot budget and the dense implementation.

## Next experiment

Can an agent decide when a new observation is worth requesting? The current predictor confidently missed every isolated hidden exception before feedback. In mixed eight-step tests, it got 381 of 512 final answers right. That gives the next experiment a specific failure to address.

1. Freeze fresh worlds with predictable regime changes, unannounced exceptions, distractors and overlapping cues. Keep a separate development split.
2. Give each agent the same limited number of opportunities to verify a response before committing to an answer. Include a zero-check condition.
3. Compare a learned verification policy with random checks, a fixed confidence threshold, the explicit solver and a matched conventional network.
4. Report accuracy at each feedback budget, costly wrong answers, abstentions, retained associations and end-to-end time. Record results for each seed.
5. Increase scale only if the learned policy improves accuracy at the same feedback budget on unseen worlds. If it ties the simpler controls, document the tie and investigate the mechanism.

## Longer-term research phases

The phases below are research goals. Partial results in a later phase do not imply that earlier exit criteria have all been met.

Each phase has exit criteria. Do not advance by appearance or intuition alone.

## Phase 0 — Audit and reproducibility

Recover and version the v0.2 prototype source; document actual mechanisms and limitations; add deterministic seeds and state export/import tests where feasible; separate simulation logic from interface code; create a headless run path.

**Exit criteria:** clean checkout runs a documented demo; same seed/configuration produces equivalent results within defined tolerances; existing capabilities are distinguished from proposed features.

## Phase 1 — Cellular engine

Define cell and synapse schemas; implement excitatory/inhibitory transmission; add timestep, delays and deterministic update semantics; add bounded plasticity and homeostatic regulation; add telemetry and snapshots.

**Exit criteria:** unit tests cover update equations and edge cases; activity remains within documented stability bounds across parameter sweeps; no unexplained numerical failures, runaway firing or silent-network collapse in the supported range; performance and memory scaling are measured.

## Phase 2 — Learning primitives

Implement association learning, timing-dependent plasticity, eligibility traces and delayed reward. Build simple feedback and reinforcement environments. Compare with plasticity disabled.

**Exit criteria:** reproducible learning curves across multiple seeds; performance materially exceeds an untrained control; ablations confirm the relevant mechanism is involved.

## Phase 3 — Memory and temporal processing

Implement working-state persistence, episodic binding/retrieval, sequence prediction and replay. Measure interference and forgetting.

**Exit criteria:** delayed recall above matched baselines at predeclared delays; sequence prediction generalises to held-out sequences; memory capacity and failure modes are quantified.

## Phase 4 — Embodied interaction and action selection

Define a small world environment with objects, state and consequences. Add action selection and reward prediction. Test exploration, delayed consequences and non-stationary changes.

**Exit criteria:** agent learns through interaction without task-specific answer code; adapts after controlled environment change; results repeat across seeds and compare with simple baselines.

## Phase 5 — Composition and transfer

Train on a subset of object/property/action combinations. Hold out combinations and task compositions. Test transfer to new contexts and rule combinations against memorisation controls.

**Exit criteria:** above-chance performance on predeclared held-out compositions; no train/test leakage; transfer is robust across seeds and not explained by a shortcut.

## Phase 6 — Integrated cognitive architecture

Integrate cortical hierarchy, thalamic-style routing, memory, region-scoped modulators and internal prediction/uncertainty signals.

**Exit criteria:** each subsystem has a measured contribution; integration improves or complements component baselines; stability, throughput and memory remain within declared budgets.

## Phase 7 — Independent evaluation

Freeze benchmark suite before final evaluation; run multiple seeds; compare parameter- and compute-matched baselines; publish failures, ablations and reproduction instructions; invite independent replication.

**Exit criteria:** clean-checkout reproduction; public evaluation protocol and artefacts; claims limited to demonstrated capabilities.

## Prioritisation

Prefer the smallest experiment that can falsify the next hypothesis. Add anatomical complexity only when it yields measurable improvement, explanatory insight or a new testable capability.
