# Benchmarks and evaluation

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
