# Scientific basis and reading

## Position

NeuroGenesis borrows ideas from neuroscience and computational neuroscience. It is not a validated brain model. Biological terms in the code describe abstractions unless a mechanism has been quantitatively validated against experimental data.

## Relevant concepts

### Neuron and network dynamics
Neurons integrate inputs and generate electrical activity; network behaviour depends on connectivity, timing, cell diversity and circuit state. A practical simulator may begin with simplified point-neuron dynamics, then add detail only when needed.

### Synaptic plasticity
Activity-dependent synaptic change is a family of mechanisms, not one universal learning rule. Hebbian learning, spike-timing-dependent plasticity and neuromodulator-dependent plasticity provide useful hypotheses, each with important context and limitations.

### Inhibition and homeostasis
Inhibitory circuits shape activity, timing and competition. Homeostatic processes help regulate network activity over longer timescales. Both are candidates for preventing runaway excitation or loss of responsiveness.

### Neuromodulation
Dopamine, acetylcholine and noradrenaline influence learning, attention, motivation and state. Their functions are context-dependent; a scalar reward signal is not a complete dopamine model.

### Hippocampal memory and replay
Hippocampal circuits are implicated in episodic memory and rapid relational learning. Replay and consolidation are active research areas. A simulated replay buffer is an engineering analogy, not proof of biological equivalence.

### Predictive processing
Predictive coding and related theories propose that nervous systems use predictions and prediction errors in perception and action. These are influential frameworks, not settled explanations of all brain function.

## Starting references

- Hebb, D. O. (1949). *The Organization of Behavior*. Wiley.
- Bi, G. and Poo, M. (1998). Synaptic modifications in cultured hippocampal neurons: dependence on spike timing, synaptic strength, and postsynaptic cell type. *Journal of Neuroscience*, 18(24), 10464–10472.
- Gerstner, W., Kistler, W. M., Naud, R. and Paninski, L. (2014). *Neuronal Dynamics: From Single Neurons to Networks and Models of Cognition*. Cambridge University Press. https://neuronaldynamics.epfl.ch/
- Dayan, P. and Abbott, L. F. (2001). *Theoretical Neuroscience*. MIT Press.
- Sutton, R. S. and Barto, A. G. (2018). *Reinforcement Learning: An Introduction* (2nd ed.). MIT Press. http://incompleteideas.net/book/the-book-2nd.html
- Hasselmo, M. E. (1999). Neuromodulation: acetylcholine and memory consolidation. *Trends in Cognitive Sciences*, 3(9), 351–359.
- Buzsáki, G. (2015). Hippocampal sharp wave-ripple: a cognitive biomarker for episodic memory and planning. *Hippocampus*, 25(10), 1073–1188.
- Rao, R. P. N. and Ballard, D. H. (1999). Predictive coding in the visual cortex: a functional interpretation of some extra-classical receptive-field effects. *Nature Neuroscience*, 2, 79–87.

## Scientific practice

For each mechanism, identify the biological observation motivating it, the computational abstraction, what is omitted, a behavioural prediction, and a test against ablation and alternative explanations.

Do not retrofit a neuroscience story to a result after the fact. A mechanism earns its place through explanatory or predictive value, not biological-sounding naming.
