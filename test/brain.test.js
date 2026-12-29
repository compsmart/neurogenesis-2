'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { engine, trained, ROOT } = require('../scripts/load.js');
const { Brain, School, Curriculum } = engine('v3'), go = Brain.finish, bytes = trained('v3');
const say = (x, s) => go(x.turn(s)).text;

test('recalls something it was raised on', () => assert.equal(say(Brain.load(bytes), 'what does the owl eat?'), 'the owl eats mice'));
test('learns a fact from one sentence', () => { const x = Brain.load(bytes); say(x, 'the dragon eats rocks'); assert.match(say(x, 'what does the dragon eat?'), /rocks/); });
test('follows a chain of facts', () => { const x = Brain.load(bytes); say(x, 'bella is a poodle'); assert.match(say(x, 'what does bella eat?'), /the dog eats bones$/); });
test('admits it does not know', () => assert.match(say(Brain.load(bytes), 'what is a zebra?'), /^i do not know/));
test('swaps you and i', () => assert.deepEqual(Brain.flip(Brain.tokens('How are you?')), ['how', 'am', 'i']));
test('a brain survives saving and loading', () => { const x = Brain.load(bytes); say(x, 'the ferry leaves at nine'); const y = Brain.load(x.save()); assert.match(say(y, 'when does the ferry leave?'), /nine/); assert.deepEqual(y.moves.filter(Boolean).length, x.moves.filter(Boolean).length); });
test('no hippocampus, no new memories', () => { const x = Brain.load(bytes); x.R.hip.loss = 1; say(x, 'the dragon eats rocks'); x.R.hip.loss = 0; assert.doesNotMatch(say(x, 'what does the dragon eat?'), /rocks/); });
test('silencing any region never throws', () => { for (const r of Brain.REGIONS) for (const loss of [0.5, 1]) { const x = Brain.load(bytes); x.R[r[0]].loss = loss; for (const s of ['what does the cat eat?', 'the zebra eats grass', 'is ice hot?', 'tell me about the moon']) assert.equal(typeof say(x, s), 'string'); go(x.feedback(1)); go(x.feedback(-1)); go(x.sleep(10, { dream: 1 })); } });
test('odd input is harmless', () => { for (const s of ['', '   ', '???', 'ação não é fácil', 'a'.repeat(400), 'the', '<b>hi</b>']) assert.equal(typeof say(Brain.load(bytes), s), 'string'); });
test('facts that go round in a circle do not hang it', () => { const x = Brain.load(bytes); for (const s of ['a wug is a dax', 'a dax is a fep', 'a fep is a wug']) say(x, s); assert.equal(typeof say(x, 'what does a wug eat?'), 'string'); });
test('test questions are never used in training', () => { const seen = new Set([...School.split().study, ...Curriculum.hops, ...Curriculum.like, ...Curriculum.odd].map(x => x[0])); for (const [q] of [...School.split().hold, ...Curriculum.hopTest, ...Curriculum.likeTest, ...Curriculum.oddTest]) assert.ok(!seen.has(q), q); });
test('facts taught to earlier versions can be carried over', () => {
  const oldFacts = require(path.join(ROOT, 'web/migrate.js'));
  for (const v of ['v1', 'v2']) { const B = engine(v).Brain, x = B.load(trained(v)); B.finish(x.turn('the ferry leaves at nine')); assert.ok(oldFacts(x.save()).includes('the ferry leaves at nine'), v); }
});
test('the page ships the files it loads', () => { const html = fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8'); for (const [, f] of html.matchAll(/<script src="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, 'web', f)), f); });
