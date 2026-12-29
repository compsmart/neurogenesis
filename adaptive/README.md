# NeuroGenesis 02 · Adaptive memory

An experimental spiking learner with a growing memory, a learned association predictor and an offline teaching lab. This is a new research implementation alongside [Lab 01](https://github.com/compsmart/neurogenesis/tree/13af268197490ab3727574ea72122a7f134bf7e2). The [original simulator](../index.html) remains available. It has no language model, human anatomy, consciousness model or autonomous planner.

## Try it in under a minute

Download the [standalone HTML file](../NeuroGenesis-Adaptive.html) using GitHub’s download button and open it locally in a modern browser. It contains the trained weights and needs no server, accounts or network. The browser runs a small JavaScript implementation of the memory and original eight-tick spiking predictor. It uses a different random stream for exploration. The first example has three known pairs and a hidden fourth pair.

1. Choose **Check answer** to compare the inferred action with the withheld response. The UI can display target labels. The predictor only receives the recall matrix and query index.
2. Choose **Add exception**, then **Check answer** again. The same evidence produces the same prediction even when the scoring rule has changed.
3. Choose **Teach queried pair**, then **Check answer**. The circuit now has evidence of the exception. Solid lines show memory and dashes show a confident prediction.
4. Disable the three-cell loop at 128 ticks. Lower the delay to four ticks to recover the stored responses. The probe leaves weights intact.
5. Restrict memory to four cells. Watch the eviction counter and inspect which pairs remain. Changing capacity or using **Train selected** starts a fresh local memory. **Teach queried pair** changes the running memory.
6. Six or eight channels reuse the four-action training weights. The interface flags normalised scores below 75% as uncertain. The benchmark always takes the best-scoring action and separately reports confidence.

See [PLAN.md](PLAN.md) for the initial protocol and [RESULTS.md](RESULTS.md) for decisions and limitations.

## Reproduce

Run these commands from the adaptive directory. Verification uses the Python 3.10+ standard library. The numerical tests and training require PyTorch 2.5.1. The GPU runs used pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime on two separate RTX 3090 rentals. CPU results used PyTorch 2.5.1+cpu. The scripts run on the machine where you start them. They require no Vast.ai credentials.

```sh
python verify.py
python -m unittest -v
node test_circuit.js
python build.py
python experiment.py --quick --cpu --save quick.json
```

The quick check uses 20 updates and development worlds. The full run uses 800 updates, 192 examples per update and three training seeds. Choose the CPU or CUDA command for your machine.

```sh
# CPU
python experiment.py --cpu --save local-cpu.json
python frozen.py --cpu --save local-cpu-speed.json

# NVIDIA GPU with CUDA
python experiment.py --save local-gpu.json
python frozen.py --save local-speed.json
```

The speed test always loads the archived GPU weights. To recreate the single-file follow-up job, use `python bundle.py > follow.py`. The JavaScript tests ran on Node 24. The optional `node browser.cjs` test requires Playwright with Chromium installed. Set CHROMIUM to override the browser executable. The test exercises 1380 px and 390 px viewports. It uses no remote browser service.

The JSON files contain the primary CPU and GPU results and the follow-up timings. Files ending in .log contain filtered experiment output including the compressed GPU records. The verifier checks the source hashes, payload digests, counts, CPU agreement on the main spiking tests and acceleration comparisons. These checks detect corruption and inconsistency. They cannot provide independent hardware attestation. In each test record, interpret hits as a hexadecimal integer, convert to binary and pad on the left with zeros to n bits. Each bit marks one correct decision. All three initialisations use the same test worlds. Some transformer outcomes can vary across hardware.

## Mechanisms

**Working memory.** A context starts a spike in a three-cell ring. A one-tick refractory gate, a leak of 0.72 and recurrent drive of 1.14 circulate the spike. The simulator uses one representative active ring for the batch since every trial at the same delay has the same phase. The input supplies the identity of the active context. The simulation tests persistence of a clean pulse. It does not simulate interference between several simultaneous contexts. The comparison replaces the ring with the original 0.965 decay and a 0.36 threshold.

**Structural learning.** A spike from the active context and a spike from the object contribute 0.58 each to a binding cell. A match crosses threshold 1. A novel coincidence recruits a new cell and two sensory projections. When enabled, capacity doubles up to a stated limit. At this limit the least recently trained entry is replaced. These are allocated model cells and connection masks. Physical cell division and biochemical synapses are outside the model. The sparse connections are implemented with dense tensors for batching.

**Feedback.** A learned suprathreshold motor synapse controls the response. When none is available, exploration tries unvetoed channels in a fixed random priority order. The environment returns one bit on the chosen action. A delayed pre/post eligibility trace adjusts that pathway, clipping weights to [−0.65, 1.12]. Contradicted choices remove old vetoes. With deterministic rewards, four trials per cue can try every action. This explains the excellent acquisition and retention under sufficient capacity. It says little about noisy or continuous observations.

**Association learning.** Replay pairs motor responses to the same object under two contexts. Each candidate receives five engineered currents from the resulting counts. These describe the query-to-candidate coactivation, candidate exposure, query exposure, total activity and excess destination activity. The final three are divided by channel count. A shared bank of 32 leaky integrate-and-fire units runs for eight ticks with soft reset. A linear readout scores its spike rates. Normalised sigmoid scores supply the displayed confidence. There is no explicit permutation solver inside this predictor. Candidate symmetry and the counts supply a strong, task-specific inductive bias.

**Offline training.** Each learned policy sees the same 153,600 four-action synthetic demonstration sets and chosen-action rewards per seed. The replay matrices for this stage are generated directly from demonstration pairs. At evaluation the memory actually learns the visible pairs via trial and error, then builds the matrices from its responses. The harness asserts equality with the observed demonstrations separately from prediction. Offline training uses AdamW with surrogate gradients for spikes and binary cross-entropy on the sampled action. Memory writes during evaluation are local. Only the chosen action receives reward. The shared predictor stays fixed. This is a hybrid learning system.

**Controls.** A conventional 225-parameter network uses the same currents with a SiLU activation. The 38,884-parameter Transformer uses two layers, four heads and width 48, with one token per source row and a query token. It is fixed to four actions. The lookup and explicit solver also share the same memory output. Lookup defaults to a uniform score when no association is visible. The solver excludes occupied destinations under a one-to-one prior when consistent. Ties use the first index. A repeated-label control tests how this interacts with chance.

**Optimisation.** For a fixed number of channels and fixed weights, there are finitely many possible inputs. Frozen precomputes the score at every discrete combination. Each valid row in the replay matrix must be binary and have at most one outgoing link. Use Frozen for validated calls. The internal fast path assumes this contract. Recompile after changing weights or channel count. The table stores four times (channels + 1) cubed float32 scores. Its cubic growth and the finite input alphabet constrain where the optimisation makes sense.
