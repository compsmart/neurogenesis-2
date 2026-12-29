# Architecture

The core is in `web/brain.js`. Three files add to it: `things.js` (properties and comparing), `mind.js` (conversation and idle thought) and `room.js` (seeing and acting). There are no dependencies, and the same code runs in the browser and in Node.

## Cells

Every cell is a leaky integrate-and-fire neuron, advanced one millisecond at a time. Incoming spikes add charge, the charge leaks away, and a cell that reaches its threshold fires and then rests for 2 ms.

The simulation is event-driven. A cell costs nothing until a spike reaches it, and its leak is worked out at that moment. About 0.02% of cells fire in any millisecond.

In regions where cells compete, the strongest fire first and inhibition then wipes everyone else's charge. A strong memory therefore wins by firing sooner.

## Regions

Sizes are for the shipped brain on day 10 and day 79. Regions marked with a plus grow.

| Code | Region | Day 10 | Day 79 | Job |
|---|---|---|---|---|
| `vis` | Visual cortex | 1,000 | 1,000 | Detects letter pairs and word length |
| `wer` + | Wernicke's area | 3,375 | 7,313 | Recognises whole words, 3 cells each. A new word recruits fresh cells |
| `con` + | Temporal cortex | 3,375 | 7,313 | Word meanings, 3 cells each |
| `hub` | Temporal pole | 3,750 | 3,750 | Concept cells shared by words that are used alike |
| `pfc` + | Prefrontal cortex | 2,250 | 4,875 | Holds the sentence in mind |
| `seq` + | Parietal cortex | 6,250 | 37,500 | Fires for one word right after another |
| `cer` + | Cerebellum | 5,000 | 62,500 | Fires for an exact run of three words |
| `bro` + | Broca's area | 3,375 | 7,313 | Word clusters race, and the first to fire is said |
| `hip` + | Hippocampus | 15,000 | 456,375 | Stores each sentence in one go |
| `acc` | Cingulate cortex | 1,000 | 1,000 | Combines the evidence about how the search is going |
| `str` | Striatum | 870 | 1,200 | Picks an answer or a thinking move, trained by dopamine |
| `amy` | Amygdala | 112 | 112 | Joy, fear and tiredness |
| `mod` | Brainstem | 540 | 540 | Dopamine, acetylcholine and noradrenaline |
| `ang` | Angular gyrus | 15,000 | 15,000 | What is usually said next about this kind of thing. Silent in childhood |
| `prp` + | Perirhinal cortex | | 7,500 | One cell pair per property, such as "eats fish". Arrives with maturity |
| `eye` | Ventral stream | | 140 | Outline and color of what it is looking at. Arrives with maturity |
| `mot` | Motor cortex | | 120 | Walking, taking, pushing, kicking, letting go. Arrives with maturity |

One cell in five is inhibitory, except in the brainstem.

There are about 2.1 million fixed synapses, laid down at random before "birth". Learned ones go from about 835,000 on day 10 to 5.7 million on day 79. Real neurons have thousands each; these have about ten.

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
| `gist` | `ang`, `bro` | What is usually said next about this kind of thing |
| `query` | `con`, `hip` | Word to the questions it has heard about it |
| `go` | `acc`, `str` | Situation to action. Changed only by dopamine |
| `feel` | `con`, `amy` | Word to feeling |
| `own`, `whose` | `con`, `prp` and back | Thing to its properties, and property to the things that have it |
| `see` | `con`, `eye` | Word to what it looks like, also read backwards to name a thing |
| `reach`, `will` | `eye` and `con`, `mot` | Where a thing is to a step towards it, and word to deed |
| `bid` | `con`, `str` | What was said to the kind of reply that fits |

## What happens when you ask something

1. **Read.** Letter-pair cells drive the word cells. An exact match fires on the second volley, about 3 ms in. A near miss in a longer word needs a third volley, which is how it copes with some typos.
2. **Hold.** Prefrontal cells latch on and keep the question active.
3. **Remember.** The question's words charge the memory cells they belong to. Memory cells have two kinds of dendrite: words from the question add charge, while mere associations only turn up the gain. A hint alone can never trigger a memory. The first memory to reach threshold wins, usually within 5 ms.
4. **Weigh it.** Six kinds of evidence meet in the cingulate cortex: the opening word, the second word, how well the memory fits, what the memory looks like, how the thinking is going, and whether the memory still bears on the original question.
5. **Choose.** The striatum picks one action: tell the memory, say yes, say no, admit it does not know, tell a story, improvise, or use a thinking move it has invented.
6. **Think, if needed.** A move changes the question and searches again. It can take up to ten steps. See [Raising a brain](TRAINING.md#inventing-thinking-moves).
7. **Speak.** The memory drives Broca's area one word at a time. Cortex joins in only if the memory is not enough, which saves a lot of signals.

A mature brain has two more ways to answer, both described below: following links between memories, and reading properties straight off.

If you tell it something instead, it stores the sentence. A sentence of six words uses about 18 cells: 4 index cells plus 2 for each word and the full stop.

## Two memory systems

The hippocampus learns a sentence in one hearing. Cortex learns slowly, by nudging the odds of which word follows which. During sleep the hippocampus replays memories, and cortex learns from the replays.

So a new fact depends on the hippocampus until the brain has slept.

## Growing

Up to v3 every region had a fixed size, and a full brain had to forget in order to learn. From v4 a region gets more cells when it needs them.

- **Words.** When every word group is taken, the word areas sprout a patch of 150 more (`moreWords`).
- **Memories.** When fewer than a fifth of the memory cells are free, the hippocampus grows by 15% (`moreMemory`). Nothing is overwritten while there are fresh cells.
- **Word order.** This one is driven by surprise. During sleep, if a replayed word still comes as a surprise and the cells in charge are shared by many other phrases, that run of words gets six newborn cells of its own (`sprout`). They answer only to that run, and speak louder than the shared ones.

Old cells keep their place and their synapses. What counts as a "common" word also shifts as memory fills up, otherwise words such as "lives" would end up looking like grammar.

## Surprise

Before each word arrives, cortex already holds the odds of what comes next. `surprise(w)` is how far those odds were from the word that came. It sets how strongly synapses change, how often a sentence is replayed at night, where newborn cells go, and which words become interesting.

The angular gyrus lets it predict by kind. A cell there is lit by one concept cell of the thing being talked about plus the last two words. An otter shares concept cells with other animals, so what is usually said about them is expected of the otter too.

## Curiosity

`wonderAbout` puts a question together and is not given any templates.

1. **Pick a thing** that has been part of a lot of surprise lately.
2. **Find things like it**, using the shared concept cells.
3. **Recall what has been asked about those**, and swap the new thing in. "What does the badger eat?" becomes "what does the otter eat?"
4. **Drop it if it already knows** the answer, or can work it out.
5. **Judge the odds** that anyone has an answer. This hunch is learned with dopamine, for each sort of question and kind of thing.

If the reply is a word or two, `phrase` turns it into a sentence by recalling how the same thing is said about the similar one.

## Things and their properties

`things.js` gives every noun a body of properties. When it hears "the otter eats fish", `takeApart` splits the sentence into a thing, a tie and a value. The pair "eats, fish" gets its own cells in `prp`, and the otter is wired to them. Everything else that eats fish is wired to the same cells.

- **What do these have in common?** Light up both things and see which property cells both of them drive (`shared`).
- **How do they differ?** Look for the same tie with a different value: the cat says meow, the dog says woof (`unlike`).
- **Which is the odd one out?** The one that shares least with the others (`oddOne`).
- **What is it probably like?** Borrow a property from things that share others with it, and say "i think" (`suppose`).

A property heard once is a weak synapse that only works while the hippocampus backs it up. Sleep strengthens it until it stands alone.

## Following connections

Up to v4 it could only reason along "is a". Now activity spreads from memory to memory through any shared word until two words of the question meet (`bridge`). That alone would connect everything to everything, so each kind of link carries a **trust**.

Trust is learned. When a chain gives a right answer its links gain trust, and when it gives a wrong one the weakest link takes the blame. What the shipped brain ended up believing:

| Link | Carries over | Does not carry over |
|---|---|---|
| is a | what it uses, eats, says, where it works and lives | what color it is |
| lives in | what it speaks | |
| has a | | what it eats, what color it is |
| likes | | what color it is, where it grows |

Nobody gave it this table. It is what practice left behind.

## Conversation

`converse` in `mind.js` replaces `turn` for a mature brain. Three things persist between sentences:

- **What is still active** (`glow`). Topics fade over a few turns. This is how it knows who "he" is, and what you were both talking about.
- **What was just said** (`loop`), so it can repeat it or say why.
- **Where each memory came from** (`origin`): lessons, you, its own reasoning, or something it saw.

Which kind of reply a remark calls for (explain, repeat, go on, compare) is learned through the `bid` tract. "Why?", "how come?" and "how do you know?" lead to the same place because it was praised for treating them alike.

## Left alone

`muse` runs one idle thought at a time. It starts from whatever is still active or from a recent memory, asks itself something that has been asked about similar things, and tries to answer.

- **If it can work out something new**, it stores the conclusion like any other memory, marked as its own. It only believes conclusions reached over links it has come to trust, and what it was told a thing is outranks what it concludes (`secondThoughts`).
- **If it cannot**, it may keep the question to ask you.
- **Sometimes it plays**: it pushes or kicks things in its room. That is how it found out that a ball can roll and a cup can not.
- **It gets tired**, and then sleeps, replays and dreams.

## The room

The room is a grid of 12 by 4 with a few things in it. An 8 by 8 retina sees the outline and color of one thing at a time. Words and looks are tied together only as far as each predicts the other, so "red" ends up meaning the color and "ball" the outline, although it always heard both together.

Walking, and which word means which deed, are learned by trial and praise. So "push the red cup" works even if it never met those words together: one part says what to do, the other finds the thing.

## What is a shortcut

These parts are designed or calculated directly. They do not emerge from spiking.

- **The order of the steps** above is scripted.
- **"You" and "I"** are swapped by rule when it listens (`Brain.flip`).
- **Questions** are recognised by a question mark or an opening word (`Brain.asks`), and "what is a lion" is matched to "a lion is" by rule (`turned`).
- **Some sums are not spiked**: how well a memory fits, the final comparison between actions in the striatum, how alike two words are, and how cortex's predictions are pooled while it speaks.
- **Inhibitory cells** fire in proportion to local activity, but their effect is applied to the whole region at once.
- **The parts that thinking moves are made from** are built in, and so is the urge to keep going while a question is still open.
- **Each word has cells of its own.** In a real brain a word is spread over far more cells, with much more overlap.
- **Growth rules.** When and where to grow is decided by rule, and the amounts are fixed numbers.
- **Asking** follows the five steps above in order. Only the choices within them are learned.
- **Growing up in steps.** Growth in cortex, surprise, the angular gyrus and the "set that memory aside" move all switch on together after childhood (`adolescence()`). Properties, links, conversation, idle thought and the room switch on together later (`maturity()`).
- **Following a link** happens automatically once two words feel connected. Only the trust in each kind of link is learned.
- **Taking a sentence apart** into thing, tie and value is done by rule, and so is spotting a pronoun and choosing the most active topic for it.
- **Sentence frames** such as "they both", "because", "you said", "i think" and "i see" are built in. When to use which kind of reply is learned.
- **Idle thoughts** follow a set recipe with a set chance of playing, and tiredness rises by a fixed amount each time.
- **The room** is a few pixels. Each deed is a single action once chosen, and the outline of a thing is seen cleanly.
- **Settings** in `this.P` were tuned by random search. See [the limits](RESULTS.md#limits) for what that means for the scores.
