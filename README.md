# NeuroGenesis V10 · Browser senses

[Try a lesson and reproduce the tests](senses/README.md) · [Evaluation plan](senses/PLAN.md) · [Every prediction](senses/results/media.json) · [Page companion](senses/extension)

Run `npm start` and open [V10](http://127.0.0.1:8080/v10.html), or run `npm run v10:build` to create a standalone local HTML lab and the optional browser companion. The pretrained vision encoder and 112 sensory examples are included. No model service or API key is needed.

Drop in a picture or short clip, select an object, teach a name and ask “Is it an animal?” For a web lesson, share a public tab or load a snapshot with text, layout, captions and computed CSS. Review labels before learning them. The Code & CSS panel lets you see the effect of changing a style.

V10 paired one cat and one dog with pretrained MobileNet features and classified **68 of 80** other pet photos correctly. Native colour and edges alone got **40 of 80**. With 20 examples of each species the two paths got 70 and 38 respectively. The sound path recognised 49 of 64 four-way spoken commands from new speakers. The small fixed comparisons measure transfer within a narrow set of labels. A picture outside the course can still match an animal.

## NeuroGenesis V9 · Living lab

[Experiments and setup](cognition/README.md) · [V8 vs V9 conversation](cognition/results/conversation.json) · [Gymnasium training](cognition/gym_train.py) · [Prediction tests](cognition/results/transfer.json)

Run `npm start` and open [V9](http://127.0.0.1:8080/v9.html). Alternatively run `npm run v9:build` to make a standalone offline HTML file or `npm run v9 -- out/session.json` after creating the output directory for a terminal session.

Explore the difference between seeing two identical red balls and testing whether each floats. Teach a noun, its class and inherited properties. Leave a question open while the lab reads. A small recurrent circuit keeps track of the current subject. Gymnasium rewards connect colour and object words with sensor channels. Language patterns, search and numerical hypotheses are deliberately constrained.

## V8 · Learning lab

**[What it can do](bio/README.md)** · [Conversation assessment](bio/CONVERSATION.md) · [GPU run](bio/results/vast.json) · [Experiment plan](bio/PLAN.md)

Run `npm start` and open [the V8 lab](http://127.0.0.1:8080/bio8.html). For a standalone offline build, run `python bio/build.py` and open the HTML in the output directory. No external services are needed for conversation.

V8 combines an experimental spiking association memory with Lofi, a fixed grammar and a route planner. It can learn a made-up noun, follow several class links, apply corrections and execute grounded commands. It loses track of ordinary conversational references. The 100M figure measures the size of an associative simulation on GPU. Its small curriculum touched 8,502 of those cells. This is a research prototype with a limited vocabulary and task set.

## Hybrid experiment

[Run the hybrid and inspect its results](experiment/README.md) · [Training plan](experiment/PLAN.md) · [Vast.ai evidence](experiment/results/evaluation.json)

Run **npm start** and open **http://127.0.0.1:8080/hybrid.html**, or use **npm run hybrid** in a terminal. The hybrid combines the growing Lofi brain with a restricted English reader, verified memory retrieval, rule induction and navigation. The native program remains available at the root of the web server.

The hybrid uses no Transformer. Its original Lofi neurons learn locally. Its extra spiking readout and English helpers use offline gradient training. It answers a narrow set of questions and can be wrong, particularly when evidence is scarce. In the controlled rule test, a simple voting rule matched the learned readout.

## Original Lofi brain

The rest of this page describes the native v4 engine and its original benchmarks.

A small simulated brain you can talk to. It learns a fact from one sentence, asks questions of its own, sleeps to file its memories, and works out its own ways of thinking through trial and error. When it runs short of room, it grows new cells: 60,897 on day 10 and 317,647 on day 50. There is no backpropagation and there are no dependencies.

![Pixel drawing of the brain. Each dot stands for a few cells.](docs/brain.png)

```
you    marcus is a nurse
brain  i will remember that
brain  where does marcus live?
you    porto
brain  marcus lives in porto
you    where does marcus work?
brain  marcus is a nurse. a nurse works in the hospital
```

It is not a language model: it knows 1,671 words and about 2,500 short facts. What makes it interesting is how it gets there.

## Try it

You need Node 20 or later. There is nothing to install.

```bash
npm start           # the interactive page, at http://127.0.0.1:8080
npm run chat        # talk to it in a terminal (:help lists the commands)
npm run raise       # childhood: raise a brain from nothing, about 40 seconds
npm run life        # the next 40 days, about 5 minutes
npm run bench       # the same tests on every version, a few minutes
npm run amnesia     # does sleep protect new memories?
npm test
```

## What it does

- **Grows.** Each region sprouts new cells when it fills up or keeps being surprised. After 40 days in a bigger world it still knew over 99% of what it had been told. The same brain without growth had lost 95% of it, and most of its childhood too.
- **Asks.** It notices gaps, makes up a question by thinking of something similar, and learns from your answer.
- **Learns in one go.** Each new sentence recruits its own cells in the hippocampus.
- **Sleeps.** At night it replays the day into cortex. Silence the hippocampus straight after it learns 12 new facts and all 12 are gone. Let it sleep first and 11 survive. Nothing in the code says that should happen.
- **Groups words by use.** Animals, colors, numbers and days end up sharing cells without being told what any of them are.
- **Invents its own thinking moves.** It is born able to pick a word, bring something to mind and change the question. Those combine in 45 ways, plus one that arrives after childhood. It finds the useful ones by itself, and forgets the ones that stop working.
- **Breaks like a brain.** Silence any region and see what fails.

## How well it works

| Test | v1: no thinking | v2: moves built by hand | v3, or v4 on day 10 | v4 on day 50 |
|---|---|---|---|---|
| Picking the right fact, then following it (16) | 0% | 0% | 0% | 100% |
| Joining two facts (20) | 15% | 100% | 95% | 100% |
| Following a chain of six facts (12) | 0% | 100% | 92% | 75% |
| Recall quiz on childhood facts (120) | 92% | 96% | 94% | 94% |
| Odd wordings (28) | 57% | 61% | 61% | 64% |
| Knowing when to say no (12) | 83% | 100% | 83% | 75% |
| Guessing by likeness (10) | 0% | 90% | 60% | 60% |
| Admitting it does not know (10) | 100% | 100% | 90% | 60% |

The first row is the point of v4. Nobody taught it that skill, and the code did not change between day 10 and day 50. It came from living.

Not everything improved. It admits ignorance less often, and letting it choose its own questions taught it no more than a teacher choosing at random. Most of these tests are small, and results vary between brains. [Results](docs/RESULTS.md) has the full picture.

## Find your way around

| Path | What it is |
|---|---|
| `web/` | The page and the current engine (v4). `brain.js` is the brain itself, `world.js` the world it lives in |
| `scripts/` | Command-line tools |
| `test/` | Tests |
| `history/` | v1 to v3, kept so that the comparison can be re-run |
| `docs/` | How it works, how it is raised, and how well it does |

- [Architecture](docs/ARCHITECTURE.md): the cells, the regions, what happens during one question, and which parts are shortcuts
- [Raising a brain](docs/TRAINING.md): the curriculum, sleep, and how thinking moves are invented
- [Results](docs/RESULTS.md): every number, how it was measured, and its limits
- [Working on the code](docs/DEVELOPMENT.md): the API, the save format, and common changes

## What it is not

It is not a faithful simulation of a brain. The principles are borrowed from biology, but the wiring was designed, and several steps are shortcuts. They are listed in [Architecture](docs/ARCHITECTURE.md#what-is-a-shortcut).
