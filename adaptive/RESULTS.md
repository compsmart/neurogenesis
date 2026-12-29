# NeuroGenesis 02 · Vast.ai validation

29 December 2026

**Decision** — Keep the growing memory and learned predictor as research components. The simulator retained delayed cues and transferred a simple rule to new inputs. The strongest comparison models matched it. The next experiment should make the circuit decide when to check a prediction, especially after a rule change. More cells alone would leave the main failure intact.

## Frozen tests

We ran 512 independently generated worlds per primary condition. Each world contains fresh random mappings. The three training seeds (31, 71 and 151) used identical evaluation worlds. See the [original plan](PLAN.md) and [reproduction instructions](README.md#reproduce). All three seeds produced the counts shown below. Each world contributes once per condition, except in the balanced control where each has four possible labels. The four-action clean task withholds one source and its destination. Three demonstrations identify the missing action if the mapping is one-to-one. The learner receives the query and replay counts. It gets no indication of whether that assumption holds.

| Test | Spiking predictor | Matched conventional network | Transformer | Explicit solver |
|---|---:|---:|---:|---:|
| Direct recall | 512/512 | 512/512 | 512/512 | 512/512 |
| Missing link, four channels | 512/512 | 512/512 | 512/512 | 512/512 |
| Missing link, six channels | 512/512 | 512/512 | Fixed input size | 512/512 |
| Known many-to-one link | 512/512 | 512/512 | 512/512 | 512/512 |
| Hidden exceptions only | 0/512 | 0/512 | 0/512 | 0/512 |
| After teaching exceptions | 512/512 | 512/512 | 512/512 | 512/512 |
| Random mixture, about 10% exceptions | 453/512 | 453/512 | 453/512 | 453/512 |
| Eight clean steps | 512/512 | 512/512 | 512/512 | 512/512 |
| Four steps with possible exceptions | 430/512 | 430/512 | 430/512 | 430/512 |
| Eight steps with possible exceptions | 381/512 | 381/512 | 381/512 | 381/512 |
| Balanced no-information control | 512/2,048 | 512/2,048 | 512/2,048 | 512/2,048 |

An untrained spiking readout at seed 31 scored zero on the four-action missing-link test. Direct lookup without a shared rule and the spiking predictor with replay erased each scored 121/512. The 90% clean transfer target was met. In the ambiguous two-missing case the spiking model scored 241/512, close to the 50% expectation when two destinations remain equally plausible. When an observed collision made the missing label independent and uniform, scores were 127–132/512 across training seeds.

The hidden-exception test deliberately contradicts the apparent rule. Its visible evidence is indistinguishable in distribution from a regular mapping. The seed 31 predictor was wrong on every hidden exception with mean top score 89.0%. The changed answer becomes learnable once feedback is given. The 100% corrected score uses up to four trials for each side of the new pair. It does not measure one-shot correction.

Paths use a supplied sequence of independently learned mapping banks and greedy routing. The first step queries a missing source. Later queries may be directly observable. Accuracy on mixed paths declined from 88.9% to 85.9%, 84.0% and 74.4% at one, two, four and eight steps. The 80% four-step target was met. Path confidence in the raw data is the last step's score. It can substantially overstate the reliability of the entire answer.

## Memory and growth

| Intervention | Observed result |
|---|---:|
| Active loop after 128 ticks | 3,072/3,072 correct |
| Decaying trace after 128 ticks | 3,072/3,072 silent |
| Structural recruitment disabled | 3,072/3,072 silent |
| Old task retained after a second task, 12 slots | 3,072/3,072 |
| Old task retained after a second task, 8 slots | 1,024/3,072 |
| New task after a reversal, 12 slots | 3,072/3,072 |
| Unchanged task after that reversal | 3,072/3,072 |

Both 95% memory goals were met under sufficient capacity. With eight slots, four of six older associations were evicted per world. Reversal within the 12-slot bank changed accuracy on the updated task from zero on the first pass to 33.2%, 66.6% and 100% on the next three passes.

A separate growth experiment ran 128 independent streams. Each started with eight binding slots, doubled when full and stopped at 256. At the final check all 32,768 associations were recalled with no evictions. GPU elapsed time was 1.67 s including acquisition and intermediate probes. The streams share no learned memories with one another. The result establishes bounded growth on unique discrete cues. Realistic biological growth, energy use and human-scale simulation remain untested.

## Timing

Primary RTX 3090 medians across the three initialisations. Training includes 800 updates of 192 examples. Query latency covers a batch of 512 prebuilt replay matrices, excluding the common memory acquisition cost. This is an interaction-matched comparison. The implementations have different computation and size.

| Predictor | Learned parameters | Training seconds | Batch milliseconds |
|---|---:|---:|---:|
| Spiking | 225 | 3.945 | 1.763 |
| Conventional SiLU network | 225 | 1.681 | 0.587 |
| Transformer | 38,884 | 5.842 | 1.363 |

The spiking predictor trained faster than this Transformer and evaluated more slowly. The matched conventional network was faster at both stages. The spiking parameter count excludes each world's adaptive memory. No architectural superiority or energy saving can be inferred.

## Follow-up optimisation on a second RTX 3090

We froze the seed 31 readout, precomputed its firing responses, and compared the two implementations within the same process on fresh data. There were zero changed decisions among 64,512 comparisons across six task types and four to 32 channels. The largest absolute probability difference was below 0.00000005. The clean missing-link task remained perfect for each channel count. These comparisons cover six task types per batch configuration and include repeated source patterns across tests. The comparison count measures software agreement.

| Actions | Batch | Simulated ms | Cached ms, prechecked | Cached ms, checks included | Explicit solver ms |
|---:|---:|---:|---:|---:|---:|
| 4 | 512 | 1.283 | 0.272 | 0.486 | 0.262 |
| 4 | 8,192 | 1.311 | 0.279 | 0.498 | 0.271 |
| 6 | 512 | 1.308 | 0.273 | 0.488 | 0.264 |
| 8 | 512 | 1.299 | 0.274 | 0.488 | 0.264 |
| 16 | 512 | 1.296 | 0.276 | 0.497 | 0.265 |
| 32 | 512 | 1.290 | 0.277 | 0.501 | 0.268 |

The four-channel table costs 2,000 bytes and took about 0.89 ms to build. At 32 channels this rose to 574,992 bytes and 3.14 ms. For 512 four-action queries, prechecking the input contract gave 4.72× faster scoring. Including checks gave 2.64×. The explicit solver remained slightly faster on this workload. The follow-up timings use a different physical rental from the primary comparison. They should only be compared within this table.

## Reproducibility

The first run trained all nine learned policies, checked the memory and scored the controls. The second benchmarked the optimisation using the first checkpoint. The remote code digests and both compressed result digests were checked. CPU runs independently reproduced the primary spiking decisions on the key comparisons and the memory counts. The Transformer differed on some ambiguous inputs. The tests are synthetic and the development runs informed training design. No claim is made about unrelated tasks.

## [Next experiment](../docs/ROADMAP.md#next-experiment)

Measure whether verification improves reliability under a fixed feedback budget. Give agents a small number of paid checks, let them decide which answers to verify and record the cost per correct answer. Include changing rules that can be detected from earlier mistakes, hidden exceptions with no warning, context distractors and overlapping cues at a fixed memory size. Compare with a confidence threshold, an explicit solver and a matched conventional network on the same budget. Report abstentions, wrong confident answers and retention per slot. Require an improvement in accuracy per unit of feedback before increasing the scale.
