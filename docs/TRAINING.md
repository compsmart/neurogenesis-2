# Raising a brain

`School.raise(brain)` in `web/school.js` takes a blank brain to a talking one in ten simulated days. It takes about 40 seconds on a laptop-class machine. The lessons are in `web/curriculum.js`.

```bash
npm run raise -- --seed 19 --out out.bin     # recreates the shipped brain exactly
npm run chat -- out.bin
```

The result depends only on the seed, the number of days and the code.

## The curriculum

| Material | Amount | Used for |
|---|---|---|
| Facts | 427 sentences | Heard once each, over the first six days |
| Call and response | 26 pairs | "how are you?" and similar |
| Recall quiz | 358 questions | 238 for practice, 120 held back for testing |
| Kinds, such as "fido is a dog" | 57 practice, 26 test | Joining facts |
| Likeness, such as "what is a pear?" | 24 practice, 17 test | Guessing from what a word resembles |
| Odd wordings, such as "what do cows eat?" | 16 practice, 12 test | Coping with strange words and plurals |

Test questions are never used in practice, and a test in `test/` checks that. The facts behind the recall quiz have been heard, but the questions themselves are new. The kinds puzzles go further: the answer is never stated anywhere.

## A day

1. **Listen.** About a sixth of the sentences, for the first six days. Each is stored in the hippocampus in one hearing.
2. **Sleep.** 220 memories are replayed into cortex.
3. **Practise.** 450 questions on the first two days, 900 after that. Right answers release dopamine. If it gets a recall question wrong, the teacher says the right sentence, and the brain ties the question to it. On puzzles, all it hears is right or wrong.
4. **Sleep on it.** From day three, see below.

The last four days are practice only. Exploration drops towards the end, so the brain settles down.

The teacher does not reward lucky guesses. A "yes" only counts if the fact behind it really bears on the question. Without that rule, brains learned bad habits, because a coin-flip is right half the time.

## Inventing thinking moves

Nobody gives v3 a way to think. It has three mental "muscles", and a move is one choice from each:

| Pick a word | Bring something to mind | Change the question |
|---|---|---|
| The one the memory is about | Something new from that memory | Swap it in |
| The one the memory leaves unexplained | Words it resembles | Add it |
| The strangest | Words spelled like it | |
| The rarest | What it usually goes with | |
| The last | | |

It can also simply drop the word it picked. That makes 5 × 4 × 2 + 5 = 45 possible moves. None is marked as useful.

**Finding them.** Each night it goes back over up to 60 questions it got wrong and rethinks each one up to 12 times with improvised moves. Some are random, some are whatever has worked before when it was stuck in the same way.

**Keeping them.** A combination becomes a habit, with its own cells in the striatum, once it has been tried at least five times in the same kind of situation, worked at least 60% of the time, and rescued at least three different questions.

**Losing them.** A habit is forgotten if its success rate falls below 42%, or if it is hardly used in the last two days.

The shipped brain adopted a habit 14 times and ended up with 5:

| Day | Move | The question that sparked it |
|---|---|---|
| 5 | Keep the word the memory is about, and add something new from that memory | can rover fly? |
| 5 | Swap the word the memory is about for something new from that memory | can leo hunt? |
| 6 | Swap the word the memory is about for words it resembles | is the owl green? |
| 7 | Swap the word the memory leaves unexplained for words spelled like it | where does a plane fly? |
| 9 | Swap the last word for words spelled like it | what do cows eat? |

The second and third are the two moves that were built by hand in v2. It found them on its own.

## What we learned along the way

- **More school is not better.** Brains given 14 days instead of 10 became overconfident and stopped admitting what they did not know.
- **Weak evidence breeds superstition.** With a lower bar for keeping habits, brains picked up tricks such as "drop the last word" from a few lucky wins.
- **Balance yes and no.** An early v2 only ever practised questions whose answer was yes, and learned to agree with everything.
