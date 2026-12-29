# Results

Run `npm run bench` to reproduce the table of versions, and add `-- v4 --misses` to see every wrong answer.

## Fifty days: does it keep learning?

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

## The four versions

- **v1** can recall memories but not think.
- **v2** has two thinking moves built in by hand, shared concept cells, and much cheaper signalling.
- **v3** has the hand-built moves removed and has to invent its own.
- **v4** spends its first ten days exactly like v3. Then growth, surprise and curiosity switch on, and it lives for 40 more.

| Test | Questions | v1 | v2 | v3 | v4, shipped | v4, average of 3 |
|---|---|---|---|---|---|---|
| Recall quiz | 120 | 92% | 96% | 94% | 94% | 93% |
| One new fact, asked back | 12 | 100% | 100% | 100% | 100% | 100% |
| Odd wordings | 28 | 57% | 61% | 61% | 64% | 62% |
| Joining two facts | 20 | 15% | 100% | 95% | 100% | 100% |
| Chain of three facts | 12 | 0% | 100% | 100% | 100% | 94% |
| Chain of six facts | 12 | 0% | 100% | 92% | 75% | 86% |
| Picking the right fact, then following it | 16 | @v1 | 0% | 0% | 100% | 100% |
| Guessing by likeness | 10 | 0% | 90% | 60% | 60% | 43% |
| Knowing when to say no | 12 | 83% | 100% | 83% | 75% | 86% |
| Admitting it does not know | 10 | 100% | 100% | 90% | 60% | 63% |
| Signals per answer |  | 92,023 | 22,088 | 42,578 | 84,490 | 71,379 |
| Cells |  | 31,882 | 45,237 | 45,867 | 317,647 | 316,814 |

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

| Condition | v3 | v4 |
|---|---|---|
| Hippocampus working | 12 of 12 | 12 of 12 |
| Silenced straight after learning | 0 of 12 | 0 of 12 |
| Slept first (200 replays), then silenced | 11 of 12 | 11 of 12 |
| Slept first (400 replays), then silenced | 11 of 12 | 11 of 12 |
| Silenced while being taught | 0 of 12 | 0 of 12 |

This matches the pattern seen in people with hippocampal damage. It follows from having a fast memory system and a slow one, and is not coded as a rule.

## Next to a real brain

| | v4 | Human |
|---|---|---|
| Cells | 317,647 | About 86 billion |
| Inhibitory cells | 20% | About 20% in cortex |
| Firing rate | 0.03 per second while answering | About 0.16 per second in cortex, by one energy-based estimate ([Lennie, 2003](https://www2.bcs.rochester.edu/sites/plennie/pdfs/Lennie03a.pdf)) |
| Learned synapses per cell | About 12 | Thousands |

The firing rate has dropped since v3 because there are many more cells and each answer still uses only a few.

## Limits

- **Most tests have 10 to 28 questions.** A difference of one or two answers means little.
- **The scores flatter it a little.** Settings were tuned on other splits of the same pool of quiz questions, so some of the 120 test questions had an indirect influence. The benchmark was also run many times during development, and it shaped the design. Expect lower scores on questions from elsewhere.
- **The world is simple.** It is one kind of short fact after another, and the puzzles about jobs all have the same shape. Doing well here does not mean it would cope with ordinary text.
- **Three lives per condition** is enough to see large effects such as growth, and not small ones.
- **The design was tuned on this world.** Several earlier runs shaped the growth rules, the daily practice and how questions are chosen. The final comparison used new orderings, but the same facts.
- **It overthinks.** When nothing fits, it can wander through several unrelated facts before answering.
- **It got worse at admitting ignorance.** Knowing more, it more often finds something that seems to fit.
- **It has one layer of concepts.** It cannot build ideas out of ideas, and growing does not change that.
- **It only chains simple facts**, mostly of the form "X is a Y". It cannot weigh an argument, count past ten or read a paragraph.
- **Growth is not free.** Memory use and time per answer rise with the number of cells. The saved brain is 19 MB, or 6 MB compressed.
