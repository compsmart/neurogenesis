# NeuroGenesis 03 · English lab

Open **NeuroGenesis-English.html** in a browser. The file includes the trained models, the binding memory from Lab 02 and four example lessons. The examples only enter memory when you teach them. Everything runs locally. No accounts or GPU are needed.

## A first conversation

Start with empty memory. Ask “Does Max need food?” The lab should say it does not know. Then send this passage.

> A dog is an animal. Animals need food. Max is a dog.

Ask again. Open **Evidence** or ask “Why?” to see the three facts that support the answer. Try “Max does not need food.” The explicit exception takes priority over the class statement. The system accepts what a teacher says, even when it conflicts with the real world.

**Read text** accepts a pasted passage and up to 24 short documents in total, each at most 100,000 characters. For a test with four readers, select all the .txt files in the lessons folder in one operation. Ask “Can Mina borrow books?”, “Does Lumi need water?” and “Can Pico fly?” The file names appear in the evidence. Ask “How can Ari borrow books?” to find a possible starting condition in the supplied rules.

**Voice off** switches on automatic speech when a local English voice is available. **Listen** plays one message. The app does not send text to a speech provider. There is no microphone input. The supplied WAV is an example of a generated answer rendered locally using FFmpeg with Flite.

**Save memory** exports facts, sources and rules for a later session. Loading a file rebuilds the binding cells by replay. Browser storage for a downloaded HTML file varies by device. Keep a separate export before moving it. Memory files are plain text. **New chat** resets the conversation and keeps the facts. **Clear all** removes the local memory and visible messages.

## Learn a way to reason

Try these lines in order.

1. Noa is taller than Fenn. Fenn is taller than Joe.
2. Is Noa taller than Joe?
3. Example: Ali is taller than Tim, Tim is taller than Kay, so Ali is taller than Kay.
4. Is Noa taller than Joe?
5. Why?

Step 2 should produce an unknown answer. Step 3 teaches a binary gate for chaining that comparison. Step 4 uses the new gate on the original names. No transitive answer about a different comparative follows until that relation is taught. The supported hypothesis is programmed in advance. A single demonstration can overgeneralise, so use care with relationships where chaining is invalid.

Another way to teach a procedure is to give positive if-then rules.

> If someone has a pass, they can enter the library. If someone can enter the library, they can borrow books. Maya has a pass.

Ask “Can Maya borrow books?” or “How can Tim borrow books?” Forward search derives answers. Backward search suggests a possible condition from the supplied rules. It cannot guarantee that condition is necessary or find a way to obtain a pass.

## Implementation and limits

- **Sentence reading.** The programmer-authored course covers 255 sentence patterns and 98 verb entries. A constrained parser binds variable spans and normalises forms. Some regular verbs can be inferred from a simple third-person example. Learning that a word fits a grammatical position does not ground its real-world meaning.
- **Online memory.** Each new statement connects a subject and relation with an object in a Lab 02 binding bank. Two motor channels represent positive and negative evidence. Up to two locally rewarded trials write each statement. A record also stores the surface words and source for retrieval. The app accepts 4,096 facts and 256 rules. It reports skipped material. New locations and certain single-valued attributes can replace old ones. Use “Actually, …” to replace an earlier value deliberately in chat.
- **Path selection.** A 1,203-parameter population trained on 392 annotated short paths scores whether a chain supports inheritance or a location inference. Typed features encode the first relation, intermediate relation types and final relation. Longer chains reuse those features and can lose ordering information. Search, conflict priority, if-then chaining and comparison gates are programmed. Search is bounded.
- **Speaking.** An 8,189-parameter population trained on 465 next-token examples emits grammatical tokens and copy instructions for a subject, verb and object. This lets it say names it has never encountered in training. Each population uses eight leaky integrate-and-fire ticks and was trained on CPU using surrogate gradients. The previous token, position, sentence family, person and polarity condition generation. Greetings, yes/no prefixes, system messages, explanations and fallbacks use fixed dialogue logic.
- **Parallelism.** Up to four Web Workers or Node worker threads each build a private memory from a complete document. The main thread merges results in input order. It retains existing single-valued facts during bulk merge and reports detected conflicts. An individual document can update its own earlier facts. A pronoun at a document boundary has no prior referent. The two shared spiking models remain frozen. No threads race to change their weights.
- **Reading limits.** The CLI scans a selected local directory recursively for plain text, skipping hidden entries and symbolic links. There is no live web crawler. Complex prose may produce an incorrect fact without a warning. Verify every important conclusion against the original text. Support is strongest for short present-tense statements, simple categories, places, abilities and questions. A pronoun uses the most recent subject. English plurals, ambiguity, time, arithmetic, causal reasoning, figurative language, contradictions and multiple referents remain difficult.

## Reproduce

Run from the top of the extracted package with Node 24. The CLI writes a new memory file only when requested. Use a fresh output name.

```sh
node --test english/test.js
node english/evaluate.js
node english/console.js --read english/lessons --ask "Can Mina borrow books?"
node english/console.js --read english/lessons --save lesson.json
node english/console.js --load lesson.json --chat --save revised.json
node english/console.js --read english/lessons --ask "Can Mina borrow books?" --wav answer.wav
```

The WAV command needs FFmpeg with the Flite filter. The optional browser tests require Playwright and Chromium. Set CHROMIUM to a local executable if needed. To rebuild with the archived weights, run the last Python command only. Python 3.12 and PyTorch 2.5.1 CPU were used for training.

```sh
python english/course.py
python english/train.py
python english/build.py
node english/browser.cjs
```

## Results and next experiment

Fourteen automated checks cover the core mechanisms, memory reload, exceptions, cyclic rules, multi-document conflicts and transfer from a worked comparison. Chromium passed the desktop and phone interface checks, including four concurrent workers. The browser test machine had no English voice installed, so the voice-unavailable path was exercised. The command-line synthesiser produced the separate playable sample.

The [evaluation](evaluate.js) and [raw results](results.json) are development measurements. The lab passed 384 of 384 controlled probes comprising six sentence patterns with 64 different entity IDs each. That measures consistency under renaming. In 20 more varied hand-written questions it got 13 right, counting appropriate unknown answers. It missed arithmetic, time ordering, a relative clause, a joint query, a superlative, an indirect causal question and an implicit location. The four tiny lesson files produced identical memory serially and in parallel. Worker startup was much more expensive than reading those passages serially. No throughput advantage is established.

The next useful experiment is to test on a permissioned set of unseen school passages with independently annotated facts and questions. Measure extraction precision, unsupported answers, evidence accuracy, corrections retained, solved tasks after new examples, and throughput for one, two and four workers. Add source review and held-out verification before automating any online collection. More statements in memory do not establish improved problem-solving ability.
