# Contributing

NeuroGenesis is an experimental research project. Contributions should improve reproducibility, clarity, scientific validity or measurable capability.

## Before opening a change

- Read the README and relevant architecture/experiment documents.
- Open an issue for substantial architectural changes.
- State the hypothesis and expected measurable effect.
- Avoid adding complexity without a testable reason.

## Engineering expectations

- Keep simulation logic separate from UI and visualisation.
- Use deterministic seeds for experiments.
- Add unit tests for numerical updates and boundary conditions.
- Add regression tests for bugs and validated behaviours.
- Document parameter defaults, units and update ordering.
- Keep external dependencies minimal and pinned.
- Validate imported state and bound resource use.
- Do not introduce an LLM or external answer service into the evaluated agent path.

## Experiment expectations

Every submitted experiment should include a hypothesis, protocol and data split, baseline and ablation, seed count, metrics, hardware/runtime, limitations and negative results.

Do not tune against held-out test results. Do not present a single successful run as general evidence.

## Pull requests

A pull request should explain what changed and why, the hypothesis or bug addressed, tests and experiments run, reproducibility details and known limitations.

Keep changes focused. Update documentation when behaviour, configuration or experiment protocols change.

## Code of conduct

Be respectful, constructive and rigorous. Critique claims and methods, not people. Report uncertainty honestly.
