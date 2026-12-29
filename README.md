# Lofi brain

A small simulated brain you can talk to. It has 45,867 spiking cells arranged in brain-like regions. It learns a fact from one sentence, sleeps to file its memories, and works out its own ways of thinking through trial and error. There is no backpropagation and there are no dependencies.

![Pixel drawing of the brain. Each pixel is one cell.](docs/brain.png)

```
you    bella is a poodle
brain  i will remember that
you    what does bella eat?
brain  bella is a poodle. a poodle is a dog. the dog eats bones
```

It is a toddler, not a language model: 491 words and short facts. What makes it interesting is how it gets there.

## Try it

You need Node 20 or later. There is nothing to install.

```bash
npm start           # the interactive page, at http://127.0.0.1:8080
npm run chat        # talk to it in a terminal (:help lists the commands)
npm run raise       # raise a brain from nothing, about 40 seconds
npm run bench       # the same tests on all three versions, about a minute
npm run amnesia     # does sleep protect new memories?
npm test
```

## What it does

- **Learns in one go.** Each new sentence recruits its own cells in the hippocampus.
- **Sleeps.** At night it replays the day into cortex. Silence the hippocampus straight after it learns 12 new facts and all 12 are gone. Let it sleep first and 11 survive. Nothing in the code says that should happen.
- **Groups words by use.** Animals, colors, numbers and days end up sharing cells without being told what any of them are.
- **Invents its own thinking moves.** It is born able to pick a word, bring something to mind and change the question. Those combine in 45 ways. It finds the useful ones by itself, and forgets the ones that stop working.
- **Breaks like a brain.** Silence any region and see what fails.

## How well it works

| Test | v1: no thinking | v2: moves built by hand | v3: moves it invented |
|---|---|---|---|
| Recall quiz (120 questions) | 92% | 96% | 94% |
| Joining two facts (20) | 15% | 100% | 95% |
| Following a chain of six facts (12) | 0% | 100% | 92% |
| Guessing by likeness (10) | 0% | 90% | 60% |
| Knowing when to say no (12) | 83% | 100% | 83% |
| Odd wordings (28) | 57% | 61% | 61% |
| Signals sent per answer | 92,023 | 22,088 | 42,578 |

The brain that taught itself comes close to the one designed by hand, but does not beat it. Most of these tests are small, and results vary between brains. [Results](docs/RESULTS.md) has the full picture, including 20 brains raised from different seeds.

## Find your way around

| Path | What it is |
|---|---|
| `web/` | The page and the current engine (v3). `brain.js` is the brain itself |
| `scripts/` | Command-line tools |
| `test/` | Tests |
| `history/` | v1 and v2, kept so that the comparison can be re-run |
| `docs/` | How it works, how it is raised, and how well it does |

- [Architecture](docs/ARCHITECTURE.md): the cells, the regions, what happens during one question, and which parts are shortcuts
- [Raising a brain](docs/TRAINING.md): the curriculum, sleep, and how thinking moves are invented
- [Results](docs/RESULTS.md): every number, how it was measured, and its limits
- [Working on the code](docs/DEVELOPMENT.md): the API, the save format, and common changes

## What it is not

It is not a faithful simulation of a brain. The principles are borrowed from biology, but the wiring was designed, and several steps are shortcuts. They are listed in [Architecture](docs/ARCHITECTURE.md#what-is-a-shortcut).
