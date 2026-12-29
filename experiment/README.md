# Hybrid learning experiment

This branch joins Lofi's growing spiking brain to the English reader and rule experiments from NeuroGenesis. It keeps the original v4 user interface and checkpoint intact. The hybrid is a separate mode.

## Run it

Use Node 22 or 24. The application and scoring code have no npm dependencies.

```sh
npm start
# Open http://127.0.0.1:8080/hybrid.html
npm run hybrid
```

The website replays four lessons into a copy of the day-50 brain before the first chat. The CLI accepts one statement, a passage of statements or one question per turn. Ask **Why?** after a traced answer. Use **:save** to persist both the network and its index under out/session. Reload with the same command. Use the browser's Save button for local browser storage. Saved data includes statements in plain text. Reset removes the saved browser session. The original Lofi chat is available at the root of the local server or through npm run chat.

1. **Compare heights** teaches two new statements. Ask “Is Nova taller than Reed?” Switch from **Spiking readout** to **Disable rules**, then ask the same question. The model should abstain. **Fixed voting** provides a simpler control.
2. **Change a location** teaches two successive homes. Inspect the sources of the answer. The application treats the latest home as current. It cannot represent someone with two homes.
3. **Follow a chain** teaches that Bella is a poodle. Two older memories supply the rest of the answer. A chain must connect the requested subject and predicate.
4. For active learning, teach “Mira is faster than Oli. Oli is faster than Ava. Mira is faster than Ava. Tom is faster than Bo. Bo is faster than Ray.” Select **Ask me** and answer the proposed question. The reader cannot verify a hypothesis without additional evidence.
5. **Explore 144 steps** stores door outcomes in the same hippocampal memory. Follow a route, shift the doors, then explore again to learn the changed layout.

## Where the weights are

There is no Transformer, pretrained language model or external inference service.

| Part | What changes | How |
|---|---|---|
| Lofi brain | Synaptic weights, recruited cells, word and episode populations | Original local plasticity, feedback and sleep replay |
| Hybrid memory | Address of each fact, cell reuse stamps, binding polarity | Reading and correcting facts during interaction |
| Evidence readout | 131 parameters in 16 spiking cells and a three-way output | Offline PyTorch training using surrogate gradients on a GPU |
| English path classifier and sentence decoder | Frozen weights from NeuroGenesis Lab 03 | Previously trained offline using surrogate gradients |
| Parsing, candidate search, evidence counting and shortest-path planning | Fixed logic | Programmed algorithms |

A weight scales the signal across a connection. In the original Lofi circuit a spike can excite a downstream population, and repeated activity or feedback can change future responses. In the additional readout, four count-derived inputs drive 16 leaky integrate-and-fire cells for eight ticks. Their spike counts feed a linear classifier. Swapping positive and negative inputs and reversing the output classes enforces polarity symmetry. A stable direction needs a score of at least 0.85. Scores measure fit to the synthetic training distribution. They are not calibrated probabilities for arbitrary English. Counts above 24 are proportionally rescaled.

The original 317,647-cell brain and its learning rules run in JavaScript on CPU. The new lesson sequence added 144 statements and 400 replay attempts, reaching 324,711 cells, 4,131,740 synapses, 1,823 words and 2,624 stored episodes. Those counts refer to Lofi alone. The separate spiking readout is the part newly trained on CUDA. Backpropagation never runs through Lofi's simulator. The hybrid has more hand-authored structure than the original system.

The [hybrid adapter](../web/hybrid/model.js) calls the native hearing and encoding routines. Structured records carry text, provenance, polarity and the addresses of four hippocampal index cells. Before graph-based inference it requires a current cell stamp and a matching decoded word sequence from the hippocampal chain. Removing those connections or silencing the hippocampus disables the corresponding evidence. The adapter can also retrieve childhood memories by cue and check the path with the Lab 03 classifier. For a replaced fact, the old index loses its sleep priority and outgoing chain. Old associations elsewhere in the network can persist. The adapter never claims to erase every trace.

This is a research prototype. The rule learner looks only for two positive edges that predict a signed third edge. It cannot discover arbitrary procedures. The browser and CLI give recent indexed evidence priority. For some unsupported wording they fall back to the native brain, which can hallucinate. The graph is rebuilt from decoded memories for each relevant query, which limits speed and scale. Navigation uses a supplied breadth-first planner and rechecks transitions after a prediction fails. It learns which door leads where.

## Training and evidence

[Plan and changes](PLAN.md) · [Vast.ai run extract](results/vast.txt) · [GPU results](results/training.json) · [Full evaluation](results/evaluation.json) · [Local transcripts](results/transcripts.json)

A Vast.ai RTX 4060 Ti ran PyTorch 2.5.1 with CUDA 12.4. The accepted run used [86a9c88](https://github.com/compsmart/neurogenesis-2/commit/86a9c8864c559cd80a11509957d123f367c3cb83). An earlier attempt produced clipped output and was discarded. The run verified the source, trained three seeds and used the preselected seed 31 for the browser and all hybrid tests. The day-50 checkpoint was continued and evaluated under Node 22.14 on the rented host. Local Node 24.24 reproduced the neural checkpoint hash, all scores and all navigation and feedback outcomes. There were 28 passing Node tests and desktop and mobile Chromium checks for both the served website and the offline bundle.

The GPU sample generator draws a hidden positive, negative or unreliable pattern. Each seed sees 1,200 batches of 2,048 vote histories, for 2,457,600 synthetic training samples. A reliable pattern produces its usual sign with probability 0.97. An unreliable pattern uses a fair coin. There is no English, room map or factual knowledge in these samples. Training times were 4.01, 3.37 and 3.17 seconds excluding setup and evaluation.

The following scores include the unreliable class. Each row comprises 12,288 fresh histories, shared across seeds. A correct abstention on an unreliable pattern counts as a correct classification.

| Usual sign probability | Votes | Seed 31 | Seed 71 | Seed 151 | Fixed vote |
|---|---:|---:|---:|---:|---:|
| 0.97 | 3 | 10,560 | 4,115 | 10,560 | 4,115 |
| 0.97 | 6 | 10,815 | 10,815 | 10,815 | 10,815 |
| 0.97 | 12 | 11,864 | 12,071 | 12,071 | 11,864 |
| 0.97 | 24 | 12,243 | 12,243 | 12,243 | 12,272 |
| 0.90 | 3 | 9,062 | 4,100 | 9,062 | 4,100 |
| 0.90 | 6 | 8,331 | 8,331 | 8,331 | 8,331 |
| 0.90 | 12 | 9,512 | 11,209 | 11,209 | 9,512 |
| 0.90 | 24 | 10,571 | 10,571 | 10,571 | 11,621 |

**Main weakness.** With three observations at training noise, seed 31 activated a rule for 1,023 of 4,115 random patterns. Fixed voting always abstains below six examples. At 24 observations under shifted noise, fixed voting beat all three trained seeds. The readout has no consistent advantage. Test a simpler uncertainty estimator on new noise families before scaling the readout.

### End-to-end questions

Each condition received the same batches of premises followed by 84 questions across seven repeated constructions. The two abstention groups count deliberate unknown responses as correct. An affirmative or negative guess alone receives no credit. The test assumes one current home. Scoring and prompts are in [evaluate.js](evaluate.js). The course itself was designed to support these patterns, which limits what the results establish. These are diagnostics with new names. They cannot estimate general language understanding.

| System | Rule conclusions /36 | New homes /12 | Missing or noisy /24 | Category chains /12 | Total /84 | After 200 replays /84 |
|---|---:|---:|---:|---:|---:|---:|
| Native day 50 | 0 | 0 | 0 | 0 | 0 | 1 |
| Native plus course | 0 | 0 | 0 | 0 | 0 | 0 |
| Hybrid before course | 0 | 12 | 24 | 12 | 48 | 48 |
| Hybrid with GPU readout | 36 | 12 | 24 | 12 | 84 | 84 |
| Hybrid with fixed vote | 36 | 12 | 24 | 12 | 84 | 84 |
| Hybrid with rules disabled | 0 | 12 | 24 | 12 | 48 | 48 |
| Hybrid with hippocampus silenced during testing | 0 | 0 | 24 | 0 | 24 | — |

The native brain was especially vulnerable to repeating the first home and returning a location for a food question. This batch uses dense distractors and numbered names. On the separate 120-question childhood quiz, the native brain scored 113 before continuation and 112 after. That one-question loss is evidence against claiming perfect retention. At two additional teacher answers after one worked example, the hybrid could apply “faster than” to a held-out pair. The simulator supplied the signs. This was a single verification probe.

### Navigation

With 144 observed actions in each of three 24-room layouts, the hybrid knew all 72 transitions per layout. It solved 1,022 of 1,022 goal pairs at shortest distance, compared with zero before exploration. After switching layouts without warning it reached 42 of those goals using the stale models. After 144 more actions per layout it reached all 1,022 again. There are only three independent layouts. Goal pairs repeat the same transitions. The shortest-path algorithm and the policy of rechecking old doors are supplied, and the changed-layout evaluation does not score optimality.

## Reproduce

From the repository root, using the exported GPU readout, run the following.

```sh
npm test
npm run hybrid:train
npm run hybrid:test
node experiment/verify.js out/evaluation/evaluation.json out/brain.bin
python experiment/standalone.py out out/NeuroGenesis-Hybrid.html
```

The checkpoint builder writes brain.bin and index.json to out. The standalone builder is for the clean course run. It embeds the continued brain, its index, the GPU weights and all browser code in one offline file. Personal sessions can contain private information. Keep them separate.

For the optional browser test install Playwright, specify CHROMIUM if needed, and pass the path of the offline file to node experiment/browser.cjs. With no file argument that command checks the local web server.

To retrain the readout use Python with PyTorch 2.5.1. This command uses the GPU directly and leaves the checked-in readout unchanged.

```sh
python experiment/train.py --device cuda --out out/gpu
NG_GATE=out/gpu/readout.json node experiment/evaluate.js out/new-run
```

Use --device cpu for local development. Expect differences in random examples between devices. The readout weights are separate from the continued checkpoint, so a hash of the brain alone cannot identify a complete run. The verification script checks both along with the result files. For consistency, inspect the reported confusion matrices, runtime and seeds before replacing any weights.

## Code origins and next test

The hybrid/adaptive, hybrid/english and hybrid/growth source files are copied from [NeuroGenesis ac4d5f2](https://github.com/compsmart/neurogenesis/tree/ac4d5f2ee2a009be5bec6cd3cd633a390467a3de). The native brain is from [v4-growth 6343a59](https://github.com/compsmart/neurogenesis-2/tree/6343a59b5b10525d37ea95884e84ca2e85021c50). The combined mode leaves the pre-existing native benchmark available.

An informative next experiment would be to replace the offline rule readout with plastic synapses trained by local reward during replay. Keep the same parser, vote baseline and frozen evaluation, then compare new predicates, conflicting information, interrupted sleep, compute cost and retention across many independent trials. A biological fidelity claim requires additional evidence.
