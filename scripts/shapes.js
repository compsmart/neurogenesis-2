'use strict';
/* Puzzles by shape, each on a fresh copy of the brain.  node scripts/shapes.js [practice|sealed] [--brain file] [--misses] */
const { engine, trained } = require('./load.js');
function shapes(Brain, bytes, S, misses) {
  const go = Brain.finish, out = {};
  for (const [name, { items }] of Object.entries(S)) { let k = 0; for (const [teach, q, want] of items) { const b = Brain.load(bytes); const say = s => go(b.deep && b.converse ? b.converse(s) : b.turn(s)); for (const s of teach) say(s); const t = say(q + '?').text; if (want.test(t)) k++; else if (misses) console.log(`    ${teach.join('. ')}. ${q}?  ->  ${t}`); } out[name] = [k, items.length]; }
  return out;
}
module.exports = { shapes };
if (require.main === module) {
  const i = process.argv.indexOf('--brain'), v = process.argv.includes('--v4') ? 'v4' : 'v5', { Brain } = engine(v), S = require('../exams/' + (process.argv[2] || 'practice') + '.js').SHAPES;
  for (const [n, [k, m]] of Object.entries(shapes(Brain, trained(v, i > 0 ? process.argv[i + 1] : undefined), S, process.argv.includes('--misses')))) console.log(`${String(k).padStart(3)}/${m}  ${n}`);
}
