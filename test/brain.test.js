'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { engine, trained, ROOT } = require('../scripts/load.js');
const { Brain, School, Curriculum } = engine('v4'), go = Brain.finish, bytes = trained('v4');
const say = (x, s) => go(x.turn(s)).text;

test('recalls something it was raised on', () => assert.equal(say(Brain.load(bytes), 'what does the owl eat?'), 'the owl eats mice'));
test('learns a fact from one sentence', () => { const x = Brain.load(bytes); say(x, 'the dragon eats rocks'); assert.match(say(x, 'what does the dragon eat?'), /rocks/); });
test('follows a chain of facts', () => { const x = Brain.load(bytes); say(x, 'bella is a poodle'); assert.match(say(x, 'what does bella eat?'), /the dog eats bones$/); });
test('admits it does not know', () => assert.match(say(Brain.load(bytes), 'what is a gloop?'), /^i do not know/));
test('swaps you and i', () => assert.deepEqual(Brain.flip(Brain.tokens('How are you?')), ['how', 'am', 'i']));
test('a brain survives saving and loading', () => { const x = Brain.load(bytes); say(x, 'the ferry leaves at nine'); const y = Brain.load(x.save()); assert.match(say(y, 'when does the ferry leave?'), /nine/); assert.deepEqual(y.moves.filter(Boolean).length, x.moves.filter(Boolean).length); });
test('no hippocampus, no new memories', () => { const x = Brain.load(bytes); x.R.hip.loss = 1; say(x, 'the dragon eats rocks'); x.R.hip.loss = 0; assert.doesNotMatch(say(x, 'what does the dragon eat?'), /rocks/); });
test('silencing any region never throws', () => { for (const r of Brain.REGIONS) for (const loss of [0.5, 1]) { const x = Brain.load(bytes); x.R[r[0]].loss = loss; for (const s of ['what does the cat eat?', 'the gloop eats grass', 'is ice hot?', 'tell me about the moon']) assert.equal(typeof say(x, s), 'string'); go(x.feedback(1)); go(x.feedback(-1)); go(x.sleep(10, { dream: 1 })); } });
test('odd input is harmless', () => { for (const s of ['', '   ', '???', 'ação não é fácil', 'a'.repeat(400), 'the', '<b>hi</b>']) assert.equal(typeof say(Brain.load(bytes), s), 'string'); });
test('facts that go round in a circle do not hang it', () => { const x = Brain.load(bytes); for (const s of ['a wug is a dax', 'a dax is a fep', 'a fep is a wug']) say(x, s); assert.equal(typeof say(x, 'what does a wug eat?'), 'string'); });
test('test questions are never used in training', () => { const seen = new Set([...School.split().study, ...Curriculum.hops, ...Curriculum.like, ...Curriculum.odd].map(x => x[0])); for (const [q] of [...School.split().hold, ...Curriculum.hopTest, ...Curriculum.likeTest, ...Curriculum.oddTest]) assert.ok(!seen.has(q), q); });
test('facts taught to earlier versions can be carried over', () => {
  const oldFacts = require(path.join(ROOT, 'web/migrate.js'));
  for (const v of ['v1', 'v2']) { const B = engine(v).Brain, x = B.load(trained(v)); B.finish(x.turn('the ferry leaves at nine')); assert.ok(oldFacts(x.save()).includes('the ferry leaves at nine'), v); }
});
test('the page ships the files it loads', () => { const html = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8'); for (const [, f] of html.matchAll(/<script src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, 'web', f)), f); });

/* growing up */
const World = require('../web/world.js'), Life = require('../web/life.js');
test('a word it never met gets cells of its own, however many it knows', () => { const x = Brain.load(bytes), n = x.words.length; const A = ['gro', 'bli', 'fu', 'sna', 'que', 'dro', 'pli', 'voo', 'cra', 'jin'], B = ['mpt', 'xel', 'rgo', 'nky', 'dth', 'zzi', 'lph', 'wsa', 'bbo', 'ckle', 'ffu', 'tz', 'gny', 'rv', 'mble', 'ndo', 'skt', 'pwi', 'hut', 'yam']; for (const p of A) for (const q of B) go(x.hear([p + q], { strict: true })); assert.equal(x.words.length, n + 200); assert.ok(x.W >= x.words.length); assert.match(say(x, 'what does the owl eat?'), /mice/); });
test('it grows memory cells instead of overwriting old memories', () => { const x = Brain.load(bytes), h = x.H; x.free = 0; say(x, 'the dragon eats rocks'); assert.ok(x.H > h); assert.match(say(x, 'what does the dragon eat?'), /rocks/); });
test('a grown brain survives saving and loading', () => { const x = Brain.load(bytes); x.moreMemory(300); x.moreWords(150); say(x, 'the dragon eats rocks'); const y = Brain.load(x.save()); assert.equal(y.N, x.N); assert.equal(y.synapses(), x.synapses()); assert.match(say(y, 'what does the dragon eat?'), /rocks/); });
test('it asks about something it was just told', () => { const x = Brain.load(bytes); say(x, 'marcus is a nurse'); const a = go(x.wonderAbout(1, x.id.get('marcus'))); assert.ok(a && a.q.includes(x.id.get('marcus'))); });
test('it turns a one-word answer into a sentence', () => { const x = Brain.load(bytes); say(x, 'marcus is a nurse'); const m = x.id.get('marcus'); let s = null; for (let k = 0; k < 4 && !s; k++) { const a = go(x.wonderAbout(1, m)); if (!a) break; s = go(x.phrase(a, [x.id.get('cheese')])); } assert.ok(s && s.includes(m) && s.includes(x.id.get('cheese')) && s.length > 2); });
test('a surprising word surprises it more than a familiar one', () => { const x = Brain.load(bytes); x.ctx = [0, 0, 0]; go(x.advance(0)); for (const w of ['the', 'cat', 'eats']) go(x.advance(x.id.get(w))); assert.ok(x.surprise(x.id.get('fish')) < x.surprise(x.id.get('purple'))); });
test('the world answers questions about itself, and nothing it is tested on was told', () => { for (const f of World.facts.slice(0, 50)) assert.equal(World.ask(f.q).s, f.s); const told = new Set(World.facts.map(f => f.q)); for (const f of World.inferred) assert.ok(!told.has(f.q)); });
test('it can live a day', () => { const x = Brain.load(bytes), r = go(Life.live(x, { days: 1, start: 50, at: 0, seed: 3, told: [], lessons: 5, own: 2, trials: 20, replays: 20 })); assert.ok(r.told.length >= 5); });
