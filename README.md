# NeuroGenesis

NeuroGenesis is a research project on learning through local feedback, working memory and spiking circuits. The experiments ask when a system can reuse what it learned to answer a new question. Each lab runs offline and exposes the mechanisms behind its answers.

## Try learning from experience

[Download the Lab 04 HTML file](https://raw.githubusercontent.com/compsmart/neurogenesis/main/NeuroGenesis-Growth.html) and open it locally. Choose **Read 6 cases** to see a comparison rule form from plain statements. Add a counterexample or teach a different pattern. Switch to **Explore** to watch an agent learn which doors lead to which rooms.

The reader answered 100/100 held-out comparisons after six complete cases, the programmed minimum. The explorer solved 1,024/1,024 routes after mapping its worlds and only 33/1,024 when the layouts changed. These are separate experiments. The rule search and route planner are programmed.

[Lab 04 guide and failures](growth/README.md) · [Evaluation plan](growth/PLAN.md) · [Per-seed results](growth/results.json)

## Try the English lab

[Download the Lab 03 HTML file](https://raw.githubusercontent.com/compsmart/neurogenesis/main/NeuroGenesis-English.html) and open it locally. Pick **Teach this lesson** and ask “Does Max need food?” Open **Evidence** to inspect the sentences supporting the answer. Use **Read text** to teach your own facts or load the four [sample texts](english/lessons/) together.

A small spiking predictor scores paths and another generates short clauses. A programmed grammar extracts the facts. The reader passed 384 controlled checks built from six repeated forms and 13 of 20 broader questions. It still needs an explicit worked example to enable comparison chaining.

[English guide](english/README.md) · [Evaluation data](english/results.json) · [Spoken sample](NeuroGenesis-English.wav)

## Try adaptive memory

[Download the Lab 02 demo](https://raw.githubusercontent.com/compsmart/neurogenesis/main/NeuroGenesis-Adaptive.html) and open the saved HTML file in a browser. You can also [download the repository](https://github.com/compsmart/neurogenesis/archive/refs/heads/main.zip), extract it and open **NeuroGenesis-Adaptive.html**. The demo includes a trained checkpoint. No installation, GPU or API key is required.

1. Choose **Check answer** to test the missing fourth pair. Solid lines show what the circuit remembers. The dashed line shows its prediction.
2. Choose **Add exception** and check again. The target changed, but the circuit still has the same evidence.
3. Choose **Teach queried pair** and check again. Reward updates the local memory while the shared predictor stays fixed.
4. Switch off the three-cell loop at 128 ticks, then shorten the delay to four ticks. The stored associations become accessible again.

[Lab 02 guide](adaptive/README.md) · [Experiment plan](adaptive/PLAN.md) · [GPU results](adaptive/RESULTS.md) · [Next experiment](docs/ROADMAP.md#next-experiment)

## What the tests showed

We trained a spiking predictor on four-action demonstrations and evaluated it on fresh synthetic worlds. The same 512 worlds per condition were reused across three initialisations. These are counts per seed. The test harness supplies the sequence of mappings for multistep tasks.

| Lab 02 test | Correct | What it tests |
|---|---:|---|
| One missing link in a one-to-one mapping | 512/512 | Completing a relationship from the other three pairs |
| Six actions with the four-action weights | 512/512 | Transfer to a larger set of choices |
| Eight steps with consistent rules | 512/512 | Executing a supplied sequence |
| Eight steps with possible hidden exceptions | 381/512 | How errors accumulate |
| Hidden exceptions before and after feedback | 0/512 → 512/512 | Limits of inference and the effect of teaching |

The matched conventional network, a small Transformer and a hand-written solver tied the spiking predictor on the main four-action tasks. The conventional network trained and evaluated faster. The spiking model uses engineered inputs and offline gradient training alongside local reward updates. These tests establish narrow transfer under structured rules. General reasoning, biological fidelity and energy advantages remain open questions.

## Reproduce the results

From the repository root, verify both archived GPU runs and the earlier validation with Python 3.10+ and the standard library. Run the JavaScript checks with Node 24.

```sh
python adaptive/verify.py
python validate/verify.py
node adaptive/test_circuit.js
node --test test.js ui.test.js english/test.js growth/test.js
node growth/evaluate.js > growth/local-results.json
node growth/summary.js growth/local-results.json
```

For the Python mechanism tests and retraining, install PyTorch 2.5.1 for your platform. Follow the [CPU and CUDA instructions](adaptive/README.md#reproduce). These commands use local hardware. The repository includes the trained weights, per-world test outcomes, experiment logs and checksums.

## Experiments in this repository

| Experiment | Entry point | Evidence |
|---|---|---|
| Lab 04 · Learning from experience | [Offline lab](NeuroGenesis-Growth.html) and [learner](growth/learner.js) | [Evidence, controls and limitations](growth/README.md) |
| Lab 03 · English | [Standalone HTML](NeuroGenesis-English.html) and [reading engine](english/mind.js) | [Course, tests and limitations](english/README.md) |
| Lab 02 · Adaptive memory | [Standalone HTML](NeuroGenesis-Adaptive.html) and [PyTorch source](adaptive/experiment.py) | [Memory, transfer, baselines and performance](adaptive/RESULTS.md) |
| Lab 01 · Delayed cues | [Open index.html locally](index.html) and [inspect the circuit](brain.js) | [Model and limitations](LAB.md) and [per-seed results](results.json) |
| Lab 01 · Transfer audit | [GPU and CPU benchmark](validate/README.md) | [Counterbalanced tests and controls](validate/RESULTS.md) |
| Earlier prototypes | [Archived demos](legacy/) | Text retrieval supplied the answers in these demos |

Lab 01 uses 150 model cells and 2,944 synapses. Try **Test all cues**, **Train 128 trials**, then **Change rule** and train again. Lab 02 uses a different memory and task. Directly comparing their percentages would conflate those changes.

## Research documentation

- [Current designs and proposed architecture](docs/ARCHITECTURE.md)
- [Roadmap and open questions](docs/ROADMAP.md)
- [Experiments and interventions](docs/EXPERIMENTS.md)
- [Benchmarks and evaluation](docs/BENCHMARKS.md)
- [Scientific basis and reading](docs/SCIENTIFIC_BASIS.md)
- [Contributing](CONTRIBUTING.md)

## Licence

The project licence should be selected by maintainers before accepting external contributions. Until then, check the repository's licence status before redistributing code.
