# Working on the code

Plain JavaScript, no build step and no dependencies. Files in `web/` are loaded as ordinary scripts in the browser and with `require` in Node.

| File | Job |
|---|---|
| `web/brain.js` | The brain: cells, synapses, memory, thinking, speech, sleep, saving |
| `web/things.js` | Properties: taking sentences apart, comparing, guessing |
| `web/mind.js` | Conversation, idle thought, drawing conclusions |
| `web/room.js` | The room: seeing, naming, walking, deeds, play |
| `web/school.js` | How a brain is raised and tested |
| `web/curriculum.js` | Everything it is taught and asked |
| `web/world.js` | The bigger world: its facts, and what follows from them |
| `web/life.js` | One day after another: listening, asking, school, sleep |
| `web/atlas.js` | Finds a dot for every cell, again each time the brain grows |
| `web/app.js` | The page: drawing, chat, sound, damage, saving in the browser |
| `web/migrate.js` | Reads brains saved by v1 to v3. v4 brains load directly and then mature |
| `web/lobe.json` | The shipped brain, compressed |

## Using the engine

The simulation is written as generators, and each `yield` is one millisecond. The page steps through them slowly so you can watch. Everywhere else, `Brain.finish` runs them to the end.

```js
const { engine, trained } = require('./scripts/load.js');
const { Brain } = engine('v5'), go = Brain.finish;
const brain = Brain.load(trained('v5'));

go(brain.converse('bella is a poodle'));
const r = go(brain.converse('what does bella eat?'));
r.text;                       // what it said
r.kind;                       // tell, yes, no, dunno, story, stored, reminded, cortex, ...
r.chain;                      // the thinking moves it used

go(brain.feedback(1));        // praise; -1 scolds
go(brain.sleep(110, { dream: 3, onDream: console.log }));
brain.R.hip.loss = 0.5;       // silence half the hippocampus
brain.moves.filter(Boolean);  // moves it has invented
const bytes = brain.save();   // Uint8Array, for Brain.load

// things, idle thought and the room
brain.facetsOf(brain.id.get('otter'));                  // [{ tie: 'is a', value, w, ... }, ...]
go(brain.muse());                                       // { kind: 'insight' | 'memory' | 'wonder' | 'play' | 'sleepy' | 'blank', text, steps }
brain.birthRoom([['ball', 'red'], ['box', 'blue']]);    // a new room
go(brain.converse('push the red ball'));

// curiosity
const a = go(brain.wonderAbout());                      // or wonderAbout(1, wordId) for one topic
a.q.map(w => brain.words[w]).join(' ');                 // its question
go(brain.phrase(a, [brain.id.get('porto')]));           // a short answer as a whole sentence

// more life
const Life = require('./web/life.js');
go(Life.live(brain, { days: 1, start: 50, at: 1800, seed: 101, told: [], on: console.log }));
```

`Life.live` returns `{ told, at }`. Pass both back in to carry on where it stopped. `brain.growth = false` stops a brain from growing. Add `deep: true` to switch on the v5 parts.

`converse` is for mature brains (`brain.deep`). `turn` is the older, single-question path, and `converse` uses it underneath. With `deep` off the engine behaves exactly like v4.

`turn` treats what it hears as coming from someone else, so "you" becomes "I". Pass `{ raw: true }` to skip that.

## Common changes

**Teach it something new for good.** Add sentences to `facts` in `curriculum.js`, and questions to `quiz`. Keep sentences short and lower case, without punctuation. Then raise a new brain.

**Replace the shipped brain.**

```bash
npm run raise -- --seed 19 --out child.bin
npm run life -- --brain child.bin --seed 101 --out grown.bin --state grown.json
npm run life -- --deep --brain grown.bin --state-in grown.json --days 25 --out older.bin --state older.json
node scripts/ship.js --brain older.bin --state older.json
npm run bench -- v5
```

The scores printed on the page are typed into `web/app.js` (`GROW`, `UP` and `CMP`), so update those too.

**Add a thinking part.** Extend `MUSCLES`, then `attend` or `fetch`, and widen the pools at `FROM`, `TO` and `EDIT`. The number of striatal cells is `POOLS` × 24.

**Change the world.** Add facts to `world.js` with the question each one answers. Nothing else needs to know.

**Try other settings.** They are all in `this.P`. Raise several seeds before judging a change: one brain can easily differ from the next by ten points.

## Save format

`save()` writes a version number and header as JSON, then the per-cell arrays, then each tract: sizes, targets as 16-bit numbers (32-bit once a region passes 65,535 cells), and weights as one byte each. It is about 3 MB on day 10 and 25 MB on day 79, or 8.7 MB as shipped. Tracts that are mirror images of others are not saved; they are rebuilt on loading.

The header also records how far each region has grown, so a grown brain loads at its grown size. v3 files load directly, as ten-day-olds, and v4 files at whatever age they were.

If you change a region's size or the order of the tracts, old saves will not load. Raise `v` in the header and add the old layout to `LAYOUT` in `migrate.js`. The page then reads the sentences people taught the old brain and teaches them to the new one.

## The page

`npm start` serves `web/`. Opening `index.html` directly will not work, because the browser blocks it from fetching `lobe.json`. If that file cannot be loaded or unpacked, the page raises a brain on the spot instead.

What people teach the brain is saved in their own browser, in IndexedDB. Nothing is sent anywhere. Fonts come from Google Fonts, and the page still works without them.
