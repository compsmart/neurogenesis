# NeuroGenesis 02 experiment plan

Recorded before implementing or scoring this version on 29 December 2026. Preserve Lab 01 and its earlier results as the reference. This experiment uses a harder, related task with four action channels. Compare policies on the new task directly. Historical percentages come from a different dataset.

## Implementation order

1. Build a persistent context circuit using recurrent spiking cells. Compare it with the original decaying trace at delays of 4, 40 and 128 ticks. Measure both accuracy and missing responses.
2. Grow sensory-to-binding projections on novel coincidences. Learn motor connections from chosen-action feedback. Reuse inactive slots first and prune under pressure. Test recall after extra learning, reversal in place, and interference above capacity.
3. Learn to predict missing links during offline training. Use spiking units that share parameters across candidate actions. Their inputs are local coactivation and firing counts from replay. Give the learner only the selected action's scalar outcome. No policy receives a rule ID, answer key or missing-pair flag. Freeze the shared weights before evaluation.
4. Compose previously learned links in new sequences. Route each step explicitly and measure final answers. This tests execution of a supplied sequence. Discovering a plan is outside the experiment.
5. Benchmark a direct lookup, a rule-aware elimination solver, a conventional network on the same local features and a Transformer on the same demonstrations. Include interventions that disable the new pathways. Package the scripts, weights, verification and an offline interactive version.
6. Run CPU checks and then rent one verified GPU at a time on Vast.ai. Keep the aggregate spend under the remaining credit. Destroy the rented instance after retrieving results and check the account.

## Frozen tests and decisions

- Use disjoint streams for training, development and evaluation. Final evaluation starts at seed 8200001. Train three initialisations on four-action worlds. Evaluate on at least 256 fresh worlds per primary condition. Each world has its own action mapping. Model weights stay frozen while reward-driven sensory memory learns that world's examples.
- Separate direct recall, missing-link elimination, many-to-one mappings, ambiguous evidence, exceptions and a balanced no-information control. Audit confidence on errors. Success on bijections alone cannot justify a general intelligence claim.
- Test one, two, four and eight instructed steps. Check six-action generalisation without retraining the shared local model. Report unsupported model sizes explicitly.
- Run a capacity test with both sufficient slots and forced eviction. Report the cost of growth. A network that overwrites old memories without reporting it fails this test.
- Aim for at least 95% recall at 128 ticks, at least 95% old-task retention within capacity and at least 90% one-step elimination on new bijections. Aim for 80% after four steps. Require chance on counterbalanced uninformative data. These are engineering goals. Report failures as well as passes.
- Report synchronised training and evaluation timings, model sizes and limitations. A claim of general advantage would require an improvement over strong controls at comparable cost on multiple tasks. Power efficiency requires separate measurements. Repeating the same worlds across training seeds does not multiply the independent test count.
