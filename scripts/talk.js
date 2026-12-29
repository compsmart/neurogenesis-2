'use strict';
/* Conversations held with one brain from start to finish, plus comparing and the room.
   node scripts/talk.js [practice|sealed] [--brain file] [--v4] [--show] */
const { engine, trained } = require('./load.js');
function talk(Brain, bytes, T, show) { const go = Brain.finish; let k = 0, n = 0; for (const conv of T) { const b = Brain.load(bytes); for (const [s, want] of conv) { const r = go(b.deep && b.converse ? b.converse(s) : b.turn(s)), ok = want && want.test(r.text); if (want) { n++; if (ok) k++; } if (show) console.log(`${want ? (ok ? ' ok ' : ' -- ') : '    '}${s}  ->  ${r.text}`); } if (show) console.log(); } return [k, n]; }
function compare(Brain, bytes, C, show) { const go = Brain.finish; let k = 0; for (const [teach, q, want] of C) { const b = Brain.load(bytes), say = s => go(b.deep && b.converse ? b.converse(s) : b.turn(s)); for (const s of teach) say(s); const t = say(q).text, ok = want.test(t); if (ok) k++; if (show) console.log(`${ok ? ' ok ' : ' -- '}${q}  ->  ${t}`); } return [k, C.length]; }
/* each order five times, in rooms laid out afresh, with look-alikes around. Judged by where things end up, not by what it says */
function orders(Brain, bytes, O, never, show) {
  const go = Brain.finish; let k = 0, n = 0; const S = Object.keys(Brain.Room ? Brain.Room.SPRITES : {}), C = Object.keys(Brain.Room ? Brain.Room.PAINT : {}); if (!S.length) return [0, O.length * 5];
  for (const [verb, color, shape] of O) for (let r = 0; r < 5; r++) {
    const b = Brain.load(bytes); b.rng.s = 1000 + n * 17; const others = [[shape, C.find((c, i) => c !== color && i >= r % 5)], [S.find((s, i) => s !== shape && i >= r % 4), color], [S[(S.indexOf(shape) + 2) % 5], C[(C.indexOf(color) + 3) % 6]]]; b.birthRoom([[shape, color], ...others]);
    const o = b.body.things[0], was = b.body.things.map(t => [t.x, t.y]), t = go(b.converse(`${verb} the ${color} ${shape}`)).text, moved = b.body.things.map((t, i) => t.x !== was[i][0] || t.y !== was[i][1]), only = moved.slice(1).every(m => !m), L = b.body.last || {}, near = Math.abs(b.body.at[0] - o.x) + Math.abs(b.body.at[1] - o.y) === 1;
    const ok = verb === 'take' ? b.body.hand === o : verb === 'go to' ? near && !moved.some(Boolean) : only && (moved[0] || (L.far === 0 && near && Brain.Room.PROGRAMS[L.p] === verb)); n++; if (ok) k++; else if (show) console.log(` -- ${verb} the ${color} ${shape}  ->  ${t}`);
  } return [k, n];
}
module.exports = { talk, compare, orders };
if (require.main === module) {
  const which = process.argv[2] || 'practice', v = process.argv.includes('--v4') ? 'v4' : 'v5', i = process.argv.indexOf('--brain'), { Brain } = engine(v), by = trained(v, i > 0 ? process.argv[i + 1] : undefined), show = process.argv.includes('--show'), E = require('../exams/' + which + '.js'), out = {};
  out['Conversation'] = talk(Brain, by, E.TALK, show); if (which === 'sealed') { const F = require('../exams/sealed2.js'); out['Alike and different'] = compare(Brain, by, F.COMPARE, show); out['Orders never practised'] = orders(Brain, by, F.ORDERS, F.NEVER_TOGETHER, show); }
  for (const [k, [a, b]] of Object.entries(out)) console.log(`${String(a).padStart(3)}/${b}  ${k}`);
}
