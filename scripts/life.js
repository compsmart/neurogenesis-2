'use strict';
/* Grow a brain up: 40 more days in a bigger world, with checks along the way.
   node scripts/life.js [--brain childhood.bin] [--days 40] [--seed 77] [--without growth|surprise|curiosity] [--check 10] [--out file.bin] [--state file.json] [--log file.json] [--quiet]
   To carry on with a grown one, now with an inner life:  node scripts/life.js --deep --brain grown.bin --state-in grown.json --days 20 --out older.bin --state older.json */
const fs = require('fs'), { engine, trained, describe } = require('./load.js');
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const { Brain, School } = engine('v5'), Life = require('../web/life.js'), World = require('../web/world.js'), go = Brain.finish;
const s0 = opt('state-in') ? JSON.parse(fs.readFileSync(opt('state-in'), 'utf8')) : null, deep = process.argv.includes('--deep');
const b = Brain.load(opt('brain') ? fs.readFileSync(opt('brain')) : trained('v3')), without = opt('without', ''), days = +opt('days', 40), quiet = process.argv.includes('--quiet'), log = [], t0 = Date.now();
for (const x of (opt('p', '') || '').split(',').filter(Boolean)) b.P[x.split('=')[0]] = +x.split('=')[1];
if (without === 'growth') b.growth = false;
const every = (l, n) => { const s = Math.max(1, l.length / n), a = []; for (let i = 0; i < l.length; i += s) a.push(l[i | 0]); return a; }, pc = x => Math.round(x * 100);
const { hold } = School.split(), sample = every(World.facts, 240);
function check(told) {
  const x = Brain.load(b.save()); x.growth = b.growth; const exam = l => l.length ? go(School.exam(x, l)) : 0, q = f => [f.q, f.a], y = {};
  y.world = exam(sample.map(q)); y.kept = exam(every(told, 200).map(q)); y.child = exam(hold); const inf = Life.follows(told); y.follows = inf.length ? exam(every(inf, 100).map(q)) : null; y.followable = inf.length; y.allFollows = exam(every(World.inferred, 150).map(q));
  x.R.hip.loss = 1; y.cortex = cloze(x, every(told, 200)); return y;
}
/* with the hippocampus gone: does cortex alone finish the sentence? */
function cloze(x, l) { let n = 0; for (const f of l) { const w = f.s.split(' ').map(s => x.id.get(s)); if (w.includes(undefined)) continue; x.ctx = [0, 0, 0]; go(x.advance(0)); for (const i of w.slice(0, -1)) go(x.advance(i)); const e = x.expect(1)[0]; if (e && e.word === x.words[w.at(-1)]) n++; } return n / l.length; }
if (without === 'surprise') { const f = b.adolescence; b.adolescence = function () { f.call(this); this.wonder = false; }; }
const told0 = s0 ? s0.told.map(i => World.facts[i]) : [], day0 = s0 ? s0.day : 10; log.push({ day: day0, ...check(told0) });
const r = go(Life.live(b, { days, deep, start: day0, at: s0 ? s0.at : 0, told: told0, seed: s0 ? s0.seed : +opt('seed', 77), curious: without !== 'curiosity', check: +opt('check', 10), on(e) {
  if (e.kind === 'move' || e.kind === 'forgot') { log.push({ day: e.d + 1, [e.kind]: describe(e.m), q: e.q }); if (!quiet) console.log(`   day ${e.d + 1} ${e.kind === 'move' ? 'invented' : 'forgot'}: ${describe(e.m)}  (${e.q || ''})`); }
  if (e.kind === 'day') { const l = { day: e.d, first: e.first, inferredToday: e.inferred, surprise: +e.surprise.toFixed(3), told: e.told, words: e.words, cells: e.cells, synapses: e.synapses, own: e.own, sprouted: e.sprouted, insights: e.insights }; log.push(l); if (!quiet) console.log(`day ${e.d}  told ${e.told}  first try ${pc(e.first)}%  worked out ${pc(e.inferred || 0)}%  surprise ${l.surprise}  new ${e.own.filter(x => x[1] && !x[2]).length} knew ${e.own.filter(x => x[2]).length} of ${e.own.length}  cells ${e.cells}  ${(Date.now() - t0) / 1000 | 0}s   e.g. ${e.own.slice(0, +opt("show", 3)).map(x => x[0] + '? ' + (x[1] || '(nobody knows)')).join(' | ')}`); }
  if (e.kind === 'check') { const y = { day: e.d, ...check(e.told) }; log.push(y); console.log(`== ${without ? 'without ' + without : 'whole'} day ${e.d}: whole world ${pc(y.world)}%, of what it was told ${pc(y.kept)}%, childhood ${pc(y.child)}%, works out ${pc(y.follows || 0)}% of ${y.followable}, of all ${pc(y.allFollows)}%, cortex alone ${pc(y.cortex)}%`); }
} }));
if (opt('out')) fs.writeFileSync(opt('out'), b.save()); if (opt('state')) fs.writeFileSync(opt('state'), JSON.stringify({ day: day0 + days, at: r.at, seed: s0 ? s0.seed : +opt('seed', 77), told: r.told.map(f => World.facts.indexOf(f)) }));
if (opt('log')) fs.writeFileSync(opt('log'), JSON.stringify(log));
