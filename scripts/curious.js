'use strict';
/* Does it learn more from 100 questions it picks than from 100 a teacher picks blind?
   node scripts/curious.js --brain grown.bin [--n 100] */
const fs = require('fs'), { engine } = require('./load.js');
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const { Brain, School } = engine('v5'), Life = require('../web/life.js'), World = require('../web/world.js'), go = Brain.finish, bytes = fs.readFileSync(opt('brain')), n = +opt('n', 100);
const every = (l, k) => { const s = Math.max(1, l.length / k), a = []; for (let i = 0; i < l.length; i += s) a.push(l[i | 0]); return a; };
const facts = every(World.facts, 600).map(f => [f.q, f.a]), follows = every(World.inferred, 300).map(f => [f.q, f.a]), score = b => [go(School.exam(b, facts)), go(School.exam(b, follows))].map(x => +(x * 100).toFixed(1));
const out = { before: score(Brain.load(bytes)) };
for (const who of ['its own', 'teacher']) {
  const b = Brain.load(bytes); let fresh = 0, knew = 0, none = 0;
  for (let i = 0; i < n; i++) { const r = who === 'teacher' ? go(Life.assigned(b, World.facts[b.rng.next() * World.facts.length | 0])) : go(Life.wonder(b)); if (!r || !r.fact) none++; else if (r.knew) knew++; else fresh++; }
  go(b.sleep(300)); out[who] = { fresh, knew, none, after: score(b) };
}
console.log(JSON.stringify(out));
