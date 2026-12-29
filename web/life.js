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

/* ---------- lessons that only a mature brain gets ---------- */
/* a longer chain hidden in the world: marta lives in madrid, which is the capital of spain, where people speak spanish */
const capital = new Map(World.facts.filter(f => f.group === 'country' && f.q.startsWith('what is the capital')).map(f => [f.a, f.about])), speaks = new Map(World.facts.filter(f => f.q.startsWith('what do people in')).map(f => [f.about, f]));
/* pairings kept out of every lesson in the room, to see later whether it can put separate meanings together */
const APART = { never: [['red', 'cup'], ['blue', 'ball'], ['green', 'box'], ['yellow', 'star'], ['white', 'cone'], ['pink', 'ball'], ['blue', 'cone'], ['green', 'star']], orders: [['push', 'cup'], ['take', 'ball'], ['push', 'box'], ['go', 'star'], ['take', 'cone'], ['kick', 'ball'], ['go', 'cone'], ['kick', 'star']] };
const PLACES = 'kitchen garden garage attic cellar bathroom office library park station market bedroom hall barn school shop'.split(' '), THINGS = 'cup keys book lamp hat shoes phone bag clock map coat plate'.split(' ');
function deeper(b, told, pick, n) {
  const has = new Set(told.map(f => f.s)), out = [], home = told.filter(f => f.group === 'person' && f.q.startsWith('where does')), jobs = told.filter(f => f.group === 'person' && f.q === 'what is ' + f.about);
  for (const f of pick(home, n * 0.3)) { const c = capital.get(f.a), s = c && speaks.get(c); if (s && has.has(s.s) && has.has(`the capital of ${c} is ${f.a}`)) out.push([`what does ${f.about} speak`, s.a]); }
  // links that prove nothing: having a cat does not make you eat fish, liking plums does not make you purple
  for (const f of pick(told.filter(f => f.group === 'person' && / has an? /.test(f.s)), n * 0.16)) out.push([pick([`what does ${f.about} eat`, `what color is ${f.about}`, `where is ${f.about}`], 1)[0], 'dunno']);
  for (const f of pick(told.filter(f => f.group === 'person' && / likes /.test(f.s)), n * 0.12)) out.push([pick([`what color is ${f.about}`, `where does ${f.about} grow`, `what is ${f.about} used for`], 1)[0], 'dunno']);
  // words it has never met, in all sorts of questions: the right answer is that it does not know
  for (const [q] of pick(C.quiz, n * 0.12)) { const w = pick(NONSENSE, 1)[0], t = tok(q), i = t.findIndex((x, i) => i && /^(a|an|the)$/.test(t[i - 1])); if (i > 0) { t[i] = w; if (t[i - 1] === 'an') t[i - 1] = 'a'; out.push([t.join(' '), 'dunno']); } }
  // what a kind of thing does, the ones of that kind do
  for (const [q, a] of pick(C.hops.filter(h => !/^(yes|no)$/.test(h[1])), n * 0.1)) out.push([q, a]);
  // yes and no, straight and through a link
  const inf = follows(told).filter(f => / work$/.test(f.q)), spots = [...new Set(World.inferred.filter(f => / work$/.test(f.q)).map(f => f.a))];
  for (const f of pick(inf, n * 0.26)) { const y = b.rng.next() < 0.5, x = y ? f.a : pick(spots.filter(s => s !== f.a), 1)[0]; out.push([`does ${f.about} work in the ${x}`, y ? 'yes' : 'no']); }
  for (const f of pick(told.filter(f => f.group === 'animal' && f.q.startsWith('where')), n * 0.12)) { const y = b.rng.next() < 0.5, x = y ? f.a : pick(told.filter(g => g.group === 'animal' && g.q.startsWith('where') && g.a !== f.a).map(g => g.a), 1)[0]; if (x) out.push([`does the ${f.about} live in the ${x}`, y ? 'yes' : 'no']); }
  // what color something is does not rub off from what it eats or where it lives
  const hues = [...new Set(World.facts.filter(f => f.q.startsWith('what color')).map(f => f.a))];
  for (const f of pick(told.filter(f => f.q.startsWith('what color')), n * 0.2)) { const y = b.rng.next() < 0.4, x = y ? f.a : pick(hues.filter(h => h !== f.a), 1)[0]; out.push([`is the ${f.about} ${x}`, y ? 'yes' : 'no']); }
  for (const f of pick(told.filter(f => f.group === 'country' && f.q === 'where is ' + f.about), n * 0.12)) out.push(b.rng.next() < 0.5 ? [`is ${f.about} in ${f.a}`, 'yes'] : [`is ${f.a} in ${f.about}`, 'no']);     // which way round matters
  for (const f of pick(C.facts.filter(f => /^\w+ (comes after|is more than) \w+$/.test(f)), n * 0.14)) { const [, x, v, y] = f.match(/^(\w+) (comes after|is more than) (\w+)$/), t = b.rng.next() < 0.5, [p, q] = t ? [x, y] : [y, x]; out.push([v === 'comes after' ? `does ${p} come after ${q}` : `is ${p} more than ${q}`, t ? 'yes' : 'no']); }
  return out;
}
/* things that change during the day: only the latest place is right */
function* errands(b, told, pick, n) {
  const who = pick(told.filter(f => f.group === 'person').map(f => f.about), n), q = [], at = () => PLACES[b.rng.next() * PLACES.length | 0];
  for (let i = 0; i < n; i++) {
    const thing = i % 3 === 2 ? pick(THINGS, 1)[0] : null, s = thing ? 'the ' + thing : who[i], be = thing && /s$/.test(thing) ? 'are' : 'is'; if (!s) continue; let p = at();
    yield* listen(b, `${s} ${be} in the ${p}`); if (i % 2) { p = at(); yield* listen(b, `${s} ${be} now in the ${p}`); } { const y = b.rng.next() < 0.5, x = y ? p : at(); if (y || (x !== p && !(i % 2))) q.push([`${be} ${s} in the ${x}`, y ? 'yes' : 'no']); }
    q.push([`where ${be} ${s}`, p]);
  }
  return q;
}
/* remarks about the conversation itself, as heard from the other side (you and i already swapped) */
const REMARKS = { echo: ['what did you just say', 'what did you say', 'what did i say', 'say that again', 'what did you tell me', 'repeat that', 'what was that', 'what did i tell you', 'can i repeat that', 'what did you ask me'], why: ['why', 'why is that', 'how come', 'how do i know that', 'who told me', 'why do i think that', 'how do i know this', 'why not', 'explain that', 'how did i work that out'], more: ['tell you more', 'go on', 'what else', 'tell you something else', 'anything else', 'more please', 'what else do i know about it', 'and then'], topic: ['what were we talking about', 'what is this about', 'what was the topic', 'what are we talking of', 'what am i thinking about', 'what is on my mind'] };
const NOUNS = [...new Set(World.facts.filter(f => /^(animal|food|thing|job)$/.test(f.group)).map(f => f.about))];
/* words about comparing, with different things each time */
function comparing(b) { const x = () => { const w = NOUNS[b.rng.next() * NOUNS.length | 0]; return (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w; }, m = (k, ...l) => l.map(s => [s.replace(/X/g, x), k]);
  return [...m('alike', 'how is X like X', 'what do X and X have in common', 'how are X and X alike', 'what is the same about X and X'), ...m('differ', 'what is the difference between X and X', 'how is X different from X', 'how are X and X different', 'what makes X different from X'), ...m('odd', 'which one is different X X or X', 'which one is the odd one out X X or X', 'which one does not belong X X or X', 'which of these does not fit X X X'), ...m('about', 'tell you about X', 'what do i know about X', 'describe X', 'tell you all about X'), ...m('see', 'what do i see', 'what can i see', 'describe the room', 'what is in the room', 'what is in front of me', 'look around'), ...m('did', 'what did i do', 'what did i just do', 'what have i done')]; }
/* going over old lessons once more, to see which sort of property answers which sort of question */
function relearn(b, told) { b.wants = null; const I = s => tok(s).map(w => b.id.get(w)), ok = l => !l.includes(undefined); for (const f of told) { const q = I(f.q), s = I(f.s); if (ok(q) && ok(s)) b.learnWant(q, s); } for (const [q, ...a] of [...C.quiz, ...C.selfQ]) { if (/^(yes|no)$/.test(a[0])) continue; const s = School.source(q, a), x = s && I(s), y = I(q); if (x && ok(x) && ok(y)) b.learnWant(y, x); } }
function* manners(b, rounds, others) {
  const l = [...Object.entries(REMARKS).flatMap(([k, v]) => v.map(s => [s, k])), ...comparing(b)];
  for (const [s] of l) for (const w of tok(s)) if (!b.id.has(w)) yield* b.hear([w], { strict: true });
  for (let r = 0; r < rounds; r++) for (const [s, k] of mix([...Object.entries(REMARKS).flatMap(([k, v]) => v.map(s => [s, k])), ...comparing(b), ...mix(others, b.rng).slice(0, l.length * 2).map(q => [q, null])], b.rng)) b.learnBid(tok(s).map(w => b.id.get(w)).filter(x => x > 2), k);
}

function* live(b, o = {}) {
  const say = o.on || (() => {}), P = { ...DAILY, ...o }, list = teacher(o.seed || 77), { study } = School.split(), days = o.days || 40, start = o.start || 10;
  let at = o.at || 0; const told = o.told || [], has = new Set(told.map(f => f.s));
  if (!b.grown) { b.adolescence(); say({ kind: 'grown' }); for (const [q] of mix(C.quiz, b.rng).slice(0, 160)) yield* ask(b, q, { note: true }); yield* b.sleep(1500); }
  if (o.deep && !b.deep) { b.maturity(); b.takeStock(); relearn(b, told); yield* b.roomLesson(900, { never: APART.never, apart: APART.orders }); for (const w of 'because and think both they others nothing thing but told me worked out learned at school talking about asked said can see now you we i it'.split(' ')) if (!b.id.has(w)) yield* b.hear([w], { strict: true }); say({ kind: 'mature' }); }
  else if (b.deep) relearn(b, told);
  for (let d = start; d < start + days; d++) {
    const today = [], info = { kind: 'day', d: d + 1, own: [] }; b.shock = b.shocks = 0; let fresh = 0;
    const take = n => { const l = []; while (l.length < n && at < list.length) l.push(list[at++]); return l; };
    // 1 the world talks
    for (const f of take(P.lessons)) { const r = yield* listen(b, f.s); say({ kind: 'heard', d, s: f.s }); if (r.known) fresh++; if (!has.has(f.s)) { has.add(f.s); told.push(f); } today.push(f); }
    info.surprise = b.shocks ? b.shock / b.shocks : 0; info.heard = fresh; say({ kind: 'listened', d, n: today.length, like: today.length ? today[today.length >> 1].s : '' });
    // 2 it asks
    for (let i = 0; i < P.own; i++) { const r = P.curious === false ? yield* assigned(b, World.facts[b.rng.next() * World.facts.length | 0]) : yield* wonder(b); if (!r) continue; info.own.push([r.q, r.fact ? r.fact.a : null, r.knew ? 1 : 0]); say({ kind: 'asked', d, r }); if (r.fact && r.fact.group !== 'childhood') { if (!has.has(r.fact.s)) { has.add(r.fact.s); told.push(r.fact); } today.push(r.fact); } }
    // 3 school: today's things, older things, childhood, and things that merely follow
    const moved = b.deep ? yield* errands(b, told, (l, n) => mix(l, b.rng).slice(0, n), 10) : [];
    say({ kind: 'school', d });
    const pick = (l, n) => mix(l, b.rng).slice(0, n), inf = follows(told), T = P.trials;
    // questions about what kind of thing something is, before anyone has said: it can only go by what the thing is like
    const met = new Set(told.map(f => f.about)), guess = World.facts.filter(f => f.q === 'what is ' + (/^[aeiou]/.test(f.about) ? 'an ' : 'a ') + f.about && met.has(f.about) && !has.has(f.s));
    const extra = b.deep ? [...moved, ...moved, ...deeper(b, told, pick, T * 0.5)] : []; if (b.deep && b.bid) yield* manners(b, d < start + 3 ? 20 : 2, [...told.map(f => f.q), ...told.map(f => f.s), ...C.quiz.map(q => q[0]), ...C.selfQ.map(q => q[0]), ...C.talk.map(t => t[0])]);
    const items = mix([...extra, ...pick(today, T * 0.22).map(f => [f.q, f.a, f.s]), ...pick(told, T * 0.15).map(f => [f.q, f.a, f.s]), ...pick(inf, T * 0.14).map(f => [f.q, f.a]), ...pick(guess, T * 0.06).map(f => [f.q, f.a]), ...pick(study, T * 0.12), ...pick(C.hops, T * 0.05), ...pick(C.like, T * 0.05), ...pick(C.odd, T * 0.04), ...pick(NONSENSE, T * 0.05).map(w => [pick(World.facts, 1)[0], w]).map(([f, w]) => [f.q.split(' ').map(x => x === f.about ? w : x).join(' '), 'dunno']), ...pick(told.filter(f => f.q.startsWith('what is a') && !f.q.includes('used')), T * 0.06).map(f => { const yes = b.rng.next() < 0.5, k = yes ? f.a : pick(KINDS.filter(k => k !== f.a && k !== 'animal'), 1)[0]; return ['is' + f.q.slice(7) + (/^[aeiou]/.test(k) ? ' an ' : ' a ') + k, yes ? 'yes' : 'no']; }), ...pick(C.selfQ, T * 0.03), ...pick(C.stories.slice(0, 4), T * 0.03).map(q => [q, 'STORY'])], b.rng);
    const puzzles = new Map(), seen = new Set(today.map(f => f.q)); let first = 0, n1 = 0, inferred = 0, n2 = 0; const isInf = new Set(inf.map(f => f.q));
    for (const [q, ...a] of items) {
      const src = /\s/.test(a[a.length - 1] || '') ? a.pop() : null; if (b.deep && src) { const I = s => tok(s).map(w => b.id.get(w)).filter(x => x !== undefined); b.learnWant(I(q), I(src)); }
      const r = yield* ask(b, q, { explore: 0.15, eta: 0.02, note: true }), ok = sound(r, a, q);
      if (seen.has(q)) { seen.delete(q); n1++; if (ok) first++; } if (isInf.has(q)) { n2++; if (ok) inferred++; }
      if (b.deep) { const L = b.lookUp(b.ids.filter(x => x >= 0)); if (L && L.path && a[0] !== 'yes' && a[0] !== 'no' && a[0] !== 'STORY') { const good = a[0] !== 'dunno' && a.includes(b.words[L.f.value]) ? 1 : 0; b.blame(L.path.map(f => ({ tie: b.tieKey(f.tie), asked: f.asked })), good, 0.3); } }
      b.grade(r.trail, ok); b.learnFrom(r.trail, ok ? 1 : 0, 0.3, /^(yes|no)$/.test(a[0]) ? (ok && a[0] === 'yes' ? 1 : a[0] === 'no' && r.act === 'yes' ? 0 : null) : a.some(x => r.words.includes(x)) ? 1 : 0); b.diary.push([r.trail, ok ? 1 : 0]); if (b.diary.length > 1600) b.diary.shift();
      const f0 = r.trail[0]; if (f0[1] === 5 && r.chain.length && a[0] !== 'dunno' && a[0] !== 'STORY') { const m = b.tally(f0[2], f0[0], ok, telling(q, a[0]), q); if (m) { m.day = d; m.when = q; say({ kind: 'move', d, m, q }); } }
      if (!ok && !src && a[0] !== 'dunno' && a[0] !== 'STORY') puzzles.set(q, [q, ...a]);
      if (!ok && src && src !== r.words.join(' ')) yield* correct(b, r, src);
    }
    info.first = n1 ? first / n1 : null; info.inferred = n2 ? inferred / n2 : null;
    // evening, on its own: it mulls over the day, plays, and keeps what it works out
    if (b.deep && b.muse) { info.insights = []; for (let i = 0; i < (P.alone ?? 60); i++) { const t = yield* b.muse({ awake: true }); if (t.kind === 'insight') info.insights.push(t.text); if (t.kind === 'insight' || t.learned) say({ kind: 'thought', d, t });
      if (t.kind === 'wonder') { const q = t.q, f = TEACHER.ask(q); b.satisfied(t.a, !!f); b.mind.asks = null; if (f) { yield* learn(b, f, hints.has(q) ? f.q : q); if (f.group !== 'childhood' && !has.has(f.s)) { has.add(f.s); told.push(f); } } } } }
    // 4 night
    if (b.deep && b.secondThoughts) b.secondThoughts();
    yield* b.sleep(P.replays); yield* insight(b, mix([...puzzles.values()], b.rng).slice(0, 40), 12, (m, q) => { m.day = d; m.when = q; say({ kind: 'move', d, m, q }); });
    for (const m of b.prune(0)) say({ kind: 'forgot', d, m });
    Object.assign(info, { told: told.length, words: b.words.length - 3, cells: b.N, synapses: b.synapses(), sprouted: { ...b.sprouted } }); say(info);
    if (P.check && ((d + 1) % P.check === 0 || d === start + days - 1)) say({ kind: 'check', d: d + 1, told, at });
  }
  b.lastQ = null; b.trial = null; b.hold = []; b.sleepy = 0; b.mood = 0.25;
  return { told, at };
}
const L = { relearn, APART, deeper, manners, REMARKS, errands, live, wonder, assigned, learn, listen, follows, teacher };
if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.Life = L;
})(typeof self !== 'undefined' ? self : globalThis);
