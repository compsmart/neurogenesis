# Experiments

## Available evidence

| Question | Implemented comparison | Where to inspect |
|---|---|---|
| Is local feedback necessary? | Trained versus zero learning rate in the original circuit | [Lab 01](../LAB.md) |
| Can an association transfer to a missing cue? | Explicit sharing, a lookup table and rotated action labels | [Lab 01 validation](../validate/RESULTS.md) |
| Does persistent activity preserve a cue? | Active loop versus decaying trace at 4, 40 and 128 ticks | [Lab 02 memory tests](../adaptive/RESULTS.md#memory-and-growth) |
| Can the learner reuse a rule? | Missing links, hidden exceptions and supplied paths up to eight steps | [Lab 02 evaluation](../adaptive/RESULTS.md#frozen-tests) |
| What happens when memory fills? | Equal experience in pools of 8 or 12 slots and a separate growth sweep | [Lab 02 implementation](../adaptive/experiment.py) |

The catalogue below proposes broader experiments. The current tasks only test parts of it. In particular, executing a supplied path does not test next-event prediction or independent planning.

## Experimental rules

1. State the hypothesis before running the experiment.
2. Specify train, validation and test splits before training.
3. Fix seeds and report independent run count.
4. Include an untrained control and relevant simple baseline.
5. Use ablations to test causal contribution.
6. Record configuration, code revision, environment version and hardware.
7. Report distributions and failures, not only the best run.
8. Do not tune on the final test set.

## E1 — Association learning

**Question:** can local plasticity acquire a mapping from co-occurring input patterns to an output response?

Present repeated input/output pairings with controlled noise. Test trained pairings, unseen distractors and reversed associations. Compare plasticity enabled/disabled and random-weight controls.

Metrics: acquisition trials, accuracy, delayed retention and false associations.

## E2 — Delayed reward

**Question:** can eligibility traces connect earlier activity to later reward?

Present a cue, insert variable delay, then deliver reward or no reward. Randomise cue/reward mappings. Compare eligibility trace enabled/disabled.

Metrics: trials to criterion, reward rate, delay sensitivity and stability.

## E3 — Sequence prediction

**Question:** can recurrent dynamics predict the next element in a learned sequence?

Train on sequences with controlled structure; test held-out sequences and perturbations; compare recurrent and non-recurrent versions.

Metrics: next-element accuracy, prediction loss, calibration and recovery after interruption.

## E4 — Episodic recall and interference

**Question:** can memory bind an event and retrieve it later in context?

Present episodes with overlapping items and contexts. Vary retention delay and intervening episodes. Test exact recall and context-sensitive retrieval.

Metrics: recall accuracy, intrusion rate, forgetting curve, capacity and retrieval latency.

## E5 — Compositional generalisation

**Question:** can the system recombine learned primitives in combinations absent from training?

Train on a predefined subset. Reserve combinations and compositions for test only. Ensure primitives appear in training while selected pairings do not. Include a lookup/memorisation baseline.

Metrics: held-out composition accuracy, in-distribution gap and seed variance.

## E6 — Causal intervention

**Question:** does the system learn predictive causal structure rather than correlations alone?

Train in an environment with controllable interventions. Change one causal mechanism while preserving irrelevant correlations. Test whether predictions and actions adapt.

Metrics: intervention prediction accuracy, adaptation trials and spurious-correlation reliance.

## E7 — Exploration and curiosity

**Question:** does an intrinsic signal improve useful information acquisition?

Compare reward-only exploration with a specified novelty or prediction-error bonus. Include environments where novelty is distracting.

Metrics: task success, state coverage, information-gain proxy and wasted exploration.

## E8 — Continual learning

**Question:** can the system learn sequential tasks without catastrophic loss?

Train on tasks in a fixed sequence and re-test every previous task after each phase. Compare replay, no replay and capacity-matched controls.

Metrics: average accuracy, backward transfer, forgetting and memory growth.

## E9 — Mechanism ablations

Disable one mechanism at a time: recurrence, inhibition, dendritic compartments, neuromodulation, replay, homeostasis and routing. Keep other settings fixed where possible. Report improvements and regressions. If a mechanism has no reproducible benefit, reconsider its complexity.

## Intelligence claims

No one experiment proves intelligence. A stronger case requires a coherent set of capabilities: learning, retention, prediction, transfer, adaptation and goal-directed behaviour. Publish operational definitions and counterexamples. Distinguish task competence from general intelligence.
