# Architecture

Everything here is in `web/brain.js`: one file, no dependencies, the same code in the browser and in Node.

## Cells

Every cell is a leaky integrate-and-fire neuron, advanced one millisecond at a time. Incoming spikes add charge, the charge leaks away, and a cell that reaches its threshold fires and then rests for 2 ms.

The simulation is event-driven. A cell costs nothing until a spike reaches it, and its leak is worked out at that moment. About 0.02% of cells fire in any millisecond.

In regions where cells compete, the strongest fire first and inhibition then wipes everyone else's charge. A strong memory therefore wins by firing sooner.

## Regions

| Code | Region | Cells | Job |
|---|---|---|---|
| `vis` | Visual cortex | 1,000 | Detects letter pairs and word length |
| `wer` | Wernicke's area | 3,375 | Recognises whole words, 3 cells each. A new word recruits fresh cells |
| `con` | Temporal cortex | 3,375 | Word meanings, 3 cells each |
| `hub` | Temporal pole | 3,750 | Concept cells shared by words that are used alike |
| `pfc` | Prefrontal cortex | 2,250 | Holds the sentence in mind |
| `seq` | Parietal cortex | 6,250 | Fires for one word right after another |
| `cer` | Cerebellum | 5,000 | Fires for an exact run of three words |
| `bro` | Broca's area | 3,375 | Word clusters race, and the first to fire is said |
| `hip` | Hippocampus | 15,000 | Stores each sentence in one go |
| `acc` | Cingulate cortex | 1,000 | Combines the evidence about how the search is going |
| `str` | Striatum | 840 | Picks an answer or a thinking move, trained by dopamine |
| `amy` | Amygdala | 112 | Joy, fear and tiredness |
| `mod` | Brainstem | 540 | Dopamine, acetylcholine and noradrenaline |

One cell in five is inhibitory, except in the brainstem.

There are about 2.1 million fixed synapses, laid down at random before "birth", and about 835,000 learned ones in the shipped brain. That is roughly 64 per cell. Real neurons have thousands.

## Learned connections

Each bundle of learned synapses is a `Tract`. The ones that matter most:

| Tract | From, to | What it learns |
|---|---|---|
| `read` | `vis`, `wer` | Spelling to word |
| `cue` | `con`, `hip` | Word to the memories that contain it |
| `chain` | `hip`, `hip` | The order of words inside one memory |
| `hbro` | `hip`, `bro` | Memory to speech |
| `mean`, `alike` | `con`, `hub` and back | Which words are used alike |
| `hint` | `seq`, `con` | Kind of question to kind of answer |
| `kin` | `con`, `con` | Words spelled alike, such as cow and cows |
| `bi`, `tri`, `quad` | `con`, `seq`, `cer` to `bro` | Which word usually comes next |
| `go` | `acc`, `str` | Situation to action. Changed only by dopamine |
| `feel` | `con`, `amy` | Word to feeling |

## What happens when you ask something

1. **Read.** Letter-pair cells drive the word cells. An exact match fires on the second volley, about 3 ms in. A near miss in a longer word needs a third volley, which is how it copes with some typos.
2. **Hold.** Prefrontal cells latch on and keep the question active.
3. **Remember.** The question's words charge the memory cells they belong to. Memory cells have two kinds of dendrite: words from the question add charge, while mere associations only turn up the gain. A hint alone can never trigger a memory. The first memory to reach threshold wins, usually within 5 ms.
4. **Weigh it.** Six kinds of evidence meet in the cingulate cortex: the opening word, the second word, how well the memory fits, what the memory looks like, how the thinking is going, and whether the memory still bears on the original question.
5. **Choose.** The striatum picks one action: tell the memory, say yes, say no, admit it does not know, tell a story, improvise, or use a thinking move it has invented.
6. **Think, if needed.** A move changes the question and searches again. It can take up to ten steps. See [Raising a brain](TRAINING.md#inventing-thinking-moves).
7. **Speak.** The memory drives Broca's area one word at a time. Cortex joins in only if the memory is not enough, which saves a lot of signals.

If you tell it something instead, it stores the sentence. A sentence of six words uses about 18 cells: 4 index cells plus 2 for each word and the full stop.

## Two memory systems

The hippocampus learns a sentence in one hearing. Cortex learns slowly, by nudging the odds of which word follows which. During sleep the hippocampus replays memories, and cortex learns from the replays.

So a new fact depends on the hippocampus until the brain has slept. When all 12,000 memory cells are in use, the oldest and least needed memories are overwritten.

## What is a shortcut

These parts are designed or calculated directly. They do not emerge from spiking.

- **The order of the steps** above is scripted.
- **"You" and "I"** are swapped by rule when it listens (`Brain.flip`).
- **Questions** are recognised by a question mark or an opening word (`Brain.asks`), and "what is a lion" is matched to "a lion is" by rule (`turned`).
- **Some sums are not spiked**: how well a memory fits, the final comparison between actions in the striatum, how alike two words are, and how cortex's predictions are pooled while it speaks.
- **Inhibitory cells** fire in proportion to local activity, but their effect is applied to the whole region at once.
- **The parts that thinking moves are made from** are built in, and so is the urge to keep going while a question is still open.
- **Each word has cells of its own.** In a real brain a word is spread over far more cells, with much more overlap.
- **Settings** in `this.P` were tuned by random search. See [the limits](RESULTS.md#limits) for what that means for the scores.
