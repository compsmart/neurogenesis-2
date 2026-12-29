# Results

Run `npm run bench` to reproduce the first table, and add `-- v3 --misses` to see every wrong answer.

## The three versions

- **v1** can recall memories but not think.
- **v2** has two thinking moves built in by hand, shared concept cells, and much cheaper signalling.
- **v3** has the hand-built moves removed and has to invent its own.

| Test | Questions | v1 | v2 | v3 |
|---|---|---|---|---|
| Recall quiz | 120 | 92% | 96% | 94% |
| One new fact, asked back | 12 | 100% | 100% | 100% |
| Odd wordings | 28 | 57% | 61% | 61% |
| Joining two facts | 20 | 15% | 100% | 95% |
| Chain of three facts | 12 | 0% | 100% | 100% |
| Chain of six facts | 12 | 0% | 100% | 92% |
| Guessing by likeness | 10 | 0% | 90% | 60% |
| Knowing when to say no | 12 | 83% | 100% | 83% |
| Admitting it does not know | 10 | 100% | 100% | 90% |
| Signals per answer | | 92,023 | 22,088 | 42,578 |
| Cells | | 31,882 | 45,237 | 45,867 |

Notes on the tests:

- **Chains** only count if the brain actually says the fact that settles the question, so a lucky "no" scores nothing. The longest chain v3 ever practised was three facts.
- **Joining facts** uses new names and made-up words.
- **Signals** are single synaptic events, averaged over 60 quiz questions.

## Twenty brains, not one

The shipped v3 brain was chosen from 20, raised from seeds 1 to 20, by its scores on practice material, small talk and sleep. The table above was not used to choose it. This is how all 20 did:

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

| Condition | v3 remembers |
|---|---|
| Hippocampus working | 12 of 12 |
| Silenced straight after learning | 0 of 12 |
| Slept first (200 replays), then silenced | 11 of 12 |
| Slept first (400 replays), then silenced | 11 of 12 |
| Silenced while being taught | 0 of 12 |

This matches the pattern seen in people with hippocampal damage. It follows from having a fast memory system and a slow one, and is not coded as a rule.

## Next to a real brain

| | v3 | Human |
|---|---|---|
| Cells | 45,867 | About 86 billion |
| Inhibitory cells | 20% | About 20% in cortex |
| Firing rate | 0.2 per second while answering | About 0.16 per second in cortex, by one energy-based estimate ([Lennie, 2003](https://www2.bcs.rochester.edu/sites/plennie/pdfs/Lennie03a.pdf)) |
| Synapses per cell | About 64 | Thousands |

The firing rate is similar partly because the simulation only runs the steps it needs, so read that match with care.

## Limits

- **Most tests have 10 to 28 questions.** A difference of one or two answers means little.
- **The scores flatter it a little.** Settings were tuned on other splits of the same pool of quiz questions, so some of the 120 test questions had an indirect influence. The benchmark was also run many times during development, and it shaped the design. Expect lower scores on questions from elsewhere.
- **It overthinks.** Asked "is ice hot?", the shipped brain wanders off to "the opposite of up is down".
- **It only chains simple facts**, mostly of the form "X is a Y". It cannot weigh an argument, count past ten or read a paragraph.
- **Memory is finite.** There is room for roughly 700 short sentences, 455 of which are taken by its upbringing. After that, old memories are overwritten.
