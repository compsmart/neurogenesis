# Delayed cue lab

This is the original Lab 01 design. See the [transfer audit](validate/RESULTS.md) for missing-pair controls and the [adaptive memory lab](adaptive/README.md) for the next implementation.

## Reproduce

Open index.html directly in a modern browser. Node 24 runs the following from the checkout without installing dependencies.

```sh
node --test test.js ui.test.js
node benchmark.js > local-results.json
node build.js
```

The build generates NeuroGenesis.html with both scripts inline and automatically trains seed 42 for 128 trials. Reset gives a fresh circuit. The repository entry point opens untrained. JSON checkpoints contain the circuit, both random streams, world, options and up to 256 recent decisions. The older HTML files have their own incompatible formats. The UI test uses mocks and does not check pixel output.

## What changed

The archived v0.2 function think ranks episodes by word overlap and strength before any neural timestep. Sleep also changes episode strengths directly. Its earlier speed measurement used one repeated episode and recorded zero spikes during the idle simulation phase. It cannot measure cellular inference or energy efficiency. The older demos are preserved unchanged for comparison. Only load trusted data into those demos.

The new task samples one of two contexts and one of four shapes. Each seed assigns two different correct actions per shape. Training observes three background patterns. Evaluation uses the fourth. The environment returns feedback after a decision. The motor readout never sees the rule. In manual lessons the target is consulted only after action selection. Replay reuses recent successful sensory patterns with their previous action as a teaching signal. Replay is optional and excluded from the benchmark.

## Model

Each independent trial resets transient activity. One tick lasts 5 simulated ms. Each edge reads spikes one or two ticks old. The 48 inputs cover shapes, context and background. Eight groups of eight cells receive prewired shape and context projections, weak recurrent excitation, background input and feedback from eight inhibitory cells. Each binding cell projects to all 30 motor cells. Only these 1,920 of 2,944 connections are plastic.

A context branch holds the greater of current context drive and 0.965 times its previous value. Shape drive is multiplied by 1.4 above a context trace of 0.36 and by 0.08 otherwise. A cell sums drive and 0.72 times its old voltage, clipped to [−2,5]. A spike at threshold 1 + adaptation resets voltage, adds 0.07 to adaptation and blocks the next tick. Adaptation decays by 0.88 per tick. This is short-term regulation. There is no long-term firing-rate controller.

The action is the motor group with most spikes, with seeded random tie breaking. Exploration stimulates a randomly chosen motor pool on 14% of training trials by default. Each plastic edge accumulates a coincidence trace, e = 0.93 e + delayed presynaptic spike × current postsynaptic spike. After the reward lag, the chosen group gets Δw = rate × (reward − running prediction) × e, bounded to weights [0.072,0.32]. The prediction moves 4% toward each ±1 outcome. This is a local eligibility rule with global reinforcement and action gating. It does not implement full pair-based STDP.

## Reading results.json

Seeds 101–110 used default options, 128 acquisition trials and 256 more after rotating the reward rule. Each frozen probe repeats the eight combinations three times with exploration off and a separate random stream. Repetitions are correlated. The unit of replication is the seed. The file includes sample standard deviations, raw rows, host runtime and process peak RSS. Timing includes all controls and evaluations.

| Field | Mean accuracy |
| --- | ---: |
| initial / off (zero learning rate) | 35.4% |
| trained | 100% |
| noisy (20% independent shape pulse dropout) | 100% |
| noContext (trace disabled during test) | 34.6% |
| longGap (40 ticks before the shape sequence) | 34.6% |
| switched (immediately after rule change) | 0% |
| relearned | 97.1% |
| online / tableOnline (during acquisition) | 85.3% / 93.9% |

The table tests remaining actions in order, discards rejected ones and keeps successful choices. Both agents receive the same cues and interaction budget. The table exploits deterministic feedback and the circuit spends trials exploring. No compute or energy advantage has been established.

These are development measurements. The architecture already separates the eight cases, so it can solve the task by learning eight associations. The held-out background is weak by construction. The long delay exposes a failure of the trace, and flat motor votes can produce a random choice. This experiment provides no evidence of language generation, general reasoning or human brain fidelity.

## Next tests

1. Sweep delays, rates and input noise across fresh seeds and report silence, saturation, latency and memory at each setting.
2. Replace the prewired conjunctions with learned representations. Test held-out combinations under a structured rule that makes prediction possible.
3. Compare replay against equal-update controls on successive tasks, measuring old-task retention. Add multi-step navigation and a matched conventional neural policy before drawing efficiency conclusions.
