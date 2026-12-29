'use strict';
/* Raise a brain from nothing.
   node scripts/raise.js [--seed 19] [--days 10] [--out file.bin | file.json]
   A .json file has the format the web page ships with (web/lobe.json). */
const fs = require('fs'), zlib = require('zlib'), { engine, describe } = require('./load.js');
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const { Brain, School, Curriculum: C } = engine('v4'), seed = +opt('seed', 19), days = +opt('days', 10), out = opt('out');
const b = new Brain(seed), curve = [], t0 = Date.now();
console.log(`Raising seed ${seed} for ${days} days`);
Brain.finish(School.raise(b, { days, on(e) {
  if (e.score !== undefined) { curve.push(+(e.score * 100).toFixed(1)); console.log(e.kind === 'done' ? `final  ${curve.at(-1)}%` : `day ${e.d + 1}  ${curve.at(-1)}%  ${b.words.length - 3} words, ${b.synapses().toLocaleString('en')} synapses`); }
  if (e.kind === 'move') console.log(`       invented: ${describe(e.m)}   (from "${e.q}?")`);
  if (e.kind === 'forgot') console.log(`       forgot:   ${describe(e.m)}`);
} }));
const bytes = b.save(), p = l => Math.round(100 * Brain.finish(School.exam(Brain.load(bytes), l))) + '%';
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s. Never practised: kinds ${p(C.hopTest)}, likeness ${p(C.likeTest)}, odd wordings ${p(C.oddTest)}`);
if (out) {
  fs.writeFileSync(out, out.endsWith('.json') ? JSON.stringify([{ curve, memories: b.memories, words: b.words.length - 3, synapses: b.synapses(), cells: b.N, lived: Math.round(b.t / 1000), gz: zlib.gzipSync(bytes, { level: 9 }).toString('base64') }]) : bytes);
  console.log('Saved to ' + out);
}
