# NeuroGenesis V9 · Living lab

V9 is a local research agent for connecting words, observations, actions and earlier experiences. The same JavaScript engine runs in a browser and a terminal. The separate Python trainer uses Gymnasium and MiniGrid for perceptual learning. V8 remains available for comparison.

[Experiment plan](PLAN.md) · [33-turn V8/V9 transcript](results/conversation.json) · [Test summary](results/assessment.json) · [MiniGrid trials](results/gym.json) · [Physical generalisation](results/transfer.json)

## Run it

Use Node 20+ to serve the app. The offline builder uses only standard Python. No external model, network connection, access token or paid GPU is needed to use V9.

```sh
npm start
# Open http://127.0.0.1:8080/v9.html

npm run v9:build
# Open out/NeuroGenesis-V9.html in a browser supporting DecompressionStream

mkdir -p out
npm run v9 -- out/my-brain.json
```

The terminal clock runs until the foreground process exits. Commands include `/pause`, `/resume`, `/stats`, `/read A bird can fly.`, `/save` and `/quit`. Providing an optional checkpoint path enables periodic saves and writes on clean exit. Use a dedicated file.

The browser has a four-hertz scheduler while the page is open. Closing the page stops execution. Background tabs can throttle timers. Pause stops autonomous cycles. Explicit messages and experiments still work. Use Memory to save a checkpoint locally. A loaded checkpoint starts paused. Resume to restart autonomous work.

The checkpoint includes the associative cell rows, focus, word bindings, conversation, pending questions, readings, object memories and world. It stores the last 150 chat messages, 100 activity events and 250 bench observations. It can contain private text. Use your own checkpoints. The native Lofi lobe is reloaded from its original compressed image. Changes to its internal synapses and random state do not persist, so subsequent behaviour can diverge. The display counts stored rows in the sparse memory and visual population. The underlying 100-million-address memory starts with a small subset populated.

## Try it

| Experiment | Actions |
|---|---|
| Class and attributes | Teach “A bird has wings”, “A bird can fly”, “A robin is red”, “A dax is a robin”. Ask “What is a dax?”, “Can it fly?”, “Why?” and “Compare dax and sparrow”. |
| Exception | Teach “A dax cannot fly”. Compare “Can it fly?” with “Can a robin fly?” |
| Revision | Teach “A dax is a tulip”. Ask “What was it before?”, then “Is it a plant?” |
| Clarification | Ask “Compare robin and sparrow”, then “Is it an animal?” Answer with one noun. |
| Active study | Click Learn while idle. The agent asks for missing evidence, reads two sentences and revisits the unsolved question. Use Study for new passages. |
| Learn a phrase | In Study, teach “Would you group a dax under dog?” Test “Would you group a robin under animal?” |
| Grounding | Choose Compare two red balls. Ask “Which is heavier Nova or Luna?” and “Can you lift Luna?” Increase the lift limit and lift Luna again. |
| Intervention | Select Luna and change its mass to 40 g. Ask whether it floats before and after dipping it again. Old observations survive until the relevant sensor is tested. |
| Physical prediction | In Objects, expand Learn what floats. Run trials and then Predict & test. The predictor receives shape, mass and size before the water test. |
| Island | Try “Visit mill then garden”, “Go back”, “Find food” and “How did you do that?” Change the layout, explore, and try another route. |

One word per concept, up to 16 letters. Use “is a” to link a kind to its parent and “is” without an article for a property. One parent, one home, one colour and multiple abilities, features and parts are supported. The system can misunderstand unrecognised wording and accept false statements. Reading is restricted to locally queued sentences. Conflicting observations in text can be held for review. Current class and property answers are read through the associative population. Episodic metadata supports questions about prior revisions.

## What was learned

- **Working memory.** A twelve-cell recurrent ring maintains each current referent. Three initial spikes circulate as long as the ring receives recurring excitation. Slot assignment, inhibition by replacement and a six-turn expiry are supplied. The program tracks an outstanding question, a recent proof and named destinations. It asks for clarification when two subjects compete.
- **Language.** Demonstrations align one or two supplied role values with their positions in an utterance. The population associates that construction with an intent. Query matching permits a small set of extra or missing function words. Most operations, the initial example inventory, interpretation of particular commands and English output templates are provided. A new statement must replay through Lofi before creating a semantic contact. Normalisation handles contractions. Stored class links, properties and direct exceptions support a bounded traversal with inherited attributes.
- **Autonomy.** Each cycle advances native Lofi and the recurrent assemblies, and samples a population response. A scheduler can revisit questions, rehearse high-support predictions, read local lessons, test unobserved properties, ask questions and take island actions. Exploration is bounded and eventually exhausts its available actions. The diagram is an illustrative projection. These features provide no evidence of consciousness.
- **Perception.** The lab receives categorical colour and object channels like those in MiniGrid. The vocabulary for colours, keys and balls comes from the first Gym training checkpoint. A block has a supplied label. Shape, mass, length and outcomes are recorded as separate cues. A programmed comparison function scores shared measurements. A tentative nearest-neighbour guess is kept separate from observed values. Moving the lift limit invalidates old liftability measurements.
- **Planning.** The island planner rolls out a route per plausible first action and ranks them by length and weakest support. The simulator is called only to act. A failed prediction updates the relevant contact and triggers replanning. The separate MiniGrid planner receives full tile observations and fixed movement rules. The two tasks test different abilities.

## Results and limits

### Gymnasium and MiniGrid

The Python experiment trains the V8 spiking population algorithm on MiniGrid Fetch. Training uses two objects on a 5×5 grid. During random pickups, a positive reward allows local binding between the last two mission words and the two categorical channels of the chosen object. No negative example is needed. It trains three independent seeds with 160 episodes each. The successful pickup counts were 97, 85 and 88.

Four target combinations were withheld from rewarded instruction training. They were blue ball, green ball, red key and yellow key. They can appear as distractors. The larger 8×8 test grids have three objects. Each policy receives the same 120 seeded layouts per run. The frozen trained agent succeeded in **360/360** episodes, the random object baseline in **139/360** and the rotated colour control in **0/360**. A refusal counts as a failure. The experiment supplies a fully observable grid, segmentation into channels, word order and a route planner. It measures recombination of familiar categorical signals, without raw image learning or independent discovery of navigation rules.

### Physical relationships

In a [deceptive-twin test](results/embodiment.json), a visual analogy predicted floating for 24 objects that sank. Each prediction was corrected on contact. A hidden mass change preserved the old belief in 24/24 cases until a new test, which led to the correct outcome in all 24. Changing the lift limit from 100 to 280 g changed the corresponding measured result in 24/24 cases. The controlled test deliberately makes the analogue wrong.

A follow-up used 160 separate simulated objects. Shape, mass, size and the water-test outcome were stored in the spiking population. A supplied numerical fitter retrieved those observations, considered mass divided by size raised to powers zero through four, and selected a threshold and direction per shape. It selected power three for both balls and blocks. The test simulator uses displaced volume in water, so the correct functional family is available by design. The agent did not invent the formula. The exercise tests model selection and transfer within that simulator.

| Fresh probes | Learned rule | Closest mass and size within shape | Mass threshold within shape | Always sink |
|---|---:|---:|---:|---:|
| 400 within the training size range | 398 | 373 | 308 | 215 |
| 400 outside that range | 399 | 375 | 249 | 227 |

Training sizes are 34–75 mm. The extrapolation probes span 20–33 mm and 76–95 mm with a wider mass range. These are fresh draws, so discrete measurements can recur. All three errors are recorded. The lab contains no 3D physics engine. Rolling and buoyancy are simplified deterministic calculations.

### Dialogue, idle learning and the island

- The [V8 regression](results/assessment.json) rose from 0/16 to 16/16 on both pronouns and a previously unsupported question construction. V9 was designed around these known failures. The construction now occurs among its demonstrations.
- The [new dialogues](results/references.json) used 12 other subject names. V9 returned the correct subject and proof after an intervening navigation command in 12/12 cases. Disabling working memory scored 0/12, as did taking the final noun of that command. That baseline is particularly weak on this deliberately distracting task. All 12 competing-reference cases prompted clarification and were resolved. These structured examples do not measure unrestricted conversational English.
- During 120 scheduler calls the paused control remained unchanged. The active learner advanced native Lofi by 763 ticks, read two novel links and answered a previously open question at cycle 12. It asked a new question at cycle 100, then accepted a short answer. Rehearsal preserved 10/10 new facts under slow-only retrieval, versus 0/10 without rehearsal. This checks consolidation on a tiny set. It leaves V8's long-stream forgetting problem open.
- Across [eight unfamiliar islands](results/worlds.json) and eight starts per island, curiosity produced 64/64 successful frozen food routes after 256 interactions per island. Random exploration gave 56/64. The curious agent dropped to 1/64 on changed layouts and recovered to 64/64 after 256 more actions. Random exploration recovered to 36/64. Silenced retrieval gave 0/64. The planner and observation format were supplied.

## Reproduce

```sh
npm test
npm run v9:test
python -m pip install -r cognition/gym-requirements.txt
python cognition/gym_train.py
python -m unittest discover -s bio
python cognition/build.py
# Optional. Requires Playwright and Chromium.
node cognition/browser.cjs
```

The Gym script compares its new trials and checkpoint with the saved evidence. The JavaScript assessments compare all stored results, including the complete dialogue. Use the individual scripts' `--write` options only to intentionally replace the experimental records. Browser validation can also accept the served V9 URL. Set CHROMIUM to use a specific system executable.

The next useful test is partial observation. Replace the full grid with first-person views, make position uncertain and require revisiting objects to resolve competing hypotheses. Keep a fixed seed split and compare memory against a simple map-and-parser baseline.
