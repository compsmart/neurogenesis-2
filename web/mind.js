/* The inner life: what stays active between sentences, talking about the talk, and what it does when nobody speaks.
   Adds to Brain. The state lives in brain.mind, and is saved with it. */
(function (root) {
'use strict';
const Brain = root.Brain || require('./brain.js'), P = Brain.prototype;
const SOCIAL = 30, BIDS = ['echo', 'why', 'more', 'topic', 'alike', 'differ', 'odd', 'about', 'see', 'did'];                 // cells in the striatum for the kinds of remark that are about the talk itself
const HE = /^(he|she|him|her)$/, IT = /^(it|they|them|this|that)$/, OWN = /^(the|a|an|my|your)$/, AUX = /^(is|are|was|were|has|have|had|can|does|do|did|will|not|in|on|at|of|to|from|with|than|and|now|called|made)$/;

P.wake = function () { return this.mind || (this.mind = { glow: [], loop: [], awake: 0, quiet: 0, asks: null, thoughts: 0, insights: 0 }); };
/* ---------- what is on its mind: cells in prefrontal cortex that keep firing after the sentence is over ---------- */
P.things = function (t) {                         // the things a sentence mentions, as they were mentioned
  const out = [], w = t.filter(Boolean);
  for (let i = 0; i < w.length; i++) {
    if (OWN.test(w[i]) && w[i + 1]) { let j = i + 1; if (w[j + 1] && !AUX.test(w[j + 1]) && this.describing(w[j])) j++; if (AUX.test(w[j])) continue; out.push({ say: (w[i] === 'a' || w[i] === 'an' ? ['the'] : [w[i]]).concat(w.slice(i + 1, j + 1)), head: w[j], who: /^(my|your)$/.test(w[i]) }); i = j; }
    else if (!AUX.test(w[i]) && ((i === 0 && w[1] && !OWN.test(w[1]) && !/^(what|who|where|when|why|how|which|tell|i|you|we|it|if|yes|no|hello|people|not)$/.test(w[0])) || w[i - 1] === 'called' || (i > 0 && /^(does|is|can|are)$/.test(w[i - 1]) && this.named_(w[i])))) out.push({ say: [w[i]], head: w[i], who: true });
  }
  return out;
};
P.describing = function (s) { const x = this.id.get(s); return x > 2 && !!((this.facetOf && this.facetOf.has('is|' + x)) || (this.body && this.sight(x).kind === 'hue')); };       // red, big, old: words that say what a thing is like
P.named_ = function (s) { const w = this.id.get(s); return w > 2 && this.cue.n[w * 3] > 0 && !this.common(w) && !this.first[w] && !/^(what|who|where|when|why|how|it|he|she|they|i|you|we)$/.test(s); };
P.glowing = function (list, on) {                  // newest first; everything else fades a little
  const M = this.wake(); for (const g of M.glow) g.on *= 0.62;
  list.slice().reverse().forEach((x, i, l) => { const k = M.glow.findIndex(g => g.head === x.head); if (k >= 0) M.glow.splice(k, 1); M.glow.unshift({ ...x, on: on * (1 - 0.15 * (l.length - 1 - i)) }); });
  M.glow = M.glow.filter(g => g.on > 0.04).slice(0, 7);
};
P.meant = function (p) {                           // who is "he"? what is "it"?
  const l = this.wake().glow.filter(g => g.on > 0.08), he = HE.test(p); if (!l.length) return null;
  const best = l.map(g => [g, g.on * (he ? (g.who ? 1 : 0.45) : g.say.length > 1 ? 1 : 0.55)]).sort((a, b) => b[1] - a[1])[0]; return best[0];
};
/* fill in what the speaker left out, from what is still active */
P.fill = function (t, ask) {
  const M = this.wake(), last = [...M.loop].reverse().find(u => u.who === 'you' && u.ask && u.about);
  if (/^(what|how)$/.test(t[0]) && t[1] === 'about' && last && t.length > 2) { const x = this.things(t.slice(2))[0] || { say: t.slice(2), head: t[t.length - 1] }, k = last.f.indexOf(last.about.head); if (k >= 0) { const b = OWN.test(last.f[k - 1] || '') ? k - 1 : k, noun = x.say.length > 1 ? x.say : /^(the|a|an)$/.test(last.f[b]) ? [last.f[b], ...x.say] : x.say; return { t: [...last.f.slice(0, b), ...noun, ...last.f.slice(k + 1)], ask: true, how: 'same question, about ' + x.head }; } }
  const i = t.findIndex((w, k) => (HE.test(w) || IT.test(w)) && !(w === 'that' && k > 1) && !(w === 'her' && t[k + 1]) && !(w === 'it' && /^(is|was)$/.test(t[k + 1] || '') && /ing$/.test(t[k + 2] || ''))); if (i < 0 || (/^(this|that)$/.test(t[i]) && !ask)) return null;
  const g = this.meant(t[i]); if (!g || t.includes(g.head)) return null;
  return { t: [...t.slice(0, i), ...g.say, ...t.slice(i + 1)], ask, how: `${t[i]} = ${g.say.join(' ')}` };
};

/* ---------- remarks about the talk itself. Which words call for which reply is learned ---------- */
P.bids = function (ids) {
  const d = new Float32Array(BIDS.length), w = [...new Set(ids)].filter(x => x > 2), T = this.bid; if (!w.length || this.R.str.loss >= 1) return d;
  for (const x of w) for (const c of this.group('con', x)) for (let k = 0; k < T.n[c]; k++) { const j = T.to[c][k] - SOCIAL * 24; if (j >= 0 && j < BIDS.length * 24) { d[j / 24 | 0] += T.w[c][k] * (j % 24 < 12 ? 1 : -1) / 36; this.traffic++; } }
  return d;
};
P.learnBid = function (ids, want, lr = 0.25) {      // dopamine again: more than expected strengthens, less weakens
  const d = this.bids(ids), w = [...new Set(ids)].filter(x => x > 2);
  BIDS.forEach((b, a) => { const e = (b === want ? 1 : 0) - d[a]; if (Math.abs(e) < 0.03) return; if (b === want) this.mod('dopamine', 10); for (const x of w) for (const c of this.group('con', x)) for (let i = 0; i < 12; i++) { const up = (SOCIAL + a) * 24 + i + (e > 0 ? 0 : 12), dn = (SOCIAL + a) * 24 + i + (e > 0 ? 12 : 0); let s = lr * Math.abs(e) / w.length; const k = this.bid.at(c, dn); if (k >= 0) { const y = Math.min(s, this.bid.w[c][k]); this.bid.w[c][k] -= y; s -= y; } if (s > 0) this.bid.add(c, up, s, 3); } });
};
/* say words one by one, without a memory leading */
P.utter = function* (list, o) { for (const s of list) { const w = this.id.get(s); this.phase = 'speaking'; if (w > 2 && this.R.bro.loss < 1) { this.burst('bro', this.group('bro', w)); this.burst('con', this.group('con', w)); } yield* this.run(5); if (o.onSay) o.onSay(s); } };
P.reply_ = function* (bid, t, o) {
  if (this.compare && Brain.COMPARE.includes(bid)) return yield* this.compare(bid, t.map(s => this.id.get(s)).filter(x => x > 2));
  if (bid === 'see') return this.body && this.body.things && this.R.eye.loss < 1 ? this.describeRoom() : null;
  if (bid === 'did') { const d = this.body && this.body.deeds; return d && d.length ? ['i', ...d[d.length - 1]] : null; }
  const M = this.wake(), W = l => l.map(w => this.words[w]);
  const mine = t.includes('i') || t.includes('my'), topic = this.things(t.slice(1)).map(x => x.head).concat(t.slice(3)).find(s => { const w = this.id.get(s); return w > 2 && !this.common(w) && M.loop.some(u => u.t.includes(s) && u.who !== (mine ? 'you' : 'me')); });
  if (bid === 'echo') { const u = [...M.loop].reverse().find(u => u.who === (mine ? 'me' : 'you') && u.text && (!topic || u.t.includes(topic)) && !u.meta); return u ? [mine ? 'i' : 'you', /\?\s*$/.test(u.text) && u.who === 'you' ? 'asked' : 'said', ...u.t] : null; }
  if (bid === 'topic') { const g = M.glow.slice(0, 2).map(x => x.say); return g.length ? ['we', 'are', 'talking', 'about', ...g[0], ...(g[1] ? ['and', ...g[1]] : [])] : null; }
  if (bid === 'why') {
    const u = [...M.loop].reverse().find(u => u.who === 'me' && !u.meta); if (!u) return null;
    if (u.steps && u.steps.length > 1) return ['because', ...u.steps.flatMap((s, i) => i ? ['and', ...s] : s)];
    if (u.from === 1) return ['because', 'you', 'told', 'me']; if (u.from === 2) return ['i', 'worked', 'it', 'out']; if (u.from === 3) return ['i', 'can', 'see', 'it']; if (u.mem) return ['i', 'learned', 'it', 'at', 'school']; return null;
  }
  if (bid === 'more') {
    const said = new Set(M.loop.slice(-12).map(u => u.mem || u.t.join(' '))); for (const g of M.glow.slice(0, 3)) { const x = this.id.get(g.head); if (!(x > 2)) continue; const seen = new Set(); for (let k = this.cue.n[x * 3] - 1; k >= 0; k--) { const c = this.cue.to[x * 3][k]; if (seen.has(c)) continue; const m = this.engram(c); m.index.forEach(i => seen.add(i)); const s = W(m.ids).join(' '); if (!said.has(s) && m.ids.length > 2) { M.last = m; return W(m.ids); } } }
    return null;
  }
};

/* ---------- one turn of a conversation that has a before and an after ---------- */
P.converse = function* (raw, o = {}) {
  const M = this.wake(), t0 = Brain.flip(Brain.tokens(raw)); let ask = Brain.asks(raw, Brain.tokens(raw)); if (!t0.length) return { text: '', kind: 'silence', newWords: [] };
  M.quiet = 0; this.mute.fill(0);
  const known = t0.map(s => this.id.get(s)).filter(x => x > 2), d = this.bids(known), top = d.indexOf(Math.max(...d)); let r;
  const said = !ask && this.takeApart ? this.takeApart(known) : null, plain = said && said.tie && (this.ties_ || (this.ties_ = new Set((this.facets || []).map(f => f[0])))).has(said.tie);       // being told how things are is not a remark about the talk
  const bodily = !ask && this.body && this.body.things ? Math.max(...this.urges(known)) : 0;
  if (d[top] > 0.5 && !plain && bodily < d[top] && this.R.str.loss < 1) {
    const ids = yield* this.hear(t0, { question: ask, eta: 0.02 }), say = yield* this.reply_(BIDS[top], t0, o);
    for (let i = 0; i < 12; i++) this.fire(this.R.str, (SOCIAL + top) * 24 + i); yield* this.run(2);
    if (say) { yield* this.utter(say, o); r = { ask, heard: t0.join(' '), text: say.join(' ').replace(/ ,/g, ','), kind: BIDS[top], newWords: [], meta: top < 4, from: 0 }; if (BIDS[top] === 'more') { r.meta = false; r.memory = r.text; } this.phase = 'rest'; }
    else { const x = yield* this.named('i do not know'); if (x) { const out = yield* this.speak({ first: x, topic: true, onWord: o.onSay, gap: o.gap }); r = { ask, heard: t0.join(' '), text: out.text, kind: 'dunno', newWords: [], meta: true }; } }
    void ids;
  }
  const full = r ? null : this.fill(t0, ask), t = full ? full.t : t0; if (full) ask = full.ask;
  if (!r && this.senses) { let u = t; if (full && !ask) { const d = this.urges(t0.map(s => this.id.get(s)).filter(x => x > 2)); if (d.indexOf(Math.max(...d)) === 4 && d[4] > 0.4) u = t0; } const x = yield* this.senses(u, ask, { onMove: o.onMove, pace: o.pace }); if (x) { yield* this.utter(x, o); r = { ask, heard: t.join(' '), text: x.join(' '), kind: ask ? 'look' : 'act', newWords: [], from: 3 }; if (full) r.filled = full.how; } }
  // semantic memory: the thing and the sort of property asked for, straight from the cells they share
  if (!r && ask && this.lookUp) {
    const at = t.map(s => this.id.get(s)); if (!at.includes(undefined)) { const L = this.lookUp(at); if (L && L.f && L.f.from > 2) { yield* this.hear(t, { question: true, eta: 0.02 }); yield* this.light([L.f.from]); this.phase = 'speaking'; const steps = L.path ? [...L.path, L.f].map(f => this.sayOne(f, true)) : null, s = this.sayOne(L.f, true); yield* this.utter(steps ? steps.flat() : s, o); const ids = (steps ? steps[0] : s).map(w => this.id.get(w)); this.mute.fill(0); const m = yield* this.recall(ids.filter(x => x > 2)); this.phase = 'rest'; r = { ask, heard: t.join(' '), text: steps ? steps.map(x => x.join(' ')).join('. ') : s.join(' '), steps, kind: 'know', newWords: [], memory: s.join(' '), from: m && m.words.includes(steps ? L.x : L.f.from) && m.index.length ? this.origin[m.index[0]] : 0, sure: true }; if (full) r.filled = full.how; } else if (L && !L.f) var lacks = L; }
  }
  if (!r) { r = yield* this.turn(t.join(' ') + (ask ? '?' : ''), { ...o, raw: true }); if (full) r.filled = full.how;
    // nothing it remembers settles the question: does it follow from what things like this are like?
    if (ask && !r.sure && this.suppose) { const ids = t.map(s => this.id.get(s)).filter(x => x > 2), yn = /^(is|are)$/.test(t[0]) && /^an?$/.test(t[t.length - 2]), g = this.suppose(yn ? [this.id.get('what'), this.id.get('is'), this.id.get('a'), ids.filter(x => this.facetsOf(x).length)[0] || 0] : ids); if (g && g.sure > (yn ? 0.4 : 0.3)) { const claim = yn ? this.id.get(t[t.length - 1]) : 0, fits = claim === g.value || this.facetsOf(g.value).some(f => f.tie === 'is a' && f.value === claim), s = [...(yn ? [fits ? 'yes' : 'no'] : []), 'i', 'think', this.words[g.x], ...this.wordsFor({ ...g.f, from: g.like }).post]; const say = s.includes(this.words[g.x]) ? s : null; if (say) { r = { ...r, text: say.join(' '), kind: 'guess', like: this.words[g.like], sure: false, from: 2 }; } } }
    // it knows the thing, and knows this is not something it knows about it
    if (ask && !r.sure && lacks && r.kind !== 'guess' && r.kind !== 'dunno' && !(r.memory && this.takeApart(r.memory.split(' ').map(s => this.id.get(s)).filter(x => x > 2)) && lacks.want.some(e => e[0] === this.takeApart(r.memory.split(' ').map(s => this.id.get(s)).filter(x => x > 2)).tie))) { const d = yield* this.named('i do not know'); r = { ...r, text: 'i do not know', kind: 'dunno', memory: null }; void d; }
  }
  // what was said stays in the ear for a while, and the things it was about stay active
  const about = this.things(t), mem = r.memory || null; if (!r.meta) this.glowing(about, 1);
  M.loop.push({ who: 'you', t: t0, f: t, text: raw, ask, about: about[0] || null, meta: !!r.meta });
  if (r.text) M.loop.push({ who: 'me', t: r.text.replace(/\./g, '').split(' '), text: r.text, mem, from: r.from, steps: r.steps || null, meta: !!r.meta }); if (M.loop.length > 24) M.loop.splice(0, M.loop.length - 24);
  this.phase = 'rest'; return r;
};

/* ---------- nobody is speaking ---------- */
/* one spell of mulling over. It picks something active or recent, asks itself a question about it, and tries to work out the answer.
   What it works out is stored like any other memory; what it cannot, it may ask you */
P.muse = function* (o = {}) {
  const M = this.wake(), W = l => l.map(w => this.words[w]).join(' '); M.quiet++; M.thoughts++; this.sleepy = Math.min(1, this.sleepy + 0.006); this.phase = 'musing'; this.mute.fill(0); M.glow.forEach(g => g.on *= 0.97);
  if (this.sleepy > 0.8 && !o.awake) return { kind: 'sleepy' };
  if (this.play && this.body && this.body.things && !o.still && this.rng.next() < 0.22) { const p = yield* this.play({ onMove: o.onMove, pace: o.pace }); this.phase = 'musing'; if (p) return p; }
  // something still active, or something from a recent memory
  let x = -1; const past = M.past || (M.past = []), g = M.glow.filter(g => this.rng.next() < g.on * 0.8 && past.filter(p => p === g.head).length < 2)[0]; if (g) { x = this.id.get(g.head) ?? -1; past.push(g.head); if (past.length > 9) past.shift(); }      // even a good topic gets old
  if (!(x > 2)) { let v = 0; for (let j = 0; j < 40; j++) { const c = this.rng.next() * this.H | 0; if (this.tag[c] <= 0) continue; const s = this.tag[c] * (0.3 + this.rng.next()) * Math.exp((this.used[c] - this.clock) / 9000); if (s > v) { v = s; const m = this.engram(c), l = m.ids.filter(w => !this.common(w)); if (l.length) x = l[0]; } } }
  if (!(x > 2)) return { kind: 'blank' };
  this.burst('con', this.group('con', x)); yield* this.run(3);
  let plain = null, open = null, tried = 0;
  for (const a of yield* this.analogies(x)) {
    if (++tried > 9) break;
    const key = a.q.join(); if (this.asked.has('?' + key)) continue; this.asked.add('?' + key);
    this.hold = [...new Set(a.q.filter(w => w > 2))]; this.qpairs = a.q.map((w, i) => this.pairCells(w, i ? a.q[i - 1] : 2)); this.mute.fill(0);
    const m = yield* this.recall(a.q, { ask: true }); if (!m || !m.words.length) continue; const p = yield* this.ponder(a.q, m); this.mute.fill(0); this.phase = 'musing';
    const proven = p.chain.every(c => c.link && (this.ties.get(c.link.tie + '|' + c.link.asked) ?? 0) > 0.75);       // it only believes conclusions reached over links that have proved themselves
    const sure = p.a < 3 && p.mem && !p.ev.miss && p.ev.fit > 0.86 && !p.ev.order;
    if (sure && p.chain.length && p.chain.some(c => c.link)) { if (!proven) continue;
      const c = yield* this.conclude(x, p); if (c) { M.insights++; return { kind: 'insight', q: W(a.q), text: W(c), steps: p.chain.filter(s => s.link || s.m.to === 0).map(s => W(s.before.words)).concat(W(p.mem.words)) }; }
    } else if (sure) plain = plain || { kind: 'memory', q: W(a.q), text: W(p.mem.words) };
    else if (!open && a.sim > 0.35 && this.hunch(a.frame, x) > 0.4 && /^(what|where|who|when)$/.test(this.words[a.q[0]]) && !(this.lookUp && (this.lookUp(a.q) || {}).f)) open = { q: a.q, about: x, like: a.like, frame: a.frame, sim: a.sim };
  }
  if (open && !M.asks) { M.asks = open; return { kind: 'wonder', q: W(open.q), a: open }; } if (plain && !past.includes(plain.text)) { past.push(plain.text); if (past.length > 9) past.shift(); return plain; }
  const seen = this.memoriesOf(x).filter(t => !past.includes(t)); return seen.length ? { kind: 'memory', text: seen[this.rng.next() * seen.length | 0] } : { kind: 'blank' };
};
/* put the conclusion in its own words: what was found out about the last link in the chain holds for the thing it started from */
P.conclude = function* (x, p) {
  const key = p.chain.filter(c => c.key >= 0).pop(); if (!key || !p.mem.words.includes(key.key)) return null;
  // "green is a color" says what the frog's color is; it does not make the frog a color. What was asked has to be the tie, not what it is tied to
  const end = this.takeApart && this.takeApart(p.mem.words), asked = key.link && key.link.asked; if (end && asked > 2 && (end.value === asked || this.akin(end.value, asked))) return null;
  if (end && end.tie === 'is a' && this.toldKind(x)) return null;                 // what it was told a thing is outranks what it might conclude
  const w0 = this.words[p.mem.words[0]]; if (w0 === 'people' && p.mem.words[2] === key.key) { const v = p.mem.words[3], sv = this.id.get(this.words[v] + 's'); if (!(sv > 2)) return null; const s = [x, sv, ...p.mem.words.slice(4)]; yield* this.encode(s, { tag: 1.2, from: 2 }); return s; }
  if (p.mem.words.indexOf(key.key) > 1) return null;
  const s = []; p.mem.words.forEach((w, i) => { if (/^(a|an|the)$/.test(this.words[w]) && p.mem.words[i + 1] === key.key) return; s.push(w === key.key ? x : w); }); if (s.length < 3 || new Set(s).size < s.length) return null;
  this.mute.fill(0); const m = yield* this.recall(s); if (m && m.words.join() === s.join()) return null;
  yield* this.encode(s, { tag: 1.2, from: 2 }); return s;
};
P.toldKind = function (x) { return this.memoryCells(x).some(m => this.origin[m.index[0]] !== 2 && (p => p && p.thing === x && p.tie === 'is a')(this.takeApart(m.ids))); };
P.memoryCells = function (x) { const T = this.cue, out = new Set(); for (let k = 0; k < T.n[x * 3]; k++) { const c = T.to[x * 3][k]; if (this.tag[c] > 0) out.add(this.engram(c)); } return [...out]; };
/* go back over its own conclusions and let go of any that say a thing is something other than what it was told */
P.secondThoughts = function () {
  const gone = [], seen = new Set();
  for (let c = 0; c < this.H; c++) {
    if (!(this.tag[c] > 0) || this.origin[c] !== 2 || seen.has(c)) continue; const m = this.engram(c); m.index.forEach(i => seen.add(i)); const p = this.takeApart(m.ids); if (!p || p.tie !== 'is a' || !this.toldKind(p.thing)) continue;
    gone.push(m.ids.map(w => this.words[w]).join(' ')); for (const i of m.index) { this.tag[i] = 0; this.read_.delete(i); for (const T of this.T) { if (T.pre === this.R.hip) T.clearPre(i); if (T.post === this.R.hip) T.clearPost(i); } } this.memories--;
    const f = this.facetOf.get(p.tie + '|' + p.value); if (f !== undefined) this.unlearn(p.thing, f);
  }
  return gone;
};
P.nightfall = function* (o = {}) { const n = yield* this.sleep(o.replays || 160, { fresh: true, ...o }); const M = this.wake(); this.secondThoughts(); M.glow.forEach(g => g.on *= 0.3); this.asked.forEach(k => { if (k[0] === '?' && this.rng.next() < 0.5) this.asked.delete(k); }); return n; };
Brain.BIDS = BIDS;
if (typeof module !== 'undefined' && module.exports) module.exports = Brain;
})(typeof self !== 'undefined' ? self : globalThis);
