# NeuroGenesis V8

[Conversation assessment](CONVERSATION.md) · [Frozen protocol](PLAN.md) · [Vast results](results/vast.json) · [Training log extracts](results/run.txt) · [Portable state](../web/bio8.json)

The experiment demonstrates online association learning, action prediction, fixed search over learned transitions, and a small controlled language. An interactive bridge connects this pathway to the original Lofi network. The large GPU population is a simplified model of spiking memory. It has no full brain anatomy, general language model or biological validation.

## Run locally

Use Node 20 or later. The browser needs DecompressionStream. The page works in a current Chromium browser and keeps all training input on your machine.

```sh
npm start
# Open http://127.0.0.1:8080/bio8.html
```

For a single offline file, run `python bio/build.py` and open the generated HTML in the output directory. This step uses the Python standard library. The home page and hybrid lab still run the earlier systems.

1. Teach “A niff is a poodle.” Ask “Is a niff an animal?” Compare with “Is it an animal?”
2. Switch to consolidated memory only, ask the explicit question again, restore both pathways and press Sleep. Test consolidated memory again.
3. Change the category with “A niff is a tulip.” Ask “Is a niff a plant?” Try “A dax is a niff.”
4. Try “Visit mill then garden”, “Reach lake after market” and Find food. Choose another starting room. Silence the population to see what stops working.
5. Use Save lessons to export accepted statements and sleep events. Load them into a fresh lab to repeat the teaching. Native chat state and failed attempts are outside this journal. Replay depends on the initial state, so it can differ after native chat. Use Native Lofi to compare the older network.

## Four stages

| Stage | Learned through experience | Supplied by the program |
|---|---|---|
| V5 | Which action to choose in each reward context, local contact strength and slow contacts | Four candidate comparators, input codes and signed feedback |
| V6 | Consequences of trying six actions, including after the island changes | Room and inventory observations, curiosity and hunger policy, breadth-first search |
| V7 | Links from words to place, motor and temporal labels | Demonstrations, event comparison, grammar and execution procedure |
| V8 | New class links, corrected links, partial consolidation | Sentence extraction, question selection by lowest vote count, parent traversal and response templates |

Each scale runs all four stages from a fresh population. The sweep measures capacity at four fixed sizes. It leaves growth across sizes untested. New output contacts can form, strengthen and disappear within a fixed population. Native Lofi has its own cell growth mechanism.

### Local learning

A cue selects one candidate in each of 16 banks using a fixed integer hash. There are two sensory pulses, voltage leakage, one step of lateral excitation, reset between trials and a persistent adaptive threshold. Signed feedback modifies contacts on the cells that fired. Reversing the timing depresses a contact. Positive evidence can replace its output label. During synchronous batches the last spiking input wins a collision. There is no lookup table checking whether a cue is already known.

A fast vote needs weight at least 0.35. At least three agreeing cells are needed to read a label. Coherent fast responses win ties against slow memory. Sleep replays predictions with eight or more votes and stabilises strong contacts. Corrections can remove a superseded slow contact. Wrong answers can also consolidate. The fixed projection and labels make this closer to an associative memory with spiking dynamics than a detailed cellular cortex. Gradient training and the older hybrid heads are excluded from this pathway.

### What the GPU trained and what the browser runs

The [frozen source](https://github.com/compsmart/neurogenesis-2/tree/63cf026b767f3eaa034b988712553bdd2dfbe4e1/bio) ran on one Vast.ai RTX 4070 Ti with PyTorch 2.5.1, CUDA 12.4 and gradients disabled. The Python course uses direct teaching signals. It does not execute Lofi. The instance was removed after downloading and verifying the result checksum. The log contains selected stage markers and checksums. These verify consistency of the files, without third-party attestation.

The browser restores the 100M course state *before* tutoring and destructive stress. A CPU rerun matched the GPU's canonical cell digest and course results at every size. The browser uses 8,502 packed rows in a sparse map. Unused cells start at rest. Rows encode ID, fast target, slow target, weight and threshold adaptation, with scalars rounded to four decimal places. Additional metadata includes word spellings, attempted actions and one changed island for execution. Planning receives learned transitions and the list of tried actions. It cannot read the island's doors. Online replay in JS uses a sequence of single-cue writes after freezing predictions. Bulk CUDA replay instead uses a synchronous batch.

Interactive teaching additionally requires a correct round trip through the separate 317,647-cell Lofi checkpoint. A fixed parser reads the replayed statement into the associative network. Guided questions use the associative network directly. Native Lofi calls the original speech path. Browser responses were tested independently of the GPU scores.

## Results

Across the four sizes the short course already saturates at 1M. Scores refer to the same seeds at each size. Pooling scales as independent trials would overstate the evidence.

| Frozen evaluation | Score per size |
|---|---:|
| New objects in 32 familiar contexts, before reward / after | 0/256 → 256/256 |
| After reward reversal / after retraining | 0/256 → 256/256 |
| Food routes from eight starts in each of three worlds, curious / random | 24/24 vs 8/24 |
| Food routes with population silenced | 0/24 |
| Unexpected island change / after 256 additional actions each | 0/24 → 24/24 |
| New ordered pairs, both command forms, three worlds | 324/324 |
| 96 questions after teaching 288 of 384 subjects, active / random / list of unseen subjects | 384 / 315 / 384 correct |
| Active arm after changing 24 labels | 24/24 corrected, 360/360 unchanged |

The initial strategy control abstains without sufficient votes. All four operator candidates were tried. The language task holds out pairs, while using familiar words and grammar. The active tutor tied a simple checklist. It received oracle labels for requested items. The three policies use distinct cue ranges in the same population. Only one tutoring seed was run. No open-web reading or general dialogue ability follows from these scores.

### Interference and memory

Each network then received 24 million generated associations in batches of up to 32,768. Activation counts include all unique cells that fired during a plastic presentation, even without successful learning. Most of the activity here comes from synthetic stress. Time includes course, tutoring, stress and scoring. Peak memory is from the PyTorch allocator and excludes some runtime overhead.

| Population | Course active | Active after stress | Peak GB | Run seconds | Old hits after 1M / 5M / 24M writes | Food routes after stress |
|---:|---:|---:|---:|---:|---:|---:|
| 1M | 8,511 | 863,636 | 0.052 | 11.65 | 0 / 0 / 0 | 9/24 |
| 5M | 8,523 | 4,318,182 | 0.155 | 11.17 | 55 / 0 / 0 | 0/24 |
| 20M | 8,613 | 17,272,687 | 0.601 | 11.47 | 3,882 / 11 / 0 | 0/24 |
| 100M | 8,502 | 84,344,806 | 3.004 | 11.73 | 4,096 / 3,884 / 6 | 8/24 |

Old hits are out of the first 4,096 unrehearsed associations. At 100M the remaining 4,090 were abstentions after 24M writes. All sizes retained the most recent 4,096. This is a strong recency effect. Capacity delayed forgetting. Some addressing positions cannot cross threshold even at rest with the fixed pulse pattern, which limits recruitment.

At 100M the rehearsed poodle chain and all 324 ordinary two-place commands survived stress. Only eight food routes survived. Removing slow contacts then eliminated all of those skills. The 1M run kept nine food routes, so the food score does not increase consistently with size. No no-replay training arm was run. The disconnection test measures dependence on slow contacts at the end. No matched Transformer benchmark or energy measurement was run.

## Reproduce and inspect

Use Python 3.11 or 3.12 with PyTorch 2.5.1 for training. CUDA is optional for the smoke test. The full run uses the default four populations. The results directory is read-only during standard tests.

```sh
npm test
npm run bio:conversation
python -m unittest discover -s bio
python bio/verify.py
python bio/verify.py --cpu
python bio/experiment.py --smoke --out out/smoke
python bio/experiment.py --device cuda --out out/full
python bio/experiment.py --checkpoint-only --sizes 100000000 --out out/portable
python bio/build.py
# Optional with Playwright and Chromium installed
node bio/browser.cjs
```

The plain verifier needs only Python. Its CPU option independently reruns the course, compares every reported course field, and checks the entire portable export. It skips tutoring and stress. The browser test uses offline Chromium by default. Pass the local served URL as its argument to test the web version, or provide CHROMIUM as an environment variable to use a system executable. The conversation scripts compare against captured replies. Use their write option only when deliberately refreshing the evidence.

## Research priorities

Start with [reference tracking and conversational state](CONVERSATION.md). For retention, compare fixed random replay, uncertainty-based replay and no replay from identical checkpoints with the same number of writes. Repeat across fresh seeds. Measure false answers and refusals separately. Establish a simple associative baseline and a matched small sequence model before making claims about compute efficiency.
