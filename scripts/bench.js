'use strict';
/* The same tests for every version.
   node scripts/bench.js [v1|v2|v3|v4|v5|all] [--brain file] [--misses] [--only "part of a test's name"] */
const { engine, trained } = require('./load.js');
const QUIZ = engine('v1').Curriculum.quiz, ODD = engine('v3').Curriculum.oddTest, NAMES = ['rex', 'bruno', 'misty', 'oscar', 'luna', 'ziggy', 'pepper', 'max', 'coco', 'toto', 'rufus', 'kiki'];
const NEW = ['wug', 'dax', 'blick', 'fep', 'tove', 'gax', 'zib', 'plim', 'snark', 'florn', 'kleem', 'vorp'], LINKS = ['wug', 'dax', 'blick', 'fep', 'tove', 'gax', 'plim', 'florn', 'kleem', 'tass', 'norp', 'zib', 'splink', 'morv', 'trel', 'quim', 'brif', 'nurg', 'plost', 'vint', 'dorn', 'yark', 'gled', 'hask'];
const an = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

const heldOut = () => { let s = 99; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, a = QUIZ.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a.filter((_, i) => i % 3 === 0).map(([q, x]) => [[], q, x]); };
const JOIN = [['dog', 'what does X eat', 'bones'], ['cat', 'what does X say', 'meow'], ['cow', 'where does X live', 'farm'], ['bird', 'can X fly', 'yes'], ['pig', 'can X climb', 'no'], ['horse', 'what does X eat', 'hay'], ['bee', 'where does X live', 'hive'], ['wolf', 'can X hunt', 'yes'], ['frog', 'can X sing', 'no'], ['owl', 'what does X eat', 'mice'], ['bear', 'what does X eat', 'honey'], ['duck', 'what does X say', 'quack'], ['mouse', 'is X an animal', 'yes'], ['penguin', 'can X fly', 'no'], ['shark', 'where does X live', 'ocean'], ['spider', 'how many legs does X have', 'eight'], ['rabbit', 'what does X eat', 'carrots'], ['lion', 'what does X say', 'roar'], ['sheep', 'is X an animal', 'yes'], ['monkey', 'can X climb', 'yes']];
const CHAIN = [['dog', 'what does X eat', 'the dog eats bones'], ['cat', 'what does X say', 'the cat says meow'], ['cow', 'where does X live', 'the cow lives in the farm'], ['horse', 'what does X eat', 'the horse eats hay'], ['bear', 'what does X eat', 'the bear eats honey'], ['monkey', 'what does X eat', 'the monkey eats bananas'], ['bird', 'can X fly', 'a bird can fly', 'yes'], ['wolf', 'can X hunt', 'a wolf can hunt', 'yes'], ['lion', 'can X hunt', 'a lion can hunt', 'yes'], ['pig', 'can X climb', 'a pig can not climb', 'no'], ['frog', 'can X sing', 'a frog can not sing', 'no'], ['penguin', 'can X fly', 'a penguin can not fly', 'no']];
/* depth = number of facts needed. Right only if the settling fact is actually said */
const chain = depth => CHAIN.map(([kind, q, want, yn], i) => { const c = [NAMES[i], ...Array.from({ length: depth - 2 }, (_, j) => LINKS[(i * 5 + j * 7) % 24])]; return [c.map((n, j) => (j ? 'a ' : '') + n + ' is a ' + (c[j + 1] || kind)).reverse(), q.replace('X', NAMES[i]), t => t.includes(want) && (!yn || t.startsWith(yn))]; });
const farm = ['the wug eats grass', 'the wug lives on the farm'], fruit = ['a blick is sweet', 'a blick is red', 'a blick grows on a tree'];

/* four facts about someone and one about their job. Only by picking the right one of the four, then following it, can the question be answered */
const SIFT = [['gorbo', 'zonker', 'depot'], ['milva', 'tinker', 'attic'], ['harlo', 'quiller', 'archive'], ['wexa', 'mudder', 'canal'], ['dimbo', 'sprocker', 'tunnel'], ['yelda', 'glazer', 'foundry'], ['orvo', 'fettler', 'quarry'], ['kasha', 'wainer', 'yard'], ['jarno', 'pegger', 'cellar'], ['silba', 'hooper', 'tower'], ['bexo', 'ragman', 'alley'], ['runa', 'lamper', 'pier'], ['tosko', 'skeller', 'vault'], ['velma', 'drover', 'ranch'], ['pinko', 'cutler', 'smithy'], ['ismo', 'ferrer', 'lagune']].map(([n, job, at], i) => { const l = [`${n} likes ${['tea', 'cake', 'bread', 'plums'][i % 4]}`, `${n} is a ${job}`, `${n} lives in ${['paris', 'rome', 'london', 'tokyo'][i % 4]}`, `${n} has a ${['cat', 'dog', 'horse', 'rabbit'][i % 4]}`]; return [[`a ${job} works in the ${at}`, ...l.slice(i % 4), ...l.slice(0, i % 4)], `where does ${n} work`, at]; });

const TESTS = {
  'Recall quiz': heldOut(),
  'One new fact, asked back': [[['the wug eats plums'], 'what does the wug eat', 'plums'], [['the dax lives in the swamp'], 'where does the dax live', 'swamp'], [['the blick says zing'], 'who says zing', 'blick'], [['the fep is purple'], 'what color is the fep', 'purple'], [['a tove can swim'], 'can a tove swim', 'yes'], [['a gax can not swim'], 'can a gax swim', 'no'], [['a baby zib is called a zibling'], 'what is a baby zib called', 'zibling'], [['the plim is hot'], 'is the plim hot', 'yes'], [['my sister is called ana'], 'what is my sister called', 'ana'], [['the keys are in the drawer'], 'where are the keys', 'drawer'], [['tomas plays the drums'], 'what does tomas play', 'drums'], [['the ferry leaves at nine'], 'when does the ferry leave', 'nine']],
  'Odd wordings': [...[['which animal says moo', 'cow'], ['the owl lives where', 'tree'], ['what food does the cat eat', 'fish'], ['tell me what the cow eats', 'grass'], ['name the color of the frog', 'green'], ['do lions roar', 'lion'], ['whose sound is woof', 'dog'], ['where can i find a whale', 'ocean'], ['which animal eats honey', 'bear'], ['what animal lives in a cave', 'bear'], ['who lives in the hive', 'bee'], ['what do sheep say', 'baa'], ['is it true that ice is cold', 'yes'], ['what sound does a duck make', 'quack'], ['where do pigs live', 'farm'], ['which city is in japan', 'tokyo']], ...ODD].map(([q, a]) => [[], q, a]),
  'Joining two facts': JOIN.map(([k, q, a], i) => { const n = i % 2 ? ['rex', 'bruno', 'misty', 'oscar', 'luna', 'ziggy', 'pepper', 'max', 'coco', 'toto'][i >> 1] : 'a ' + NEW[i >> 1]; return [[`${n} is ${an(k)}`], q.replace('X', n), a]; }),
  'Chain of three facts': chain(3),
  'Chain of six facts': chain(6),
  'Picking the right fact, then following it': SIFT,
  'Guessing by likeness': [[[...farm, 'a wug can jump'], 'what is a wug', 'animal'], [['the dax lives in the ocean', 'a dax can swim', 'the dax eats fish'], 'is a dax an animal', 'yes'], [fruit, 'what is a blick', 'fruit'], [['a fep is sweet', 'a fep grows on a tree', 'a fep is green'], 'is a fep a fruit', 'yes'], [['the tove eats meat', 'a tove can hunt', 'the tove lives in the forest'], 'what is a tove', 'animal'], [['the gax is brown', 'the gax eats seeds', 'a gax can fly'], 'is a gax an animal', 'yes'], [['a zib grows on a tree', 'a zib is yellow', 'a zib is sweet'], 'what is a zib', 'fruit'], [['the plim says arf', 'the plim eats bones', 'a plim can run'], 'what is a plim', 'animal'], [['we work on blursday', 'blursday comes after friday', 'saturday comes after blursday'], 'what is blursday', 'day'], [['twelvy is more than ten', 'twelvy comes after ten'], 'what is twelvy', 'number']],
  'Knowing when to say no': [[['rex is a dog'], 'is rex a cat', 'no'], [['rex is a dog'], 'is rex a dog', 'yes'], [['bruno is a bird'], 'is bruno a fish', 'no'], [['misty is a horse'], 'is misty a plant', 'no'], [['misty is a horse'], 'is misty an animal', 'yes'], [[], 'is a frog a bird', 'no'], [[], 'is an owl an animal', 'yes'], [[], 'is a carrot an animal', 'no'], [['a blick is sweet', 'a blick grows on a tree', 'a blick is red'], 'is a blick an animal', 'no'], [farm, 'is a wug a color', 'no'], [farm, 'is a wug an animal', 'yes'], [['toto is a monkey'], 'is toto a robot', 'no']],
  'Admitting it does not know': ['what does the glorp eat', 'where does the splink live', 'is a morv hot', 'can a trel fly', 'who is zandor', 'what color is the quim', 'what is a brif', 'does the nurg swim', 'when does the plost shine', 'how many legs does a vint have'].map(q => [[], q, 'dunno']),
};
const right = (text, want) => typeof want === 'function' ? want(text) : want === 'yes' || want === 'no' ? text.startsWith(want) : want === 'dunno' ? text.startsWith('i do not know') : text.split(/[ .,?]+/).includes(want);

function run(version, bytes, misses, only) {
  const { Brain } = engine(version), go = Brain.finish, out = {};
  for (const [name, items] of Object.entries(TESTS)) {
    if (only && !name.includes(only)) { out[name] = [0, 0]; continue; }
    let k = 0; const bad = [];
    for (const [teach, q, want] of items) { const x = Brain.load(bytes); const say = s => go(x.deep && x.converse ? x.converse(s) : x.turn(s)); for (const s of teach) say(s); const t = say(q + '?').text; if (right(t, want)) k++; else bad.push(`    ${teach.length ? teach.join('. ') + '. ' : ''}${q}?  ->  ${t}`); }
    out[name] = [k, items.length]; if (misses && bad.length) console.log(`${version} ${name}\n${bad.join('\n')}`);
  }
  // cost: synaptic signals per answer, counted by wrapping the two functions every signal passes through
  let n = 0; const P = Brain.prototype, keep = { excite: P.excite, prime: P.prime };
  for (const f of ['excite', 'prime']) if (keep[f]) P[f] = function (...a) { n++; return keep[f].apply(this, a); };
  const x = Brain.load(bytes), qs = QUIZ.filter((_, i) => i % 6 === 0); let spikes = 0, ms = 0; for (const [q] of qs) { const s0 = x.spikes, t0 = x.t; go(x.turn(q + '?', { raw: true })); spikes += x.spikes - s0; ms += x.t - t0; }
  Object.assign(P, keep.prime ? keep : { excite: keep.excite });
  out.cost = { signals: Math.round(n / qs.length), hz: +(spikes / ms / x.N * 1000).toFixed(2), cells: x.N, synapses: x.synapses() };
  return out;
}
module.exports = { run, TESTS };

if (require.main === module) {
  const which = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'all', i = process.argv.indexOf('--brain'), file = i > 0 ? process.argv[i + 1] : undefined, o = process.argv.indexOf('--only'), only = o > 0 ? process.argv[o + 1] : null, list = which === 'all' ? ['v1', 'v2', 'v3', 'v4', 'v5'] : [which];
  const res = list.map(v => run(v, trained(v, file), process.argv.includes('--misses'), only)), pc = ([k, n]) => `${Math.round(k / n * 100)}% (${k}/${n})`;
  const row = (a, l) => console.log(a.padEnd(44) + l.map(x => String(x).padStart(18)).join(''));
  row('', list); for (const t of Object.keys(TESTS)) if (res[0][t][1]) row(t, res.map(r => pc(r[t])));
  row('Signals per answer', res.map(r => r.cost.signals.toLocaleString('en'))); row('Spikes per cell per second', res.map(r => r.cost.hz)); row('Cells', res.map(r => r.cost.cells.toLocaleString('en'))); row('Learned synapses', res.map(r => r.cost.synapses.toLocaleString('en')));
}
