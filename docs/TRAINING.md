# Raising a brain

There are three parts: ten days of childhood, 40 days in a bigger world, then a grown-up life with properties, conversation, a room and evenings alone.

## Childhood

`School.raise(brain)` in `web/school.js` takes a blank brain to a talking one in ten simulated days. It takes about 40 seconds on a laptop-class machine. The lessons are in `web/curriculum.js`.

```bash
npm run raise -- --seed 19 --out child.bin     # the shipped brain as it was on day 10
npm run life -- --brain child.bin --seed 101 --out grown.bin --state grown.json     # its next 40 days
npm run life -- --deep --brain grown.bin --state-in grown.json --days 25 --out older.bin --state older.json
npm run chat -- older.bin
```

The result depends only on the seed, the number of days and the code.

### The curriculum

| Material | Amount | Used for |
|---|---|---|
| Facts | 427 sentences | Heard once each, over the first six days |
| Call and response | 26 pairs | "how are you?" and similar |
| Recall quiz | 358 questions | 238 for practice, 120 held back for testing |
| Kinds, such as "fido is a dog" | 57 practice, 26 test | Joining facts |
| Likeness, such as "what is a pear?" | 24 practice, 17 test | Guessing from what a word resembles |
| Odd wordings, such as "what do cows eat?" | 16 practice, 12 test | Coping with strange words and plurals |

Test questions are never used in practice, and a test in `test/` checks that. The facts behind the recall quiz have been heard, but the questions themselves are new. The kinds puzzles go further: the answer is never stated anywhere.

### A childhood day

1. **Listen.** About a sixth of the sentences, for the first six days. Each is stored in the hippocampus in one hearing.
2. **Sleep.** 220 memories are replayed into cortex.
3. **Practise.** 450 questions on the first two days, 900 after that. Right answers release dopamine. If it gets a recall question wrong, the teacher says the right sentence, and the brain ties the question to it. On puzzles, all it hears is right or wrong.
4. **Sleep on it.** From day three, see below.

The last four days are practice only. Exploration drops towards the end, so the brain settles down.

The teacher does not reward lucky guesses. A "yes" only counts if the fact behind it really bears on the question. Without that rule, brains learned bad habits, because a coin-flip is right half the time.

## Inventing thinking moves

Nobody gives it a way to think. It has three mental "muscles", and a move is one choice from each:

| Pick a word | Bring something to mind | Change the question |
|---|---|---|
| The one the memory is about | Something new from that memory | Swap it in |
| The one the memory leaves unexplained | Words it resembles | Add it |
| The strangest | Words spelled like it | |
| The rarest | What it usually goes with | |
| The last | | |

It can also simply drop the word it picked. That makes 5 × 4 × 2 + 5 = 45 possible moves. After childhood there is one more: set the memory aside and look for another. None is marked as useful.

**Finding them.** Each night it goes back over up to 60 questions it got wrong and rethinks each one up to 12 times with improvised moves. Some are random, some are whatever has worked before when it was stuck in the same way.

**Keeping them.** A combination becomes a habit, with its own cells in the striatum, once it has been tried at least five times in the same kind of situation, worked at least 60% of the time, and rescued at least three different questions.

**Losing them.** In childhood a habit is forgotten if its success rate falls below 42%, or if it is hardly used in the last two days. Later it is judged only by its own record, and one that has served long and well is forgiven a bad patch. Without that, grown brains kept dropping their best habits.

During childhood the shipped brain adopted a habit 14 times and ended up with 5:

| Day | Move | The question that sparked it |
|---|---|---|
| 5 | Keep the word the memory is about, and add something new from that memory | can rover fly? |
| 5 | Swap the word the memory is about for something new from that memory | can leo hunt? |
| 6 | Swap the word the memory is about for words it resembles | is the owl green? |
| 7 | Swap the word the memory leaves unexplained for words spelled like it | where does a plane fly? |
| 9 | Swap the last word for words spelled like it | what do cows eat? |

The second and third are the two moves that were built by hand in v2. It found them on its own.

## Life after childhood

`Life.live(brain)` in `web/life.js` runs one day after another in the world of `web/world.js`: 3,390 facts about animals, countries, jobs, food, things, and a town of 600 invented people. That is about seven times what childhood held.

Each day:

1. **It is told 45 things**, once each, in random order.
2. **It asks up to 20 questions of its own.** The world answers if it can, and otherwise nobody knows.
3. **It goes to school**: 220 questions on today, earlier days, childhood, things that merely follow from what it knows, and things it should admit it does not know.
4. **It sleeps**: 320 replays, most often of what surprised it, then up to 40 failed puzzles to rethink.

On the first morning its late-maturing parts come on line, and it sleeps on its whole childhood.

Its questions start out odd and mostly get better, though the odd ones never stop. From the shipped brain's life:

| Day | It asked | Answer |
|---|---|---|
| 11 | how many ferret does a year have? | nobody knows |
| 11 | where do trees country? | nobody knows |
| 12 | what color is the jaguar? | yellow |
| 20 | where does the seahorse live? | reef |
| 28 | what does the vulture eat? | carcasses |
| 50 | what is a stool used for? | sitting |
| 50 | is a bucket a machine? | nobody knows |

`npm run life -- --without growth` (or `surprise`, or `curiosity`) switches one part off, which is how the comparisons in [Results](RESULTS.md) were made.

## Growing up properly

`Life.live(brain, { deep: true })` switches on everything new in v5 (`maturity()`), and the days carry on. On the first morning it does three things:

- **Takes stock.** It goes back over every memory and files the properties in it.
- **Learns its room.** 900 short lessons: someone points at a thing and names it, and it tries out steps and deeds until they earn praise. Eight pairings of color and thing, and eight of deed and thing, are never shown. They are kept for the exam (`APART`).
- **Hears a few words** it will need for talking, such as "because" and "both".

After that a day looks like this. New steps are in bold.

1. It is told 45 things.
2. It asks up to 20 questions.
3. **Errands.** Ten things or people are placed somewhere and half are moved again. Only the latest place is right.
4. **Manners.** Remarks such as "why?", "say that again" or "how are they alike?", mixed in with ordinary sentences. It learns which kind of reply each wants.
5. School. **About half as many questions again** are about links: chains it can follow, chains that prove nothing, words it has never met, and yes or no both ways round. Every answer adjusts the trust in the links it used.
6. **An evening alone.** 60 idle moments. What it works out, it keeps.
7. It sleeps.

The trap questions matter. "Oslu has a cat. What does Oslu eat?" has no answer, and practising that is how it learns that having something is not being it.

## What we learned along the way

- **More school is not better.** Brains given 14 days instead of 10 became overconfident and stopped admitting what they did not know.
- **Practice has to stay varied.** Grown brains drilled mostly on facts got worse at guessing and at admitting ignorance. Both need a share of every school day.
- **One misjudged word can spoil everything.** With thousands of memories, "does" looked like a rare and telling word, and answers fell apart until words heard constantly but hardly ever stored were treated as grammar.
- **Weak evidence breeds superstition.** With a lower bar for keeping habits, brains picked up tricks such as "drop the last word" from a few lucky wins.
- **Balance yes and no.** An early v2 only ever practised questions whose answer was yes, and learned to agree with everything.
- **Letting it learn when to follow a link did not work.** The choice was too unstable. Following a felt link is now automatic, and what is learned is which links to trust.
- **It must be picky about its own conclusions.** Early on it filled its memory with false insights. It now stores one only if every link in the chain has proved itself.
- **Storing properties too well broke amnesia.** When property cells learned at full strength at once, silencing the hippocampus no longer mattered. New properties now start weak and need sleep.
