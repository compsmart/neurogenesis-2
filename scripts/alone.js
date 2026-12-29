'use strict';
/* Leave it alone and see what it thinks about.  node scripts/alone.js [--n 400] [--brain file] [--show]
   Every conclusion about its world is checked against the world itself. */
const fs = require('fs'), { engine, trained } = require('./load.js'), World = require('../web/world.js');
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, show = process.argv.includes('--show');
const { Brain, Curriculum: C } = engine('v5'), b = Brain.load(opt('brain') ? fs.readFileSync(opt('brain')) : trained('v5')), go = Brain.finish, n = +opt('n', 400);
const plain = s => s.replace(/\b(a|an|the|very) /g, '').trim(), all = new Set([...World.facts, ...World.inferred].map(f => plain(f.s || '')).concat(C.facts.map(plain))), kindOf = new Map();
for (const s of all) { const m = s.match(/^(\w+) is (\w+)$/); if (m) (kindOf.get(m[1]) || kindOf.set(m[1], []).get(m[1])).push(m[2]); }
const kinds = (x, l = new Set()) => { for (const k of kindOf.get(x) || []) if (!l.has(k)) { l.add(k); kinds(k, l); } return l; };
const follows = s => { const [x, ...r] = plain(s).split(' '); if (all.has(plain(s))) return true; if (r[0] === 'is' && kinds(x).has(r[1])) return true; return [...kinds(x)].some(k => all.has([k, ...r].join(' ')) || all.has([k + 's', r[0].replace(/s$/, ''), ...r.slice(1)].join(' '))); };
const tally = {}, wrong = []; let right = 0;
for (let i = 0; i < n; i++) {
  const t = go(b.muse()); if (!t) continue; tally[t.kind] = (tally[t.kind] || 0) + 1;
  if (t.kind === 'insight') { if (follows(t.text)) right++; else wrong.push(t.text + '  because ' + t.steps.join(', ')); }
  if (show && (t.text || t.q)) console.log(`${String(i).padStart(4)} ${t.kind.padEnd(8)}${t.text || t.q + '?'}${t.steps ? '  because ' + t.steps.join(', ') : ''}`);
  if (t.kind === 'wonder') b.mind.asks = null; if (t.kind === 'sleepy') { go(b.nightfall()); b.sleepy = 0; }
}
console.log(tally); console.log(`conclusions: ${right} hold in its world, ${wrong.length} do not`); wrong.forEach(w => console.log('  ' + w));
