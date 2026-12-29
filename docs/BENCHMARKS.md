# Benchmarks and evaluation

## Published evaluations

| Suite | Unit of evaluation | Read first |
|---|---|---|
| Delayed cues | Ten seeds with repeated probes per cue | [Original protocol](../LAB.md) |
| GPU transfer audit | 96 stress worlds, each replayed under three label rotations in the follow-up | [Audit results](../validate/RESULTS.md) |
| Adaptive memory | 512 worlds per primary condition, reused for three training initialisations | [Plan](../adaptive/PLAN.md) and [results](../adaptive/RESULTS.md) |
| Frozen predictor | 64,512 paired software comparisons across six configurations | [Optimisation](../adaptive/frozen.py) and [GPU timings](../adaptive/frozen-gpu.json) |

Run `python validate/verify.py` and `python adaptive/verify.py` from the repository root to verify the archived counts and payloads. Retraining uses the [Lab 02 commands](../adaptive/README.md#reproduce). The two labs use different input representations, action counts and training procedures.

### Timing boundaries

The primary Lab 02 comparison measures training and prediction separately. Prediction starts with an existing replay matrix. The follow-up measures frozen scoring on a separate RTX 3090, with and without input validation. Compare timings within each run. They exclude memory acquisition, provisioning and power measurement. The checksummed logs support score reproduction and software comparisons. They contain no measurements of energy consumption.

## Purpose

Measure whether NeuroGenesis learns useful behaviour, its computational cost, and which mechanisms contribute. Results must be reproducible and resistant to leakage.

## Required reporting

For every run record repository commit, experiment identifier, complete configuration, random seed and independent seed count, training episodes, environment version, hardware, runtime, peak memory, throughput, learning curves, final metrics and any failed or excluded runs with reasons.

Report mean, standard deviation and per-seed values. Use confidence intervals where appropriate. Do not report only the best seed.

## Capability metrics

| Capability | Suggested measurements |
|---|---|
| Association | Accuracy, trials to criterion, retention |
| Prediction | Cross-entropy or task-appropriate loss, calibration |
| Memory | Delayed recall, intrusion rate, interference |
| Transfer | Held-out composition accuracy, transfer gap |
| Adaptation | Trials to recover after environment change |
| Continual learning | Average accuracy, forgetting, backward transfer |
| Action selection | Reward, success rate, sample efficiency |
| Stability | Activity range, saturation, collapse frequency |

## Baselines

At minimum compare with a random/untrained agent, a fixed or simple heuristic policy, lookup or nearest-neighbour memory where relevant, ablated NeuroGenesis variants, and a small conventional neural baseline where meaningful.

Match training data, interaction budget and compute as closely as possible. Disclose any mismatch.

## Leakage controls

- Generate held-out combinations from a documented split procedure.
- Keep evaluation seeds and test labels out of tuning loops.
- Audit environment code for shortcuts that reveal target answers.
- Freeze benchmark definitions before final runs.
- Version datasets and environments.
- Use fresh held-out tasks for transfer claims.

## Performance metrics

Measure wall-clock training/inference time, steps per second, cells and synapses updated per second, peak RAM/VRAM, state size and scaling with network size. For energy comparisons, measure directly or disclose estimation method and uncertainty.

## Evidence thresholds

Set numerical thresholds per experiment before running it. A general result should include improvement over untrained control and relevant baseline, repeatability across seeds, ablation evidence for the claimed mechanism, and success on held-out data.

There is no universal score that establishes intelligence. Scope claims to tested environments and capabilities.
