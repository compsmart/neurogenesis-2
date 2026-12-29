/* Raising the brain: days of listening, nights of replay, and quizzes that pay out dopamine. */
(function (root) {
'use strict';
const Brain = root.Brain || require('./brain.js'), C = root.Curriculum || require('./curriculum.js');
const tok = s => s.split(' '), inFacts = new Set(C.facts.join(' ').split(' '));
const mix = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r.next() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function* tell(b, s, o = {}) { const ids = yield* b.hear(tok(s), { eta: 0.08, bond: 0.1, strict: true }); if (!o.again) return yield* b.encode(ids, { tag: 1 }); }
function* exchange(b, q, a, mood) {
  const qi = yield* b.hear(tok(q), { question: true, strict: true, eta: 0.02 }), pairs = b.qpairs;
  const ai = yield* b.hear(tok(a), { eta: 0.08, strict: true });
  return yield* b.encode(ai, { tag: 1, ctx: qi, ctxPairs: pairs, mood, bondTo: b.P.reply });
}
function* ask(b, q, o = {}) {                     // hear a question, remember, pick an action (no speech, so it is quick)
  b.mute.fill(0);
  const ids = yield* b.hear(tok(q), { question: true, strict: true, eta: o.eta || 0 });
  let mem = yield* b.recall(ids, { ask: true, phrase: true }); if (mem && !mem.words.length) mem = null;
  const first = mem, p = yield* b.ponder(ids, mem, o.explore || 0); mem = p.mem;
  b.sleepy = 0;
  return { ...p, act: Brain.ACTIONS[p.a], first, words: mem ? mem.words.map(w => b.words[w]) : [] };
}
const all = [...C.facts, ...C.talk.map(t => t[1])];
function source(q, a) {                           // the sentence that holds the answer
  const qs = new Set(tok(q)), want = a.filter(x => !/^(yes|no|dunno|STORY)$/.test(x)); if (!want.length) return null;
  let best = null, s = 0; for (const f of all) { const w = tok(f); if (!want.some(x => w.includes(x))) continue; let k = 0; for (const x of new Set(w)) if (qs.has(x)) k += 1 / (1 + (x.length < 4)); k += want.filter(x => w.includes(x)).length - w.length * 0.05; if (k > s) { s = k; best = f; } } return best;
}
function* correct(b, r, sentence) {               // teacher says the right answer; the brain finds that memory and ties the question to it
  const qi = b.ids.filter(x => x >= 0), qp = b.qpairs;
  const ids = yield* b.hear(tok(sentence), { eta: 0.05, strict: true });
  const m = yield* b.recall(ids); if (m && m.words.join() === ids.join()) yield* b.correct(qi, qp, m.index, ids, r.mem && r.mem.index);
}
function right(r, want) {
  const w = want[0];
  if (w === 'dunno') return r.act === 'dunno';
  if (w === 'STORY') return r.act === 'story';
  if (w === 'yes' || w === 'no') return r.act === w;
  return r.act === 'tell' && want.some(x => r.words.includes(x));
}
function split(seed = 99) {                                // questions kept back so the score means something
  const r = {}; let s = seed; r.next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const all = mix(C.quiz, r), hold = all.filter((_, i) => i % 3 === 0), study = all.filter((_, i) => i % 3 !== 0);
  return { hold, study };
}
function* exam(b, list, f) { let n = 0; for (const [q, ...a] of list) { const r = yield* ask(b, q); const ok = right(r, a); if (ok) n++; if (f) f(q, a, r, ok); } return n / list.length; }

function* raise(b, o = {}) {
  Object.assign(b.P, o.P || {});
  const say = o.on || (() => {}), { hold, study } = split(o.split || 99), far = new Set([...C.hops, ...C.like].map(x => x[0])), days = o.days || 6;
  for (const s of ['yes', 'no']) yield* b.hear([s], { eta: 0.02, strict: true });
  for (const s of C.stock) yield* tell(b, s);
  const jobs = mix([...C.facts.map(f => () => tell(b, f)), ...C.talk.map(t => () => exchange(b, ...t))], b.rng);
  const labels = mix(C.facts, b.rng), per = Math.ceil(jobs.length / days);
  for (let d = 0; d < days; d++) {
    const today = jobs.slice(d * per, (d + 1) * per);
    for (let i = 0; i < today.length; i++) { yield* today[i](); if (i % 6 === 0) say({ kind: 'day', d, days, p: (d + i / today.length * 0.6) / (days + 1) }); }
    yield* b.sleep(o.replays || 220, { onReplay: (t) => 0 });
    const ready = ([q, a]) => a === 'dunno' || [...tok(q), a].every(w => b.id.has(w) || !inFacts.has(w));   // only quiz on what it could know by now
    const trials = mix([...study, ...C.hops, ...C.like, ...C.like, ...C.like, ...C.selfQ, ...C.selfQ, ...C.unknown.slice(0, 10).map(q => [q, 'dunno']), ...C.unknown.slice(0, 10).map(q => [q, 'dunno']), ...C.stories.slice(0, 4).map(q => [q, 'STORY']), ...C.stories.slice(0, 4).map(q => [q, 'STORY']), ...C.stories.slice(0, 4).map(q => [q, 'STORY'])].filter(ready), b.rng).slice(0, o.trials || 800);
    for (let i = 0; i < trials.length; i++) {
      const [q, ...a] = trials[i], r = yield* ask(b, q, { explore: Math.max(0.3, 0.9 * (1 - d / days)), eta: 0.02 });
      const ok = right(r, a); b.learnFrom(r.trail, ok ? 1 : 0, 0.3); b.diary.push([r.trail, ok ? 1 : 0]); if (b.diary.length > 2400) b.diary.shift();
      if (ok && r.act === 'tell' && !r.chain.length) { const A = r.mem.words, Q = b.ids.filter(w => w > 2 && !A.includes(w)); yield* b.liken(A, Q, A.filter(w => !b.ids.includes(w)), 3); }
      if (!ok && !far.has(q)) { const s = source(q, a); if (s && s !== r.words.join(' ')) yield* correct(b, r, s); }
      if (i % 20 === 0) say({ kind: 'quiz', d, days, p: (d + 0.6 + 0.3 * i / trials.length) / (days + 1) });
    }
    const score = yield* exam(b, hold); say({ kind: 'score', d, days, score, p: (d + 1) / (days + 1), cells: b.words.length, synapses: b.synapses() });
  }
  for (const [ws, v] of C.feelings) for (const w of ws.split(' ')) { const i = b.id.get(w); if (i > 2) b.feelAbout([i], v, 0.8); }
  yield* b.sleep(900, { rehearse: 5 }); b.diary = []; b.sleepy = 0; b.mood = 0.25;
  const score = yield* exam(b, hold); say({ kind: 'done', p: 1, score, cells: b.words.length, synapses: b.synapses() });
  b.lastQ = null; b.trial = null; b.hold = [];
  return score;
}
const S = { source, correct, raise, tell, exchange, ask, exam, split, right };
if (typeof module !== 'undefined' && module.exports) module.exports = S; else root.School = S;
})(typeof self !== 'undefined' ? self : globalThis);
