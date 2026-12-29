# Lab 04 · Learning from experience

Can a learner discover a relationship from ordinary examples and use it on a new case? Can it ask for useful evidence? Can it learn enough about an unfamiliar world to plan a route? This lab tests those questions separately. Its two experiments share a browser page. The reader and the explorer have separate memories.

[Offline demo](../NeuroGenesis-Growth.html) · [Evaluation plan](PLAN.md) · [Raw results by seed](results.json) · [Reader](learner.js) · [Explorer](world.js)

## Try it

Download the HTML file and open it locally. Everything runs in the tab.

1. **Read & reason** starts with two facts about Nova, Fern and Reed. The reader cannot yet answer the question on screen. Click **Read 6 cases**. The six unrelated groups of people supply evidence for a reusable rule. Inspect the supporting path and the count of positive and negative cases.
2. Add one exception. The rule falls below the confidence threshold. Read one more positive case and the rule becomes active again at exactly 80%. To teach the actual answer directly instead, reset and read just one case. Answer the reader's proposed question. Check that the resulting answer is marked **Direct**.
3. Open **Teach your own facts** to paste simple statements. The browser accepts up to 100,000 characters per passage and 4,096 stored facts. Inspect and export memory before closing the tab. The file contains plain text, including what you taught it.
4. In **Explore**, observe a single step, then try 24 or 144. Choose a destination and follow the proposed route. Restart the same map with random exploration. **Move doors** changes the world while keeping old beliefs. If a move leads somewhere unexpected the agent updates that entry and stops to replan.

## What learns

The reader inherits the Lab 03 grammar, the Lab 02 two-channel binding cells and the frozen spiking sentence decoder. The comparison gate, supplied conditional rules and trained Lab 03 path classifier are excluded from this test. Use the separate [English lab](../english/README.md) for those features. Growth is a narrower experiment.

The new learner enumerates pairs of positive, directed facts about three distinct entities. It searches memory for an explicit positive or negative statement connecting the first entity to the third. For each ordered pair of input predicates and each output predicate, each distinct starting subject gets one vote. Conflicting observations for a subject cancel its vote. Repeating the same fact adds no votes. Missing conclusions are unlabelled. An old-style labelled comparison is decomposed into ordinary facts.

A rule activates when there are at least six votes and the larger count plus one, divided by the total plus two, reaches 0.8. The winning sign controls the conclusion. This is a smoothed frequency, with no calibration guarantee. Rule discovery and search are programmed statistical and symbolic operations. The grammar and generation weights remain frozen. The implementation rebuilds its rules from retrieved facts after a write. It has no independent long-term store for rules.

Inference composes up to six edges from left to right. A direct statement wins. A shorter proof takes priority over a longer proof. Opposite signs at the same depth suppress the inferred answer. A negative conclusion cannot extend a chain. Learning reads only direct statements. The question selector proposes an unlabelled endpoint for the most strongly supported inactive pattern. A teacher must supply its label. A response from the model is never automatically recycled as a fact.

The map learner records each observed room, door and destination. Exploration tries a new door, otherwise travels to a room with an untried door using known transitions. Planning uses breadth-first search. The planner and exploration strategy are supplied. The transition table is learned.

## Results

The [plan](PLAN.md) was written before implementation. Its SHA-256 is recorded in the results. The comparisons use the same Lab 03 source as [04785bc](https://github.com/compsmart/neurogenesis/commit/04785bc139951d68719743dab195e9941c0831b3). We added a stronger fixed-block teaching baseline during development, before scoring the final seeds. We also retained a second exception observed during development as a stress test.

### Ordinary statements

Each worked case consists of three statements. Each of 100 held-out subjects has only the two premises. All questions use the same construction with different names. Each row continues from the preceding one.

| Training evidence | Lab 03 correct | Lab 04 correct |
|---|---:|---:|
| 0, 1 or 5 worked cases | 0 | 0 |
| 6, 10, 100 or 1,000 worked cases | 0 | 100 |
| Then one labelled positive example | 100 | 100 |
| Then an incompatible labelled example | 0 | 100 |

Both versions recalled 100/100 direct facts at every checkpoint. All missed inferences were abstentions. Both abstained on every reverse question, so neither learned the converse or its negation. The abrupt change at six reflects the chosen activation threshold. Repeating one case 100 times yielded one vote.

Four successive eight-case chapters taught comparison, two different verb compositions and an unfamiliar comparative, “flinter than”. Each stage added 32 correct answers on new names and retained all earlier skills. The two verb combinations are artificial laws of a toy world. Owning a container does not generally imply holding its contents.

After one contradictory example, 128/128 answers remained correct. The learner also answered all 16 questions at each chain length from two through six, then abstained on all 16 seven-edge chains at its programmed limit. A second exception changed a held-out answer directly and lowered the first rule to 9/12. The system respected the exception and abstained on the remaining 31 comparisons. The original fixed answer key counts the changed answer as wrong. The other 96 answers remained correct.

### Verification budget

Twelve worlds, seeds 41001–41012. Each world has eight consistent signed patterns, four with shuffled balanced signs and one initially labelled case per pattern. The simulator uses opaque relation IDs without an English parser. Each policy can request endpoint labels from the same pool of 49 additional cases per pattern. Held-out endpoints never appear in that pool. Each pattern has eight held-out queries per world. The 768 stable queries represent 96 pattern instances, with repeated names varied within each instance.

| Paid answers per world | Active | Random | Round robin | Fixed blocks of five |
|---|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 0 |
| 12 | 168 | 0 | 0 | 128 |
| 24 | 336 | 32 | 0 | 232 |
| 48 | 720 | 320 | 0 | 576 |

Counts are correct answers out of 768. All other stable queries produced abstentions. All policies abstained on the 384 unreliable queries at every checkpoint. Round robin can give each pattern only four extra labels in 48 turns, one short of the activation threshold. Fixed blocks address that weakness. The active policy beat blocks in 10 worlds and tied in two at the final checkpoint. This task favours concentrating labels on consistent patterns. The evidence does not establish an advantage for natural reading or general exploration.

### Navigation

Seeds 51001–51032 each generate 24 rooms connected by a shuffled ring, its reverse and a shortcut per room. Door assignments are shuffled independently. At evaluation the model freezes. Each world has 32 distinct start and goal pairs whose shortest path is at least three steps. The evaluator uses the true map for task selection and scoring only. Each route must reach its goal by executing the plan.

| Exploration steps | Directed success | Random success | Directed shortest | Random shortest |
|---|---:|---:|---:|---:|
| 0 | 0 | 0 | 0 | 0 |
| 24 | 277 | 238 | 127 | 87 |
| 72 | 956 | 713 | 779 | 382 |
| 144 | 1,024 | 875 | 1,024 | 663 |
| Changed layout, no new experience | 33 | 31 | 8 | 6 |

Each column is out of 1,024. After 144 steps directed exploration had observed 2,304/2,304 transitions across the maps. Random exploration observed 1,758. The final test replaces every map with another layout and keeps the same room pairs, which may now be closer. The low success rate shows the extent of dependence on the observed layout.

## Reproduce

Run from the repository root with Node 24. The main evaluation uses a CPU and no external packages.

```sh
node --test test.js ui.test.js english/test.js growth/test.js
node growth/evaluate.js --dev > growth/local-dev.json
node growth/evaluate.js > growth/local-results.json
node growth/summary.js growth/local-results.json
python growth/build.py
# Optional UI checks require Playwright and a Chromium executable
node growth/browser.cjs
```

The browser check accepts CHROMIUM as an executable path and SHOTS as an optional output directory. The checked-in run used Node v24.24.0 on Linux x64. The development command uses two worlds per experiment with a seed offset of 20,000. The score files include metadata that may vary across runtimes.

## Limits and next tests

- The English parser misses some ordinary names such as Will and May when they are interpreted as auxiliary verbs. It can also misread complex sentences. A convincing correlation can be spurious. The evidence display shows supporting paths and counts.
- Dense graphs can exceed the 100,000 path or conclusion budget. A query has an 8,192 expansion limit and keeps completed layers. The reader has no autonomous web access. It does not acquire a new grammar, ground words in perception or invent arbitrary algorithms.
- Test re-learning after changes with equal observation budgets and measure the cost of discarding stale beliefs. Add a separate memory that consolidates across episodes, then compare replay enabled and disabled after removing fast memory. Include matched symbolic baselines and measure cost. A faithful brain simulation, general intelligence and a compute advantage remain unproven.
