/* Life after childhood: every day it hears new things, is quizzed, asks questions of its own, and sleeps on it.
   Nothing here tells it what to ask or how to think. */
(function (root) {
'use strict';
const Brain = root.Brain || require('./brain.js'), School = root.School || require('./school.js'), World = root.World || require('./world.js'), C = root.Curriculum || require('./curriculum.js');
const { mix, ask, sound, telling, correct, insight } = School, tok = s => s.split(' ');

/* the grown-ups can also answer what was taught in childhood */
const homely = new Map(C.quiz.filter(q => !/^(yes|no)$/.test(q[1])).map(([q, ...a]) => [q, { s: School.source(q, a), q, a: a[0], group: 'childhood', about: '' }]));
/* "what does marta use?" gets the helpful half of an answer: "marta is a nurse". The rest it can work out */
const hints = new Map(World.inferred.map(f => [f.q, World.ask('what is ' + f.about)]));
const TEACHER = { ask: q => World.ask(q) || hints.get(q) || homely.get(q) || null };
const KINDS = [...new Set(World.facts.filter(f => /^(animal|food|thing)$/.test(f.group) && / is an? /.test(f.s)).map(f => f.a))];
const NONSENSE = 'blarn croove drimp fusk glimmo hoolt jarp krebb lumf moggle nurt oskle prell quond rimble skrim thwap urple vorg wizzle yomp zindle brakkle chuff doople elk flurn gromp hively inkle joop kwill lopple mubb nardle ollup pindle quaffle rozzer snib tunk uffle vexel whumb yaddle zoob blim crundle dweeb frake'.split(' ').filter(w => w !== 'elk');
const DAILY = { lessons: 45, own: 20, trials: 220, replays: 320 };          // a day's worth
/* the teacher goes through the world in an order of its own, never repeating itself */
function teacher(seed) { let s = seed; const r = { next: () => (s = (s * 16807) % 2147483647) / 2147483647 }; return mix(World.facts, r); }

/* one question of its own, put to the world. Resolves to what it asked and what it found out */
function* wonder(b, world = TEACHER, tries) {
  const a = yield* b.wonderAbout(tries); if (!a) return null;
  const q = a.q.map(w => b.words[w]).join(' '), f = world.ask(q); b.satisfied(a, !!f);
  const knew = f && (yield* learn(b, f, hints.has(q) ? f.q : q));
  return { q, knew, about: b.words[a.about], like: b.words[a.like], fact: f };
}
/* for comparison: a question the teacher picks, without knowing what the brain already knows */
function* assigned(b, f) { const knew = yield* learn(b, f, f.q); return { q: f.q, knew, about: f.about, like: '', fact: f }; }
function* learn(b, f, q) {                        // hear the question, then the answer, and tie the two together
  const qi = yield* b.hear(tok(q), { question: true, strict: true, eta: 0.02 }), qp = b.qpairs;
  const before = b.shock, n = b.shocks, ids = yield* b.hear(tok(f.s), { eta: 0.08, bond: 0.1, strict: true }), u = b.shocks > n ? (b.shock - before) / (b.shocks - n) : 0.5;
  b.mute.fill(0); const m = yield* b.recall(ids); let index = m && m.words.join() === ids.join() ? m.index : null; const knew = !!index;
  if (!index) index = (yield* b.encode(ids, { tag: b.wonder ? 0.5 + u : 1 }) || {}).index;
  if (index) yield* b.correct(qi, qp, index, ids); return knew;
}
function* listen(b, s) {                          // hearing something for the first time; the more surprising, the more it is replayed at night
  const before = b.shock, n = b.shocks, ids = yield* b.hear(tok(s), { eta: 0.08, bond: 0.1, strict: true }), u = b.shocks > n ? (b.shock - before) / (b.shocks - n) : 0;
  b.mute.fill(0); const m = yield* b.recall(ids); if (m && m.words.join() === ids.join()) { for (const c of m.index) b.tag[c] = Math.max(b.tag[c], 0.6); return { u, known: true }; }
  yield* b.encode(ids, { tag: b.wonder ? 0.5 + u : 1 }); return { u };
}
/* what follows from the things it has been told, though nobody ever said so */
const follows = told => { const job = new Set(told.filter(f => f.group === 'person' && f.q === 'what is ' + f.about).map(f => f.about)), at = new Map(told.filter(f => f.group === 'job').map(f => [f.q, f])); return World.inferred.filter(f => job.has(f.about) && at.has(f.q.replace(f.about, (/^[aeiou]/.test(f.needs) ? 'an ' : 'a ') + f.needs))); };

function* live(b, o = {}) {
  const say = o.on || (() => {}), P = { ...DAILY, ...o }, list = teacher(o.seed || 77), { study } = School.split(), days = o.days || 40, start = o.start || 10;
  let at = o.at || 0; const told = o.told || [], has = new Set(told.map(f => f.s));
  if (!b.grown) { b.adolescence(); say({ kind: 'grown' }); for (const [q] of mix(C.quiz, b.rng).slice(0, 160)) yield* ask(b, q, { note: true }); yield* b.sleep(1500); }
  for (let d = start; d < start + days; d++) {
    const today = [], info = { kind: 'day', d: d + 1, own: [] }; b.shock = b.shocks = 0; let fresh = 0;
    const take = n => { const l = []; while (l.length < n && at < list.length) l.push(list[at++]); return l; };
    // 1 the world talks
    for (const f of take(P.lessons)) { const r = yield* listen(b, f.s); say({ kind: 'heard', d, s: f.s }); if (r.known) fresh++; if (!has.has(f.s)) { has.add(f.s); told.push(f); } today.push(f); }
    info.surprise = b.shocks ? b.shock / b.shocks : 0; info.heard = fresh; say({ kind: 'listened', d, n: today.length, like: today.length ? today[today.length >> 1].s : '' });
    // 2 it asks
    for (let i = 0; i < P.own; i++) { const r = P.curious === false ? yield* assigned(b, World.facts[b.rng.next() * World.facts.length | 0]) : yield* wonder(b); if (!r) continue; info.own.push([r.q, r.fact ? r.fact.a : null, r.knew ? 1 : 0]); say({ kind: 'asked', d, r }); if (r.fact && r.fact.group !== 'childhood') { if (!has.has(r.fact.s)) { has.add(r.fact.s); told.push(r.fact); } today.push(r.fact); } }
    // 3 school: today's things, older things, childhood, and things that merely follow
    say({ kind: 'school', d });
    const pick = (l, n) => mix(l, b.rng).slice(0, n), inf = follows(told), T = P.trials;
    // questions about what kind of thing something is, before anyone has said: it can only go by what the thing is like
    const met = new Set(told.map(f => f.about)), guess = World.facts.filter(f => f.q === 'what is ' + (/^[aeiou]/.test(f.about) ? 'an ' : 'a ') + f.about && met.has(f.about) && !has.has(f.s));
    const items = mix([...pick(today, T * 0.22).map(f => [f.q, f.a, f.s]), ...pick(told, T * 0.15).map(f => [f.q, f.a, f.s]), ...pick(inf, T * 0.14).map(f => [f.q, f.a]), ...pick(guess, T * 0.06).map(f => [f.q, f.a]), ...pick(study, T * 0.12), ...pick(C.hops, T * 0.05), ...pick(C.like, T * 0.05), ...pick(C.odd, T * 0.04), ...pick(NONSENSE, T * 0.05).map(w => [pick(World.facts, 1)[0], w]).map(([f, w]) => [f.q.split(' ').map(x => x === f.about ? w : x).join(' '), 'dunno']), ...pick(told.filter(f => f.q.startsWith('what is a') && !f.q.includes('used')), T * 0.06).map(f => { const yes = b.rng.next() < 0.5, k = yes ? f.a : pick(KINDS.filter(k => k !== f.a && k !== 'animal'), 1)[0]; return ['is' + f.q.slice(7) + (/^[aeiou]/.test(k) ? ' an ' : ' a ') + k, yes ? 'yes' : 'no']; }), ...pick(C.selfQ, T * 0.03), ...pick(C.stories.slice(0, 4), T * 0.03).map(q => [q, 'STORY'])], b.rng);
    const puzzles = new Map(), seen = new Set(today.map(f => f.q)); let first = 0, n1 = 0, inferred = 0, n2 = 0; const isInf = new Set(inf.map(f => f.q));
    for (const [q, ...a] of items) {
      const src = /\s/.test(a[a.length - 1] || '') ? a.pop() : null, r = yield* ask(b, q, { explore: 0.15, eta: 0.02, note: true }), ok = sound(r, a, q);
      if (seen.has(q)) { seen.delete(q); n1++; if (ok) first++; } if (isInf.has(q)) { n2++; if (ok) inferred++; }
      b.grade(r.trail, ok); b.learnFrom(r.trail, ok ? 1 : 0, 0.3); b.diary.push([r.trail, ok ? 1 : 0]); if (b.diary.length > 1600) b.diary.shift();
      const f0 = r.trail[0]; if (f0[1] === 5 && r.chain.length && a[0] !== 'dunno' && a[0] !== 'STORY') { const m = b.tally(f0[2], f0[0], ok, telling(q, a[0]), q); if (m) { m.day = d; m.when = q; say({ kind: 'move', d, m, q }); } }
      if (!ok && !src && a[0] !== 'dunno' && a[0] !== 'STORY') puzzles.set(q, [q, ...a]);
      if (!ok && src && src !== r.words.join(' ')) yield* correct(b, r, src);
    }
    info.first = n1 ? first / n1 : null; info.inferred = n2 ? inferred / n2 : null;
    // 4 night
    yield* b.sleep(P.replays); yield* insight(b, mix([...puzzles.values()], b.rng).slice(0, 40), 12, (m, q) => { m.day = d; m.when = q; say({ kind: 'move', d, m, q }); });
    for (const m of b.prune(0)) say({ kind: 'forgot', d, m });
    Object.assign(info, { told: told.length, words: b.words.length - 3, cells: b.N, synapses: b.synapses(), sprouted: { ...b.sprouted } }); say(info);
    if (P.check && ((d + 1) % P.check === 0 || d === start + days - 1)) say({ kind: 'check', d: d + 1, told, at });
  }
  b.lastQ = null; b.trial = null; b.hold = []; b.sleepy = 0; b.mood = 0.25;
  return { told, at };
}
const L = { live, wonder, assigned, learn, listen, follows, teacher };
if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.Life = L;
})(typeof self !== 'undefined' ? self : globalThis);
