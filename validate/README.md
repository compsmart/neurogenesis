# NeuroGenesis GPU validation

This experiment tests a reward-trained circuit and an additional way of combining associations across contexts. It runs separate policies in parallel. Each policy has 150 modelled cells. Combining many runs in one batch does not create one larger brain.

Read [the results](RESULTS.md) for the decision, balanced control and costs. Run the following commands from the validate directory. The [JavaScript reference](../brain.js) is one directory above it.

## Verify the archived results

```sh
python verify.py
python summarise.py gpu-results.json
node reference.js
python support.py
```

The first two commands use only the Python standard library. The third uses Node.js 24 to check the reference trace. The fourth uses Python and Node.js to reproduce the additional local controls, overwriting counterbalance-results.json. It checks all four relevant GPU outcomes per stress world against the independent JavaScript and table implementations. It also reproduces the diagnostic that assumes a bijection. The saved GPU log contains the compressed score records and training times. The archive includes per-world scores and the reference digest. Raw voltage traces were outside the scope of this measurement.

## Repeat the experiment

Use Python 3.10+ and PyTorch 2.5.1. The GPU run used the container image `pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime`. No rental credentials, cloud client or internet access are required by the experiment.

```sh
python experiment.py --repeat --save
python summarise.py local-results.json
```

For a CPU reference, run `python experiment.py --cpu --save`. The output file is overwritten by each invocation. For the supplied results, run `python summarise.py gpu-results.json`. The compressed stdout records allow a log collector to retrieve all counts even if lines are truncated at 500 characters. The human-readable JSON files have been decoded for you.

The reference brain.js comes from the [tested checkout](https://github.com/compsmart/neurogenesis/tree/13af268197490ab3727574ea72122a7f134bf7e2). Running `node reference.js` regenerates the expected digest from the original JavaScript simulation. Each row contributes the shape, context, background, action and three motor spike counts. The digest covers all 128 training trials for each of ten reference seeds. The digest checks these observable results. Internal voltages are outside its scope.

## What was measured

Every policy gets the same 128 observations per world, chooses its own actions, and receives only the scalar reward for the chosen action. The benchmark checks each of the eight shape/context pairs once with exploration disabled. Evaluation is frozen. Primary tests use background 3, which never appeared during training. The familiar-background comparison uses background 0. No prompts, pretrained models or external answers are involved.

| Suite | Worlds | Design |
|---|---:|---|
| Original | 10 | All eight cues trained. Also re-run after shifting every reward by one action for another 256 trials. |
| Audit | 24 | Eight seeds with three balanced action relabellings each. Two pairs withheld per world. The common context change is a cyclic permutation. |
| Permutation | 48 | All six permutations crossed with each of eight possible single held-out pairs. The remaining three complete shapes demonstrate all three action correspondences. |
| No rule | 48 | Sixteen sets of three identical training histories with different correct held-out answers. Any deterministic learner respecting the split should get exactly one in three. |
| Stress | 96 | New seeded worlds. The permutation and base actions are independently sampled. One held-out pair per world. Some worlds lack the evidence to transfer. |

These are synthetic development tests. The audit and permutation suites were used while developing the harness. Stress worlds were added before the GPU runs and their initial CPU scores were visible before cloud execution. Repeated timings do not count as new seeds.

## Models and controls

- **spike** reproduces the original circuit with batched PyTorch tensors. Sensory spikes are scheduled exactly for the tested zero-dropout trials. The 64 binding, eight inhibitory and 30 motor cells are stepped explicitly. Double precision is used. The pulse delay, refractory period, context trace, local plasticity and exploration match the repository defaults. No graph growth is attempted.
- **weights_relay** is the experimental addition. It detects which motor pool gained the most positive synaptic strength relative to initial weights at each binding group. For every shape with evidence in both contexts it adds the outer product of those two motor winners to a shared 3 by 3 association matrix. When a group has no positive change, the opposite context can vote via the matrix or its transpose. Without support, the original action stands. This is a designed post-training readout. It assumes paired contexts and a shared relationship. It does not get the missing-pair list, action permutation, test labels or reward history. It can override a motor decision. The design is distinct from spontaneous reasoning in the original cells.
- **weights_wrong_link** rotates the learned matrix rows by one position before testing. This deliberately misaligns the links. This intervention tests a specific wiring error.
- **relay** uses records of rewarded choices from the circuit. The table and Transformer versions with the same suffix also use their own rewarded actions. The **shuffled_relay** control rotates those rows.
- **table** tries actions in order until successful, then keeps that answer. Its explicit memory and elimination policy suit deterministic feedback. It has a different exploration policy to the neural methods.
- **transformer_0** is a randomly initialised one-block, one-head, width-12 Transformer with 1,320 parameters per policy. It predicts three rewards from four tokens. Training uses only the chosen reward, mean squared error and Adam at 0.01. **transformer_15** also samples up to 15 prior interactions each update. Both use float32, the same exploration draws as the circuit and no external pretraining. They see the context alongside the shape at decision time. They are small untuned baselines. This comparison cannot rank general Transformer architectures.

## Reading the numbers

Each metric in the JSON is an array containing hits, number of probes and per-world hit counts. The stress world is the unit for paired comparisons. The two-sided exact McNemar tests are descriptive and unadjusted for multiple comparisons. Results on the other suites use correlated resamplings and should not be pooled as independent evidence.

Training times are synchronised wall seconds per 226-world batch in the order circuit, table, Transformer without replay and Transformer with replay. The first run includes cold-start effects. The subsequent three repeat the same seeded workloads. Times include training-loop bookkeeping but exclude setup, evaluation, readout construction, provisioning and code transfer. Algorithms use different precision, update costs and exploration. No direct energy measurements were made. Peak bytes are the maximum PyTorch tensor allocation for the process. It cannot establish total device usage or separate memory costs per model.
