# Results

Run `npm run bench` to reproduce the table of versions, and add `-- v5 --misses` to see every wrong answer. The sealed exams run with `npm run talk -- sealed` and `npm run shapes -- sealed`.

## The sealed exams

Two exams were written and committed first (`379f1c5`, `589d9e0`), then the parts they test were built. Practice used different questions (`exams/practice.js`). Three brains then sat them once, having lived 50 days as v4 and 25 more as v5.

| | Questions | v4, day 50 | v5, day 75 |
|---|---|---|---|
| **Conversation** | 31 | 9, 8, 10 | 26, 26, 28 |
| **Alike and different** | 14 | 3, 2, 2 | 13, 13, 12 |
| **Orders in the room** | 40 | 0, 0, 0 | 30, 30, 30 |
| **Puzzles**, all | 41 | 6, 8, 10 | 29, 29, 28 |
| Something inside something inside something | 9 | 3, 3, 3 | 9, 9, 8 |
| Older than, older than | 8 | 0, 4, 4 | 8, 8, 8 |
| Called, then a fact | 6 | 2, 0, 2 | 6, 6, 6 |
| Belongs to, lives in | 6 | 0, 0, 0 | 0, 0, 0 |
| Made of, then a fact | 6 | 0, 0, 0 | 0, 0, 0 |
| Traps: a link that proves nothing | 6 | 1, 1, 1 | 6, 6, 6 |

How to read this:

- **v4 had no body**, so its zero in the room is by design.
- **The traps were practised in kind**, with other names and things. The other puzzle shapes were not practised, except that "taller than" and "comes after" resemble "older than".
- **All ten missed orders in each brain were "go to"**, which clashed with the remark "go on".

### After the exam was opened

Marking the exam exposed several bugs: the "go to" clash, statements mistaken for remarks, places not replacing each other when "in" became "on", and a wrong habit for "where is". They were fixed, and the brain lived four more days. **From here on the exam is no longer unseen**, so these scores only show that the fixes work.

| Shipped brain, day 79 | |
|---|---|
| Conversation | 27 of 31 |
| Alike and different | 13 of 14 |
| Orders in the room | 40 of 40 |
| Puzzles | 35 of 41 |

What it still gets wrong:

- **"Where does the owner of the boat live?"** All six. It has been told who the boat belongs to, but has never met the word "owner", and says so.
- **"Where are the scissors?"** It mostly thinks in single things, and loses track of some plurals.
- **"What is my brother?"** It says what he is called, not what he does.
- **"A glimmerfish is a fish. Does it swim?"** It says no, though it should not know.
- **Which is different: Monday, Friday or a duck?** It does not think of Monday and Friday as a kind.

## Life after day 50

240 questions over the whole world, and the other checks used below, for the three lives that went on as v5. The third stopped at day 75.

| | Day 50 (v4) | 70 | 75 | 79 |
|---|---|---|---|---|
| Knows of its world | 60% average | 84, 83, 81% | 89, 90, 88% | 92, 91% |

Over the same days it kept 96 to 99% of what it had been told, scored 88 to 93% on childhood, and could finish 89 to 93% of sentences with the hippocampus silenced. It answered every question that followed from facts it had. By day 79 that was 91 to 92% of all the follow-on questions there are, against 29% on day 50.

## Left alone

`npm run alone -- --n 1000` leaves the shipped brain to itself for 1,000 idle moments and checks each conclusion against the world. It drew 149 new conclusions and all 149 hold, such as "where does telcey work? telcey works in the office, because telcey is a programmer". Of the rest, about half were memories, 217 were play, and it thought of 37 questions to ask. It fell asleep by itself seven times.

It was not always this tidy. During its life it had also concluded that a jackal, a viper, a clownfish and a seahorse were fruit, by way of their colors. What it has been told a thing is now outranks what it concludes, and it goes back over its own conclusions each night. Those four are gone from the shipped brain.

It repeats itself, though. Much of the time it goes back over something recent, and it has no goals of its own.

## The first fifty days: does it keep learning?

A ten-day-old brain was put in a world of 3,390 facts and left there for 40 days. This was done three times with the world in a different order, and again with one part switched off each time. Figures are averages of three lives.

**How much of its world it knows.** 240 questions spread over the whole world, whether or not it had been told the answer.

| | Day 10 | 20 | 30 | 40 | 50 |
|---|---|---|---|---|---|
| Everything on | 1% | 17% | 34% | 47% | 60% |
| Without growth | 1% | 1% | 1% | 0% | 2% |
| Without surprise | 1% | 17% | 35% | 47% | 60% |
| Teacher picks the questions | 1% | 19% | 37% | 49% | 62% |

**How much it keeps.** 200 questions spread over everything it had been told so far.

| | Day 10 | 20 | 30 | 40 | 50 |
|---|---|---|---|---|---|
| Everything on | – | 100% | 100% | 99% | 100% |
| Without growth | – | 9% | 1% | 1% | 5% |
| Without surprise | – | 99% | 99% | 98% | 100% |
| Teacher picks the questions | – | 100% | 100% | 99% | 99% |

**What it works out.** Told that Marta is a nurse and that nurses work in hospitals, where does Marta work? 150 such questions, whether or not it had the facts to answer them. None of the answers is ever stated.

| | Day 10 | 20 | 30 | 40 | 50 |
|---|---|---|---|---|---|
| Everything on | 0% | 1% | 8% | 18% | 29% |
| Without growth | 0% | 0% | 0% | 0% | 0% |
| Without surprise | 0% | 2% | 10% | 24% | 37% |
| Teacher picks the questions | 0% | 3% | 15% | 18% | 34% |

Counting only the questions it had the facts for, the full brain got 99% on day 50.

**What sinks into cortex.** With the hippocampus silenced, the share of sentences it had been told that it can still finish.

| | Day 10 | 20 | 30 | 40 | 50 |
|---|---|---|---|---|---|
| Everything on | – | 95% | 93% | 92% | 93% |
| Without growth | – | 49% | 23% | 15% | 19% |
| Without surprise | – | 64% | 54% | 48% | 40% |
| Teacher picks the questions | – | 95% | 93% | 93% | 92% |

### What this shows

- **Growth is what makes it possible.** With a fixed size, new facts overwrite old ones. By day 50 it had kept 5% of what it was told, and its score on childhood questions had gone from 93% to 17%.
- **Surprise is what gets knowledge into cortex.** It decides where newborn cells go. Without it, cortex keeps 40% instead of 93%. It made no difference to the other scores.
- **Curiosity did not beat a teacher.** Its own questions brought in about 340 new facts over 40 days, against about 510 from a teacher who picked at random with the answers to hand. Four in ten of its questions had no answer in this world. In a separate test on day 50, 100 of its own questions taught it 39 new facts on average, and 100 of the teacher's taught it 42 (`npm run curious`).

### Does learning speed up?

A little. On each day, how surprising the new sentences were (0 is fully expected, 1 is a complete surprise) fell steadily, from 0.86 in the first five days to 0.74 in the last five. The more it knew, the more it could guess. It got new facts right on the first try about as often at the end (97%) as at the start (99%), despite knowing five times as much. So it does not stall, but this is not runaway growth either.

### A skill it did not have

"Picking the right fact, then following it" gives it four facts about a made-up person and one about a made-up job, then asks something that needs two of them. The day-10 brain scores 0 of 16. With all the new parts switched on but nothing lived through, it still scores 0 of 16. On day 50 all three brains score 16 of 16. What changed is that each had invented a habit of setting a memory aside to look for a better one.

## The five versions

- **v1** can recall memories but not think.
- **v2** has two thinking moves built in by hand, shared concept cells, and much cheaper signalling.
- **v3** has the hand-built moves removed and has to invent its own.
- **v4** spends its first ten days exactly like v3. Then growth, surprise and curiosity switch on, and it lives for 40 more.
- **v5** carries on from there with properties, trusted links, conversation, idle thought and a room.

| Test | Questions | v1 | v2 | v3 | v4, shipped | v4, average of 3 | v5, shipped |
|---|---|---|---|---|---|---|---|
| Recall quiz | 120 | 92% | 96% | 94% | 94% | 93% | 100% |
| One new fact, asked back | 12 | 100% | 100% | 100% | 100% | 100% | 92% |
| Odd wordings | 28 | 57% | 61% | 61% | 64% | 62% | 64% |
| Joining two facts | 20 | 15% | 100% | 95% | 100% | 100% | 100% |
| Chain of three facts | 12 | 0% | 100% | 100% | 100% | 94% | 100% |
| Chain of six facts | 12 | 0% | 100% | 92% | 75% | 86% | 83% |
| Picking the right fact, then following it | 16 | 0% | 0% | 0% | 100% | 100% | 100% |
| Guessing by likeness | 10 | 0% | 90% | 60% | 60% | 43% | 70% |
| Knowing when to say no | 12 | 83% | 100% | 83% | 75% | 86% | 100% |
| Admitting it does not know | 10 | 100% | 100% | 90% | 60% | 63% | 100% |
| Signals per answer |  | 92,023 | 22,088 | 42,578 | 84,490 | 71,379 | 95,344 |
| Cells |  | 31,882 | 45,237 | 45,867 | 317,647 | 316,814 | 613,551 |

Notes on the tests:

- **Chains** only count if the brain actually says the fact that settles the question, so a lucky "no" scores nothing. The longest chain v3 ever practised was three facts.
- **Joining facts** uses new names and made-up words.
- **Signals** are single synaptic events, averaged over 60 quiz questions.

## Twenty childhoods, not one

The shipped childhood was chosen from 20, raised from seeds 1 to 20, by its scores on practice material, small talk and sleep. The table above was not used to choose it. This is how all 20 did:

| Test | Median | Lowest | Highest | Shipped (seed 19) |
|---|---|---|---|---|
| Recall quiz | 91.5% | 80% | 95% | 94% |
| One new fact | 100% | 92% | 100% | 100% |
| Odd wordings (first 16 only) | 69% | 50% | 81% | 50% |
| Joining two facts | 95% | 90% | 100% | 95% |
| Chain of three facts | 92% | 25% | 100% | 100% |
| Chain of six facts | 79% | 8% | 100% | 92% |
| Guessing by likeness | 60% | 0% | 90% | 60% |
| Knowing when to say no | 92% | 67% | 100% | 83% |
| Admitting it does not know | 80% | 70% | 100% | 90% |

Joining facts is dependable. Long chains and guessing by likeness are not: some brains never get good at them.

What the 20 brains invented, counting the moves each still had at the end:

| Kind of move | Brains |
|---|---|
| Follow a memory to something new in it | 20 of 20 |
| Try words it resembles | 19 of 20 |
| Try words spelled like it | 18 of 20 |
| Try what it usually goes with | 15 of 20 |
| Drop the strangest word | 8 of 20 |

## Sleep and amnesia

`npm run amnesia` teaches 12 new facts and then silences the hippocampus.

| Condition | v3 | v4 | v5 |
|---|---|---|---|
| Hippocampus working | 12 of 12 | 12 of 12 | 12 of 12 |
| Silenced straight after learning | 0 of 12 | 0 of 12 | 0 of 12 |
| Slept first (200 replays), then silenced | 11 of 12 | 11 of 12 | 12 of 12 |
| Slept first (400 replays), then silenced | 11 of 12 | 11 of 12 | 12 of 12 |
| Silenced while being taught | 0 of 12 | 0 of 12 | 0 of 12 |

This matches the pattern seen in people with hippocampal damage. It follows from having a fast memory system and a slow one, and is not coded as a rule.

## Next to a real brain

| | v5 | Human |
|---|---|---|
| Cells | 613,551 | About 86 billion |
| Inhibitory cells | 20% | About 20% in cortex |
| Firing rate | 0.01 per second while answering | About 0.16 per second in cortex, by one energy-based estimate ([Lennie, 2003](https://www2.bcs.rochester.edu/sites/plennie/pdfs/Lennie03a.pdf)) |
| Learned synapses per cell | About 9 | Thousands |

The firing rate has dropped since v3 because there are many more cells and each answer still uses only a few.

## Limits

- **Most tests have 10 to 28 questions.** A difference of one or two answers means little.
- **The scores flatter it a little.** Settings were tuned on other splits of the same pool of quiz questions, so some of the 120 test questions had an indirect influence. The benchmark was also run many times during development, and it shaped the design. Expect lower scores on questions from elsewhere.
- **The world is simple.** It is one kind of short fact after another, and the puzzles about jobs all have the same shape. Doing well here does not mean it would cope with ordinary text.
- **Three lives per condition** is enough to see large effects such as growth, and not small ones.
- **The design was tuned on this world.** Several earlier runs shaped the growth rules, the daily practice and how questions are chosen. The final comparison used new orderings, but the same facts.
- **It overthinks.** When nothing fits, it can wander through several unrelated facts before answering.
- **The shipped brain cannot be rebuilt exactly.** The code changed while it was living its last days. Raising a new one gives a similar brain, not the same one.
- **Only 16 words are tied to anything it can see or do.** Every other word is known through other words.
- **Conversation is short.** It holds a few topics and follows "he" and "it" by simple rules. It does not plan what to say, and it has no aims.
- **It got a little worse at one thing.** It missed one of 12 facts it had just been told.
- **It cannot build ideas out of ideas.** Things have properties, but a property is never itself a thing with properties of its own, beyond the kind it belongs to.
- **It only chains simple facts.** It cannot weigh an argument, count past ten or read a paragraph.
- **Growth is not free.** Memory use and time per answer rise with the number of cells. The saved brain is 25 MB, or 8.7 MB as shipped.
