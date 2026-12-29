# NeuroGenesis on an RTX 3090

**Decision for the next experiment** — Keep the current circuit as a baseline. Spend the next development cycle on learning relationships across inputs before renting a larger GPU. The original circuit learned all familiar cues. The gain on missing combinations came from a rule added after training. A simple lookup table using the same rule tied the circuit when we balanced the action labels.

## What ran

The GPU ran 226 separate 150-cell simulations together, plus controls. Each policy received 128 training trials per world, or 28,928 interactions per pass. The original simulator and the GPU port produced identical hashes of 1,280 observations, chosen actions and motor spike counts across ten reference seeds. All four GPU runs produced the same per-world scores. Timing repeats reuse the same data.

The first cloud run had truncated output records. We repeated the run with smaller records, recovered the complete score arrays, and verified the result digest. Only that complete run is used here.

This experiment used the [Lab 01 engine](../brain.js). The [Lab 02 results](../adaptive/RESULTS.md) use a different task and a separately trained predictor.

## GPU outcomes

Values are correct responses / probes. Familiar cues use a new background. The remaining columns test combinations omitted from training. The table and Transformer controls use successful actions to build a shared association matrix. The enhanced spiking model constructs it from the change in its synaptic weights. See [the methods](README.md) for the observation budget and splits.

| Policy | Familiar, stress | Earlier audit | All permutations | Random stress | No rule |
|---|---:|---:|---:|---:|---:|
| Original circuit | 672/672 | 16/48 | 18/48 | 32/96 | 16/48 |
| Circuit with shared associations | 672/672 | 42/48 | 48/48 | 81/96 | 16/48 |
| Circuit with deliberately misaligned links | 672/672 | 4/48 | 0/48 | 11/96 | 16/48 |
| Table | 672/672 | 16/48 | 15/48 | 35/96 | 16/48 |
| Table with shared associations | 672/672 | 42/48 | 48/48 | 75/96 | 16/48 |
| Tiny Transformer | 459/672 | 8/48 | 15/48 | 31/96 | 16/48 |
| Tiny Transformer with shared associations | 470/672 | 32/48 | 40/48 | 63/96 | 16/48 |
| Tiny Transformer with replay | 535/672 | 13/48 | 19/48 | 32/96 | 16/48 |
| Tiny Transformer with replay and shared associations | 539/672 | 36/48 | 40/48 | 60/96 | 16/48 |

The circuit adapted after all correct actions changed. After 256 further training trials per reference world it scored 233/240 (97.1%). The long-delay test exposed a failure of short-term memory. With a 40-tick gap, all 240 probes produced zero motor spikes. A random tie-break still returns an action.

## Why the apparent advantage disappeared

In the random stress suite the enhanced circuit scored 84.4% and the enhanced table 78.1%. The circuit won 12 paired cases and lost six, with 78 ties. The two-sided exact McNemar p-value is 0.238. These exploratory data provide little evidence for a reliable difference.

We reconstructed the 96 worlds locally with the original JavaScript circuit. The independent reimplementation of the weight readout and both table controls matched all four GPU policies' correct/incorrect outcomes for every world. We then rotated the action names through three assignments per world, keeping the seed and observation stream fixed. These are paired diagnostic tests on the same 96 worlds.

| Evidence for the missing association | Original labels, circuit | Original labels, table | Balanced labels, circuit | Balanced labels, table |
|---|---:|---:|---:|---:|
| Another shape demonstrated the link | 64/64 | 64/64 | 192/192 | 192/192 |
| No direct demonstration | 17/32 | 11/32 | 32/96 | 32/96 |
| Total with sharing | 81/96 | 75/96 | 224/288 | 224/288 |

Both methods used their original guesses when a link was absent. The unmodified circuit's response to each omitted input stayed the same across all three label rotations, even as the correct answer changed. That explains the chance score. The extra readout only transfers demonstrated links.

**An opportunity for reasoning by elimination** — With three actions, two different demonstrated links can determine the third if the mapping is one-to-one. We added a local diagnostic that explicitly assumes this property and checks all six permutations against the training evidence. It abstains if the remaining candidates disagree on the answer. It got 89/96 right with seven abstentions, or 267/288 with 21 abstentions after balancing. These figures count abstentions as unsolved. This is a hand-coded baseline tested after seeing the GPU results. It has a stronger prior than the association readout and would be inappropriate for arbitrary mappings.

## Compute and limits

| Training loop | Warm median seconds per 226-world batch |
|---|---:|
| Table | 0.0276 |
| Tiny Transformer | 0.6735 |
| Tiny Transformer with replay | 0.7206 |
| Spiking circuit | 1.7324 |

The circuit took 2.57 times as long as the plain Transformer and about 63 times as long as the table. These timings exclude the shared readout and evaluation. They compare these implementations under equal interaction budgets. The circuit uses double precision, the Transformer uses single precision and the table exploits deterministic rewards. The tiny Transformer is untuned and has much lower familiar-cue accuracy. Time to matched accuracy, power and energy remain unmeasured.

This validates a narrow form of reward learning and an engineered transfer mechanism. It provides no evidence of general reasoning, biological fidelity, autonomous growth or a scaling advantage over Transformers. None of these runs increased the number of cells in a connected circuit.

## Next decision

Freeze a new test set before training. Mix bijections, many-to-one relationships and exceptions. Score direct reuse separately from cases requiring elimination. Report coverage, errors on ambiguous cases, and retention after rule changes. Compare a learned mechanism with the table, the explicit solver and a tuned small neural baseline under matched interaction and compute budgets. A larger connected circuit is worth testing if its learned relationships improve on those controls on unseen worlds.
