# Lab 04 · Fixed-budget learning experiment

Written before implementation and final scoring. Lab 03 is the reference at [04785bc](https://github.com/compsmart/neurogenesis/commit/04785bc139951d68719743dab195e9941c0831b3). The proposal tests two ingredients of learning from experience. There is no assumption that either will lead to general intelligence.

## A. Can ordinary experience change how the agent answers new questions?

Start with no relation rules. Provide ordinary English statements. Allow the learner to find patterns relating two directed links to a third. A proposed relation needs six distinct supporting or contradicting subjects and a smoothed vote of at least 80% before use. Missing information is unlabelled. Neither questions nor inferred conclusions can be training data. Keep the grammar and decoder frozen.

1. Repeat the Lab 03 failure with 100 held-out comparisons. Score direct recall, correct inference, abstentions and reverse errors after 0, 1, 5, 6, 10, 100 and 1,000 complete examples. Use the same input for both versions. Then give both versions one labelled lesson and one incompatible lesson.
2. Teach new relationships in sequence, using different combinations of predicates. Score new names and earlier tasks after each chapter. Include shuffled evidence, duplicate sentences, negative statements, local exceptions and previously unseen relation names. Probe longer chains with no external hints.
3. Give active and baseline readers the same budget of verified answers. Start with one worked case per relation. Hold out the rest and reveal only answers to their selected questions. Test with previously unseen subjects, eight consistent patterns and four unreliable patterns. Compare with random selection and rotating evenly across patterns. Use 12 worlds starting at seed 41001 and checkpoints 0, 12, 24 and 48 paid answers. Keep a separate development seed range.

Goals are at least 90/100 correct on unseen clean comparisons by 10 examples, at most 5/100 reverse errors, at least 95% retention within capacity after one contradiction and no rule from duplicates. Compare the number of correct and incorrect answers at equal budgets. Report abstentions separately. An advantage over random selection alone is insufficient evidence of a general exploration advantage.

## B. Can an agent plan using a model learned through its own actions?

Start from an unknown layout of 24 rooms with three action choices per room. Reveal only the current room, chosen action and room reached. Allow a fixed planner to search the transition model it learns. Compare exploration directed at unknown actions with random exploration on the same 32 layouts starting at seed 51001. Freeze the model for 32 goal pairs per layout with a true shortest distance of at least three. Score after 0, 24, 72 and 144 actions. Evaluate the final learned models on changed layouts without additional experience.

Aim for at least 80% success within 144 actions on the experienced layouts. Report successes, coverage, shortest paths and transfer failures. This measures route construction from learned transitions. The planning algorithm is supplied.

## Boundaries

Do not tune against final seeds. Keep raw counts, source, seeds, resource limits, run environment and reproduction commands. These tests use a CPU and synthetic data. They do not need cloud access, internet crawling or additional spending. A repeated sentence, a repeated world or a new name is not a new reasoning task.
