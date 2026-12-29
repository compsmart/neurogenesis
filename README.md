# NeuroGenesis

NeuroGenesis is an open research project exploring whether useful learning and intelligent behaviour can emerge from a biologically inspired, cellular cognitive system.

> Can a system built from neuron-like cells, local synaptic adaptation, recurrent circuits, memory mechanisms and embodied interaction acquire reusable skills and demonstrate generalisation without relying on a language model to produce its answers?

This is a falsifiable research question, not a claim that a human brain has been recreated. Biological inspiration supplies hypotheses; measured behaviour supplies evidence.

## Principles

- **Learning, not lookup:** acquire skills from experience rather than hidden task-specific rules or canned responses.
- **No LLM answer generator:** the evaluated agent must produce behaviour from its own state and learned dynamics.
- **Mechanistic transparency:** expose cell activity, synaptic changes, memory, routing and reward signals.
- **Falsifiability:** define success criteria before experiments; report negative results and baselines.
- **Reproducibility:** record seeds, configurations, code revisions, datasets and metrics.
- **Biological humility:** distinguish inspired abstractions from validated neuroscience.

## Run the delayed cue experiment

Download and extract the repository, then open **index.html** in a browser. Click **Test all cues**, **Train 128 trials**, then **Change rule** and train again. Try disabling context retention. Save and load JSON to continue a run.

The first working circuit uses 150 cells and 2,944 synapses. Motor spike counts select actions. A scalar reward changes eligible synapses. See the [model, results and limitations](LAB.md) and [per-seed measurements](results.json).

Run `node --test test.js ui.test.js` and `node benchmark.js` with Node 24. Run `node build.js` to generate a standalone demo that trains on launch.

Both [original prototypes](legacy/) are archived. They used text retrieval for answers. This new experiment demonstrates a bounded association task. The wider v1.0 research architecture remains a proposal.

## Proposed architecture

1. Cellular units with membrane-like state, activation dynamics and configurable cell classes.
2. Synapses with weights, delays, eligibility traces and local plasticity.
3. Dendritic compartments for nonlinear integration.
4. Excitatory and inhibitory populations with homeostatic regulation.
5. Neuromodulatory signals for reward, salience and learning control.
6. Recurrent cortical-style circuits for hierarchical and temporal processing.
7. Hippocampal-style episodic memory and replay.
8. Thalamic-style routing and attentional gating.
9. An environment supplying observations, actions and consequences.

These are testable engineering abstractions, not one-to-one anatomical equivalents.

## First milestones

- Establish a deterministic, inspectable cellular simulation core.
- Demonstrate stable activity and controllable plasticity.
- Learn simple associations from interaction.
- Demonstrate delayed recall and sequence prediction.
- Test compositional generalisation on held-out combinations.
- Compare against appropriate simple and conventional neural baselines.
- Run ablations to establish which mechanisms contribute.

## Repository guide

- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Experiments](docs/EXPERIMENTS.md)
- [Benchmarks](docs/BENCHMARKS.md)
- [Scientific basis](docs/SCIENTIFIC_BASIS.md)
- [Contributing](CONTRIBUTING.md)

## What would count as progress?

Memorising training examples is not enough. Strong evidence would include learning from interaction, retaining information, using learned components in novel combinations, adapting when the environment changes, and outperforming appropriately matched baselines.

No single benchmark proves intelligence. Results should be reported as a portfolio of capabilities, with limitations explicit.

## Licence

The project licence should be selected by maintainers before accepting external contributions. Until then, check the repository's licence status before redistributing code.
