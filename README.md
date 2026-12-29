# Lofi brain

A small simulated brain you can talk to. It learns a fact from one sentence, follows a short conversation, compares things, acts in a little room, and carries on thinking when you leave it alone. It sleeps to file its memories, and when it runs short of room it grows new cells: 60,897 on day 10 and 613,551 on day 79. There is no backpropagation and there are no dependencies.

![Pixel drawing of the brain. Each dot stands for a few cells.](docs/brain.png)

```
you    my dog is called pixel
brain  i will remember that
you    pixel likes cheese
brain  your dog is called pixel
you    what does he like?
brain  pixel likes cheese
you    how is a shark like a whale?
brain  they both can not walk and they both can swim
you    push the red ball
brain  i push the red ball
```

It is not a language model: it knows 1,864 words and about 4,400 short memories. What makes it interesting is how it gets there.

## Try it

You need Node 20 or later. There is nothing to install.

```bash
npm start           # the interactive page, at http://127.0.0.1:8080
npm run chat        # talk to it in a terminal (:help lists the commands)
npm run raise       # childhood: raise a brain from nothing, about 40 seconds
npm run life        # the next 40 days, about 5 minutes
npm run talk        # the conversation, comparing and room exams
npm run shapes      # the puzzle exam
npm run alone       # leave it alone and see what it thinks about
npm run bench       # the same tests on every version, a few minutes
npm run amnesia     # does sleep protect new memories?
npm test
```

## What it does

- **Knows things by their properties.** An otter is not only a word: it lights up "is a mammal" and "eats fish". That is how it says what two things share, how they differ, and which one is the odd one out.
- **Follows connections.** It can join facts through any kind of link, and learns from right and wrong which links carry something over. A judge works in the court, so Marta the judge does too. Marta has a cat, but that does not make her eat fish.
- **Sees and acts.** In a small room it learned what "red" and "ball" look like and what "push" does. It carries out most orders whose words it had never practised together.
- **Has an inner life.** Left alone it mulls things over, plays, puts two facts together and keeps the result, thinks of something to ask you, or dozes off.
- **Grows.** Each region sprouts new cells when it fills up or keeps being surprised. The same brain without growth lost 95% of what it was told, and most of its childhood too.
- **Learns in one go, then sleeps on it.** Silence the hippocampus straight after it learns 12 new facts and all 12 are gone. Let it sleep first and they survive. Nothing in the code says that should happen.
- **Invents its own thinking moves.** It is born able to pick a word, bring something to mind and change the question. It finds the useful combinations by itself, and forgets the ones that stop working.
- **Breaks like a brain.** Silence any region and see what fails.

## How well it works

Each exam was written and committed before the parts it tests were built. v5 sat them once, unseen. Figures are averages of three brains.

| Sealed exam | Questions | v4, day 50 | v5, day 75 |
|---|---|---|---|
| Conversation: who "he" is, why, what were we talking about | 31 | 29% | 86% |
| Alike and different | 14 | 17% | 90% |
| Orders whose words were never practised together | 40 | 0%, it had no body | 75% |
| New kinds of puzzle | 41 | 20% | 70% |

The exams also exposed several bugs, which were then fixed. The shipped brain scores higher on the same questions, but that is no longer a fair test. [Results](docs/RESULTS.md) has both sets of numbers, and what still fails.

The older tests, on the brain that ships:

| Test | v1 | v3 | v4, day 50 | v5, day 79 |
|---|---|---|---|---|
| Recall quiz on childhood facts (120) | 92% | 94% | 94% | 100% |
| Joining two facts (20) | 15% | 95% | 100% | 100% |
| Following a chain of six facts (12) | 0% | 92% | 75% | 83% |
| Picking the right fact, then following it (16) | 0% | 0% | 100% | 100% |
| Knowing when to say no (12) | 83% | 83% | 75% | 100% |
| Admitting it does not know (10) | 100% | 90% | 60% | 100% |
| Guessing by likeness (10) | 0% | 60% | 60% | 70% |
| Odd wordings (28) | 57% | 61% | 64% | 64% |

Most of these tests are small, and results vary between brains.

## Find your way around

| Path | What it is |
|---|---|
| `web/` | The page and the current engine (v5). `brain.js` is the brain itself, `things.js` properties and comparing, `mind.js` conversation and idle thought, `room.js` its room, `world.js` the world it is told about |
| `scripts/` | Command-line tools |
| `test/` | Tests |
| `exams/` | The sealed exams, and the practice versions |
| `history/` | v1 to v4, kept so that the comparison can be re-run |
| `docs/` | How it works, how it is raised, and how well it does |

- [Architecture](docs/ARCHITECTURE.md): the cells, the regions, what happens during one question, and which parts are shortcuts
- [Raising a brain](docs/TRAINING.md): the curriculum, sleep, and how thinking moves are invented
- [Results](docs/RESULTS.md): every number, how it was measured, and its limits
- [Working on the code](docs/DEVELOPMENT.md): the API, the save format, and common changes

## What it is not

It is not a faithful simulation of a brain. The principles are borrowed from biology, but the wiring was designed, and several steps are shortcuts. Nothing here suggests that it feels or is aware of anything. The shortcuts are listed in [Architecture](docs/ARCHITECTURE.md#what-is-a-shortcut).
