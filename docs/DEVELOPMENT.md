# Working on the code

Plain JavaScript, no build step and no dependencies. Files in `web/` are loaded as ordinary scripts in the browser and with `require` in Node.

| File | Job |
|---|---|
| `web/brain.js` | The brain: cells, synapses, memory, thinking, speech, sleep, saving |
| `web/school.js` | How a brain is raised and tested |
| `web/curriculum.js` | Everything it is taught and asked |
| `web/atlas.js` | Gives each cell its pixel |
| `web/app.js` | The page: drawing, chat, sound, damage, saving in the browser |
| `web/migrate.js` | Reads brains saved by v1 and v2 |
| `web/lobe.json` | The shipped brain, compressed |

## Using the engine

The simulation is written as generators, and each `yield` is one millisecond. The page steps through them slowly so you can watch. Everywhere else, `Brain.finish` runs them to the end.

```js
const { engine, trained } = require('./scripts/load.js');
const { Brain } = engine('v3'), go = Brain.finish;
const brain = Brain.load(trained('v3'));

go(brain.turn('bella is a poodle'));
const r = go(brain.turn('what does bella eat?'));
r.text;                       // what it said
r.kind;                       // tell, yes, no, dunno, story, stored, reminded, cortex, ...
r.chain;                      // the thinking moves it used

go(brain.feedback(1));        // praise; -1 scolds
go(brain.sleep(110, { dream: 3, onDream: console.log }));
brain.R.hip.loss = 0.5;       // silence half the hippocampus
brain.moves.filter(Boolean);  // moves it has invented
const bytes = brain.save();   // Uint8Array, for Brain.load
```

`turn` treats what it hears as coming from someone else, so "you" becomes "I". Pass `{ raw: true }` to skip that.

## Common changes

**Teach it something new for good.** Add sentences to `facts` in `curriculum.js`, and questions to `quiz`. Keep sentences short and lower case, without punctuation. Then raise a new brain.

**Replace the shipped brain.**

```bash
npm run raise -- --seed 19 --out web/lobe.json
npm run bench -- v3
```

The scores printed on the page are typed into `web/app.js` (`UP` and `CMP`), so update those too.

**Add a thinking part.** Extend `MUSCLES`, then `attend` or `fetch`, and widen the pools at `FROM`, `TO` and `EDIT`. The number of striatal cells is `POOLS` × 24.

**Try other settings.** They are all in `this.P`. Raise several seeds before judging a change: one brain can easily differ from the next by ten points.

## Save format

`save()` writes a version number and header as JSON, then the per-cell arrays, then each tract: sizes, targets as 16-bit numbers, and weights as one byte each. It is about 2.9 MB, or 1 MB compressed.

If you change a region's size or the order of the tracts, old saves will not load. Raise `v` in the header and add the old layout to `LAYOUT` in `migrate.js`. The page then reads the sentences people taught the old brain and teaches them to the new one.

## The page

`npm start` serves `web/`. Opening `index.html` directly will not work, because the browser blocks it from fetching `lobe.json`. If that file cannot be loaded or unpacked, the page raises a brain on the spot instead.

What people teach the brain is saved in their own browser, in IndexedDB. Nothing is sent anywhere. Fonts come from Google Fonts, and the page still works without them.
