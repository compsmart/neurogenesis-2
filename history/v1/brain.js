/* Lofi brain: a small spiking brain.
   Every cell is a leaky integrate-and-fire neuron, advanced in 1 ms steps.
   There is no backpropagation and no layer-by-layer matrix maths: cells only see spikes that reach them,
   and synapses only change from what their own two cells did (plus a broadcast chemical such as dopamine).

   Regions (cells)
     vis  visual cortex       letter-pair detectors, driven by typed text
     wer  Wernicke's area     3 cells per word form, recruited the first time a word is met
     con  temporal cortex     3 cells per word meaning; learns which words belong together
     pfc  prefrontal cortex   2 cells per word; latches on and holds the sentence in mind
     seq  parietal cortex     coincidence cells: fire for "this word right after that word"
     cer  cerebellum          granule cells: fire for one exact run of three words
     bro  Broca's area        3 cells per spoken word; first group to threshold gets said
     hip  hippocampus         one-shot memory; each sentence recruits its own chain of cells
     acc  cingulate cortex    mixes question type + how well the memory fits
     str  striatum            go / no-go cells that pick what kind of answer to give
     amy  amygdala            joy, fear and tiredness cells
     mod  brainstem           dopamine, acetylcholine and noradrenaline cells                       */
(function (root) {
'use strict';

const W = 800;                                   // most words it can ever know
const SELF = 0, END = 1, OTHER = 2;              // "I start talking", "stop", "someone else starts talking"
const REGIONS = [
  // name, cells, inhibitory cells, tau (ms), threshold
  ['vis',   800,  60, 10, 0.5 ],
  ['wer', W * 3, 200, 10, 3.0 ],
  ['con', W * 3, 200, 12, 1.0 ],
  ['pfc', W * 2, 140, 20, 0.5 ],
  ['seq',  5000, 380,  4, 1.5 ],
  ['cer',  4000, 200,  4, 2.5 ],
  ['bro', W * 3, 200,  8, 1.0 ],
  ['hip', 10000, 700, 40, 4.0 ],
  ['acc',   400,  30,  5, 2.5 ],
  ['str',   120,  12, 10, 1.0 ],
  ['amy',    90,  10, 15, 1.0 ],
  ['mod',   540,   0, 10, 0.5 ],
];
const ACTIONS = ['tell', 'yes', 'no', 'dunno', 'story'];

function mulberry(seed) {
  const r = { s: seed >>> 0 };
  r.next = () => { let t = (r.s = (r.s + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return r;
}

/* A bundle of plastic synapses from one region to another. Synapses are grown one at a time. */
class Tract {
  constructor(name, pre, post) { this.name = name; this.pre = pre; this.post = post; this.to = []; this.w = []; this.n = new Uint16Array(pre.n); this.size = 0; this.gate = 0; }
  at(i, j) { const p = this.to[i]; if (!p) return -1; for (let k = this.n[i] - 1; k >= 0; k--) if (p[k] === j) return k; return -1; }
  grow(i, j, w) {
    let p = this.to[i], n = this.n[i];
    if (!p) { p = this.to[i] = new Uint16Array(6); this.w[i] = new Float32Array(6); }
    if (n === p.length) { const a = new Uint16Array(n * 2), b = new Float32Array(n * 2); a.set(p); b.set(this.w[i]); p = this.to[i] = a; this.w[i] = b; }
    p[n] = j; this.w[i][n] = w; this.n[i]++; this.size++;
  }
  add(i, j, dw, max) { const k = this.at(i, j); if (k < 0) this.grow(i, j, Math.min(max, dw)); else this.w[i][k] = Math.min(max, this.w[i][k] + dw); }
  drop(i, k) { const n = --this.n[i]; this.to[i][k] = this.to[i][n]; this.w[i][k] = this.w[i][n]; this.size--; }
  clearPre(i) { this.size -= this.n[i]; this.n[i] = 0; }
  clearPost(j) { for (let i = 0; i < this.n.length; i++) { const p = this.to[i]; for (let k = this.n[i] - 1; k >= 0; k--) if (p[k] === j) this.drop(i, k); } }
}

class Brain {
  constructor(seed = 7) {
    this.rng = mulberry(seed);
    this.t = 0;
    this.R = {}; this.list = [];
    let off = 0;
    for (const [name, n, ni, tau, thr] of REGIONS) {
      const r = { name, n, ni, tau, thr, base: off, V: new Float32Array(n), tl: new Int32Array(n), ep: new Int32Array(n), last: new Int32Array(n).fill(-99),
        epoch: 0, touched: [], fired: [], cap: 1e9, wta: false, loss: 0, iv: 0, dec: new Float32Array(256), out: [], count: 0 };
      for (let d = 0; d < 256; d++) r.dec[d] = Math.exp(-d / tau);
      this.R[name] = r; this.list.push(r); off += n + ni;
    }
    this.N = off;
    this.queue = []; this.next = [];
    this.raster = []; this.flows = []; this.rasterOn = false; this.spikes = 0;
    const T = (name, a, b) => { const t = new Tract(name, this.R[a], this.R[b]); this.R[a].out.push(t); this[name] = t; return t; };
    this.T = [
      T('read', 'vis', 'wer'),     // spelling -> word form
      T('assoc', 'con', 'con'),    // what goes with what
      T('hint', 'seq', 'con'),     // kind of question -> kind of answer
      T('kin', 'con', 'con'),      // cat ~ cats
      T('cue', 'con', 'hip'),      // word -> memories containing it
      T('said', 'con', 'hip'),     // word -> memory of what was answered to it
      T('pcue', 'seq', 'hip'),     // word pair -> memories containing it
      T('mcue', 'amy', 'hip'),     // mood -> memories made in that mood
      T('rec', 'hip', 'hip'),      // memory index completes itself
      T('chain', 'hip', 'hip'),    // this word cell -> next word cell
      T('hcon', 'hip', 'con'),     // memory -> meaning (silent replay)
      T('hbro', 'hip', 'bro'),     // memory -> speech
      T('bi', 'con', 'bro'),       // last word -> next word
      T('tri', 'seq', 'bro'),      // last two words -> next word
      T('quad', 'cer', 'bro'),     // last three words -> next word
      T('go', 'acc', 'str'),       // evidence -> action (dopamine-trained)
      T('feel', 'con', 'amy'),     // word -> feeling
    ];
    // fixed wiring laid down "before birth" (never changes)
    const wire = mulberry(1234), pick = (n, k) => { const a = new Uint16Array(W * k); for (let i = 0; i < a.length; i++) a[i] = wire.next() * n; return a; };
    this.S = [pick(5000, 225), pick(5000, 225)]; this.C = [pick(4000, 459), pick(4000, 459), pick(4000, 459)];
    this.A = pick(400, 141);
    this.words = ['\u22a2', '.', '\u22a3']; this.id = new Map([['\u22a2', 0], ['.', 1], ['\u22a3', 2]]);
    this.heard = new Float32Array(W);            // how often each word has fired (sets its release strength)
    this.age = { seq: new Float32Array(5000), cer: new Float32Array(4000), con: new Float32Array(W * 3) };   // metaplasticity: experienced cells change more slowly
    this.first = new Float32Array(W);            // how often each word has opened a question
    this.tag = new Float32Array(10000);          // "replay me tonight" tag on memory index cells
    this.used = new Int32Array(10000);           // when a memory cell was last recruited (0 = still free)
    this.mute = new Int32Array(10000);           // after-hyperpolarisation: just-used memories stay quiet for a while
    this.rate = new Float32Array(W);             // recent firing of meaning cells
    this.hold = []; this.ctx = [SELF, SELF, SELF];
    this.act = { seq: [], cer: [] };
    this.mood = 0.25; this.sleepy = 0; this.noise = 0.05;
    this.clock = 0; this.memories = 0; this.lastQ = null; this.trial = null;
    this.phase = 'rest';
    this.P = { assoc: 0.08, hint: 8, kin: 1.4, said: 0.4, xs: 1.6, fix: 0.13, pcue: 0.42, xp: 5.5, xw: 0.03, len: 0.06, reply: 8.7, prime: 4, spread: 2 };
  }

  /* ---------- the physics: one millisecond ---------- */
  alive(r, c) { return r.loss === 0 || ((Math.imul(c + 1, 2654435761) >>> 0) / 4294967296) >= r.loss; }
  fire(r, c) {
    if (r.loss && !this.alive(r, c)) return false;
    if (this.t - r.last[c] < 2) return false;
    r.last[c] = this.t; r.fired.push(c); r.count++; this.spikes++; this.next.push(r, c);
    if (this.rasterOn) this.raster.push(r.base + c);
    return true;
  }
  excite(r, c, w) {
    const d = this.t - r.tl[c];
    let v = r.ep[c] === r.epoch ? r.V[c] * (d < 256 ? r.dec[d] : 0) : 0;
    r.ep[c] = r.epoch; r.tl[c] = this.t;
    if (d > 0 || !v) r.touched.push(c);
    r.V[c] = v + w;
  }
  step() {
    this.t++;
    const q = this.queue; this.queue = this.next; this.next = q; q.length = 0;
    for (const r of this.list) { r.fired.length = 0; }
    const Q = this.queue;
    for (let k = 0; k < Q.length; k += 2) {
      const r = Q[k], c = Q[k + 1];
      for (const T of r.out) {
        if (T.gate === 0) continue;
        const n = T.n[c]; if (!n) continue;
        if (this.rasterOn) this.sig(r.name, T.post.name);
        const to = T.to[c], w = T.w[c], post = T.post;
        let g = T.gate;
        if (T.name === 'cue') g *= Math.pow(1 + n / 4, -this.P.xw);
        else if (T.name === 'said') g *= Math.pow(1 + n / 4, -this.P.xs);        // a cell has one budget to share among its synapses,
        else if (T.name === 'pcue') g *= Math.pow((n + 4) / 8, -this.P.xp);                       // so words with many memories hint weakly at each
        else if (T.name === 'hint') g /= Math.max(4, this.vol);
        if (T.name === 'assoc' || T.name === 'hint') for (let i = 0; i < n; i++) this.excite(post, to[i], g * w[i] * this.gainOf(to[i] / 3 | 0));
        else for (let i = 0; i < n; i++) this.excite(post, to[i], g * w[i]);
      }
    }
    Q.length = 0;
    for (const r of this.list) if (r.touched.length) this.resolve(r);
    for (const r of this.list) if (r.fired.length && r.ni) this.interneurons(r);
  }
  /* cells over threshold fire, strongest first; inhibition then silences the rest */
  resolve(r) {
    const thr = r.thr, V = r.V; let cand = null;
    for (const c of r.touched) if (V[c] >= thr && this.t - r.last[c] >= 2) (cand || (cand = [])).push(c);
    r.touched.length = 0;
    if (!cand) return;
    if (r === this.R.hip) cand = cand.filter(c => this.mute[c] < this.t);
    if (cand.length > 1) cand.sort((a, b) => V[b] - V[a]);
    let k = 0;
    for (const c of cand) { if (k >= r.cap) break; if (this.fire(r, c)) { V[c] = 0; k++; } }
    if (k && r.wta) r.epoch++;                   // shunting inhibition wipes everyone's charge
  }
  interneurons(r) {
    r.iv += r.fired.length;
    const n = Math.min(r.ni, r.iv / 4 | 0); if (n < 1) return;
    r.iv -= n * 4;
    if (this.rasterOn) for (let i = 0; i < n; i++) this.raster.push(r.base + r.n + (Math.random() * r.ni | 0));
    this.spikes += n;
  }
  sig(a, b) { if (a !== b && this.flows.length < 400) this.flows.push(a, b); }                 // for the picture only
  /* resting state: scattered spontaneous spikes, all gates shut */
  idle() { this.phase = 'rest'; this.open({}); this.step(); for (let i = 0; i < 9; i++) { let c = Math.random() * this.N | 0; for (const r of this.list) if (c >= r.base && c < r.base + r.n) { this.fire(r, c - r.base); break; } } this.queue.length = 0; this.next.length = 0; }
  settle() { const { hip, bro, con, wer } = this.R; this.open({}); hip.thr = 4; hip.wta = false; hip.cap = 1e9; bro.thr = 1; bro.wta = false; bro.cap = 1e9; for (const r of this.list) { r.touched.length = 0; r.epoch++; } this.queue.length = 0; this.next.length = 0; this.phase = 'rest'; this.trial = null; this.lastQ = null; }
  /* follow synapses by eye, without firing anything (for the word viewer) */
  trace(c) { const full = new Set([c]); for (let k = 0; k < this.rec.n[c]; k++) full.add(this.rec.to[c][k]); let cells = [...full], out = [], seen = new Set(full); for (let g = 0; g < 20; g++) { const nx = new Set(); for (const x of cells) for (let k = 0; k < this.chain.n[x]; k++) if (!seen.has(this.chain.to[x][k])) nx.add(this.chain.to[x][k]); if (!nx.size) break; cells = [...nx]; cells.forEach(x => seen.add(x)); const votes = []; for (const x of cells) for (let k = 0; k < this.hbro.n[x]; k++) votes.push(this.hbro.to[x][k]); const w = this.major(votes); if (w < 3) break; out.push(this.words[w]); } return { words: out.join(' '), index: [...full] }; }
  memoriesOf(w) { const seen = new Set(), out = []; for (let k = 0; k < this.cue.n[w * 3]; k++) { const c = this.cue.to[w * 3][k]; if (seen.has(c)) continue; const m = this.trace(c); m.index.forEach(x => seen.add(x)); if (m.words) out.push(m.words); } return out; }
  peek(tokens, question) { const keep = [this.ctx, this.act], ids = tokens.map(t => this.id.get(t)); if (ids.some(x => x === undefined)) return []; const c = [question ? OTHER : SELF, SELF, SELF]; for (const w of ids) { c.unshift(w); c.pop(); } const [w, ...rest] = c; this.ctx = [rest[0], rest[1], SELF]; const g = this.advance(w); while (!g.next().done); const e = this.expect(8).filter(x => !/[^a-z0-9]/.test(x.word)); this.settleSeq(); [this.ctx, this.act] = keep; return e; }
  settleSeq() { this.queue.length = 0; this.next.length = 0; }
  release(w) { return Math.pow(1 + this.heard[w], -0.4); }
  gainOf(w) { return Math.pow(1 + this.heard[w], -0.35); }
  open(g) { for (const T of this.T) T.gate = g[T.name] || 0; }
  *run(ms) { for (let i = 0; i < ms; i++) { this.step(); yield; } }
  burst(name, cells) { const r = this.R[name]; for (const c of cells) this.fire(r, c); }
  group(name, w) { const k = name === 'pfc' ? 2 : 3, a = []; for (let i = 0; i < k; i++) a.push(w * k + i); return a; }
  mod(which, n = 20) { const o = { dopamine: 0, acetylcholine: 180, noradrenaline: 360 }[which]; for (let i = 0; i < n * 3; i++) this.fire(this.R.mod, o + (Math.random() * 180 | 0)); return 1 - this.R.mod.loss; }   // returns how much chemical actually got out

  /* ---------- reading one word ---------- */
  static letters(s) {
    const code = ch => { const c = ch.charCodeAt(0) - 96; return c >= 1 && c <= 26 ? c : 0; };
    const p = '#' + s + '#', set = new Map();
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      const plain = x => x === '#' || (x >= 'a' && x <= 'z');
      const cell = plain(a) && plain(b) ? code(a) * 27 + code(b) : 729 + ((a.charCodeAt(0) * 31 + b.charCodeAt(0) * 7) % 55);
      set.set(cell, i === 0 ? 2 : 1);
    }
    set.set(785 + Math.min(14, s.length), 1);
    return set;
  }
  *readWord(s, strict) {
    const { vis, wer, con } = this.R, L = Brain.letters(s), tally = new Map();
    this.phase = 'reading'; this.now = s;
    wer.epoch++; wer.wta = true; wer.cap = 3; this.open({ read: 1 });
    const limit = strict || s.length < 5 ? 9 : 24;
    let won = -1;
    for (let k = 0; k < limit && won < 0; k++) {
      if (k % 2 === 0) for (const c of L.keys()) this.fire(vis, c);
      this.step(); yield;
      for (const c of wer.fired) { const w = c / 3 | 0, n = (tally.get(w) || 0) + 1; tally.set(w, n); if (n >= 2 || wer.loss) won = w; }
    }
    if (won < 0 && !this.id.has(s) && wer.loss < 1 && vis.loss < 1 && con.loss < 1) {     // nobody recognised it: recruit fresh cells
      won = this.words.length < W - 12 ? this.words.length : this.spare(); this.words[won] = s; this.id.set(s, won); this.fresh = won; (this.newborn || (this.newborn = [])).push(s);
      let sum = 0; for (const v of L.values()) sum += v;
      this.mod('noradrenaline', 24);
      this.burst('wer', this.group('wer', won));
      for (const [c, v] of L) for (const j of this.group('wer', won)) this.read.grow(c, j, v / sum * (0.99 + 0.02 * this.rng.next()));
      for (const suf of ['s', 'es', 'ing', 'y', 'er']) {
        if (s.endsWith(suf)) this.link(this.id.get(s.slice(0, -suf.length)), won);
        this.link(this.id.get(s + suf), won);
      }
      yield* this.run(2);
    }
    return won;
  }
  spare() {                                      // every word group is taken: give up the least used one that no memory needs
    let b = 3, m = 1e9; for (let w = 3; w < this.words.length; w++) if (!this.cue.n[w * 3] && !this.said.n[w * 3] && this.heard[w] < m) { m = this.heard[w]; b = w; }
    for (const T of this.T) for (let i = 0; i < 3; i++) { if (T.pre.name === 'con') T.clearPre(b * 3 + i); if (/^(con|wer|bro)$/.test(T.post.name)) T.clearPost(b * 3 + i); }
    this.id.delete(this.words[b]); this.heard[b] = 0; this.first[b] = 0; return b;
  }
  link(a, b) { if (!(a > 2) || !(b > 2)) return; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { this.kin.add(a * 3 + i, b * 3 + j, 1, 1); this.kin.add(b * 3 + i, a * 3 + j, 1, 1); } }

  /* ---------- prediction: what usually comes next ---------- */
  *advance(w) {                                  // move the word window on; coincidence cells find the current run
    this.ctx = [w, this.ctx[0], this.ctx[1]];
    const { con, seq, cer } = this.R; seq.epoch++; cer.epoch++; seq.fired.length = 0; cer.fired.length = 0;
    this.open({});
    for (let d = 0; d < 3; d++) {
      const x = this.ctx[d];
      for (let i = 0; i < 3; i++) {
        if (!this.alive(con, x * 3 + i)) continue;
        if (d < 2 && seq.loss < 1) for (let k = x * 225 + i * 75, e = k + 75; k < e; k++) this.excite(seq, this.S[d][k], 1);
        if (cer.loss < 1) for (let k = x * 459 + i * 153, e = k + 153; k < e; k++) this.excite(cer, this.C[d][k], 1);
      }
    }
    // these arrive as one volley; the step below lets cells that got enough coincident input fire
    for (const r of [seq, cer]) { r.cap = 40; r.touched = [...new Set(r.touched)]; this.resolve(r); }
    this.act = { seq: seq.fired.slice(), cer: cer.fired.slice() };
    if (this.rasterOn) for (let i = 0; i < 4; i++) { this.sig('con', 'seq'); this.sig('con', 'cer'); }
    this.step(); yield; this.step(); yield;
  }
  learnNext(w, eta) {                            // cells that just fired strengthen onto the word that really came, and weaken elsewhere
    if (eta <= 0 || w < 0) return;
    const f = (T, pre, e, age) => {
      if (T.post.loss >= 1) return;
      for (const i of pre) {
        const p = T.to[i], v = T.w[i], x = Math.max(0.012, e / (1 + 0.35 * age[i])); age[i] += Math.min(1, e * 4);
        for (let k = T.n[i] - 1; k >= 0; k--) { v[k] *= 1 - x; if (v[k] < 0.0016) T.drop(i, k); }
        for (let j = 0; j < 3; j++) T.add(i, w * 3 + j, x, 1);
      }
    };
    f(this.tri, this.act.seq, eta, this.age.seq); f(this.quad, this.act.cer, Math.min(0.6, eta * 1.5), this.age.cer); f(this.bi, this.group('con', this.ctx[0]), eta * 0.4, this.age.con);
  }
  expect(n = 5) {                                // read out the odds the next-word synapses currently hold
    const p = new Map(), add = (T, pre, g) => { if (!pre.length) return; for (const i of pre) for (let k = 0; k < T.n[i]; k++) if (T.to[i][k] % 3 === 0) { const w = T.to[i][k] / 3 | 0; p.set(w, (p.get(w) || 0) + g * T.w[i][k] / pre.length); } };
    add(this.tri, this.act.seq, 0.45); add(this.quad, this.act.cer, 0.4); add(this.bi, this.group('con', this.ctx[0]), 0.15);
    let s = 0; for (const v of p.values()) s += v;
    return [...p].sort((a, b) => b[1] - a[1]).slice(0, n).map(([w, v]) => ({ word: this.words[w], p: s ? v / s : 0 }));
  }

  /* ---------- listening to a sentence ---------- */
  *hear(tokens, o = {}) {
    const { con } = this.R, ids = [], eta = o.eta || 0;
    this.prevHold = this.hold; this.hold = []; this.fresh = -1; this.newborn = []; this.qpairs = [];
    this.ctx = [SELF, SELF, SELF];
    yield* this.advance(o.question ? OTHER : SELF);
    for (const s of tokens) {
      this.guess = this.expect(4);
      const w = yield* this.readWord(s, !o.question || o.strict);
      if (w < 0) { ids.push(-1); continue; }
      if (o.question && !ids.length) this.first[w]++; ids.push(w); this.heard[w]++;
      this.burst('con', this.group('con', w)); if (this.rasterOn) for (let i = 0; i < 6; i++) { this.sig('wer', 'con'); this.sig('con', 'pfc'); }
      if (this.R.pfc.loss < 1) { this.burst('pfc', this.group('pfc', w)); if (this.alive(this.R.pfc, w * 2) && !this.hold.includes(w)) this.hold.push(w); }
      this.learnNext(w, eta);
      yield* this.advance(w);
      this.qpairs.push(this.act.seq);
      if (o.onWord) o.onWord(s, w);
    }
    this.learnNext(END, eta);
    if (eta > 0 || o.bond) this.bond(ids.filter(x => x > 2), o.bond || 0.06);
    this.ids = ids;
    return ids;
  }
  bond(ids, e) {                                 // meaning cells that fired together wire together
    const T = this.assoc, set = [...new Set(ids)];
    for (const a of set) for (let i = 0; i < 3; i++) {
      const pre = a * 3 + i, v = T.w[pre];
      for (let k = T.n[pre] - 1; k >= 0; k--) { v[k] *= 1 - e; if (v[k] < 0.004) T.drop(pre, k); }
      for (const b of set) if (a !== b) T.add(pre, b * 3 + ((i + 1) % 3), e, 1), T.add(pre, b * 3 + i, e, 1);
    }
  }

  /* ---------- hippocampus: store in one go ---------- */
  recruit(n) {                                   // the most excitable cells win: unused first, then the oldest and least needed
    const out = [], hip = this.R.hip;
    while (out.length < n) {
      let best = -1, score = 1e18;
      for (let k = 0; k < 28; k++) { const c = this.rng.next() * hip.n | 0; if (out.includes(c)) continue; const s = this.used[c] === 0 ? this.rng.next() - 1 : this.used[c] + this.tag[c] * 1e6; if (s < score) { score = s; best = c; } }
      if (this.used[best]) for (const T of this.T) { if (T.pre === hip) T.clearPre(best); if (T.post === hip) T.clearPost(best); }
      this.used[best] = ++this.clock; this.tag[best] = 0; out.push(best);
    }
    return out;
  }
  *encode(ids, o = {}) {
    const { hip } = this.R; if (hip.loss >= 1 || !ids.length) return null;
    this.phase = 'storing'; this.open({}); if (this.mod('acetylcholine', 24) < 0.3) return null;   // no acetylcholine, no new memories
    hip.wta = false; const fan = Math.pow(6 / Math.max(3, ids.length), this.P.len);
    const index = this.recruit(4), all = index.slice(), grown = this.synapses();
    this.burst('hip', index); this.step(); yield;
    for (const a of index) for (const b of index) if (a !== b) this.rec.grow(a, b, 0.5);
    let before = index;
    this.ctx = [SELF, SELF, SELF]; yield* this.advance(SELF);
    const seen = new Set();
    for (const w of [...ids, END]) {
      const cells = this.recruit(2); all.push(...cells);
      this.burst('con', this.group('con', w)); this.step(); yield;
      this.burst('hip', cells); this.burst('hip', index);
      for (const a of before) for (const b of cells) this.chain.grow(a, b, 0.5);         // earlier fires before later: chain forward
      for (const a of cells) for (let j = 0; j < 3; j++) { this.hbro.grow(a, w * 3 + j, 0.6); if (w !== END) this.hcon.grow(a, w * 3 + j, 1.05); }
      if (w !== END && !seen.has(w)) for (const i of this.group('con', w)) for (const b of index) this.cue.add(i, b, fan / 3, 2);
      seen.add(w); before = cells;
      yield* this.advance(w);
      if (w !== END) this.act.seq.forEach((c, k) => { if (k % 2 === 0) for (const b of index) this.pcue.add(c, b, 1.6 * fan / Math.max(4, this.act.seq.length), 1); });
      yield* this.run(2);
    }
    if (o.ctx) for (const w of new Set(o.ctx)) if (w >= 0) for (const i of this.group('con', w)) for (const b of index) this.said.add(i, b, (o.bondTo || 0.75) * fan / 3, 6);
    if (o.ctxPairs) for (const s of o.ctxPairs) s.forEach((c, k) => { if (k % 2 === 0) for (const b of index) this.pcue.add(c, b, (o.bondTo || 0.75) * 1.6 * fan / Math.max(4, s.length), 6); });
    if (o.mood !== undefined) for (let i = 0; i < 30; i++) for (const b of index) this.mcue.add(o.mood * 30 + i, b, 0.009, 1);
    for (const c of index) this.tag[c] = o.tag || 1;
    if (o.quiet) for (const c of index) this.mute[c] = this.t + o.quiet;
    this.memories++;
    return { index, cells: all.length, synapses: this.synapses() - grown };
  }
  synapses() { let s = 0; for (const T of this.T) s += T.size; return s; }

  /* ---------- hippocampus: remember from a hint ---------- */
  *recall(ids, o = {}) {
    const { con, hip, amy } = this.R;
    this.phase = 'remembering'; const P = this.P; this.open({ assoc: P.assoc, hint: P.hint, kin: P.kin, cue: 1, said: P.said, pcue: P.pcue, mcue: 1 });
    con.wta = false; con.cap = 90; con.epoch++; hip.wta = true; hip.cap = 4; hip.epoch++;
    this.rate.fill(0);
    // words that keep opening questions (what, where, tell) steer the search but are not searched for
    const hold = ids.filter((w, i) => w > 2 && this.hold.includes(w)), lead = o.ask && ids.length > 2 && this.first[ids[0]] > 4 ? ids[0] : -1, T = 72, moodPool = this.feeling();
    let index = null, k = 0;
    for (; k < T && !index; k++) {
      if (k % 3 === 0) {
        for (const w of hold) { this.burst('pfc', this.group('pfc', w)); if (w !== lead && con.loss < 1) { this.burst('con', this.group('con', w)); this.rate[w]++; } }
        this.vol = 0; for (const s of this.qpairs) { this.vol = Math.max(this.vol, s.length); for (const c of s) this.fire(this.R.seq, c); }
        if (moodPool >= 0) for (let i = 0; i < 30; i++) this.fire(amy, moodPool * 30 + i);
      }
      hip.thr = 4 - 3.7 * k / T;                 // a slow general wake-up brings weaker memories within reach
      this.step(); yield;
      for (const c of con.fired) this.rate[c / 3 | 0] += 1 / 3;
      if (hip.fired.length) index = hip.fired.slice();
    }
    hip.thr = 4; hip.wta = false; hip.cap = 1e9;
    if (!index) return null;
    // sharp-wave ripple: run the whole chain fast and silently, one word per few ms
    const first = yield* this.complete(index);
    const words = yield* this.ripple(first);
    return { index: this.indexFull, first, words, ms: k };
  }
  *complete(index) {                             // index cells finish their own pattern, then hand over to the first word cell
    const { hip } = this.R; hip.wta = false; hip.cap = 1e9; hip.thr = 0.45; hip.epoch++;
    this.open({ rec: 1 }); this.refire(index); this.step(); yield;
    const full = [...new Set([...index, ...hip.fired])];
    this.open({ chain: 1 }); hip.epoch++; this.refire(full); this.step(); yield;
    const f = hip.fired.filter(c => !full.includes(c)); hip.thr = 4; this.open({});
    this.indexFull = full;
    return f;
  }
  refire(cells) { const { hip } = this.R; this.queue.length = 0; this.next.length = 0; for (const c of cells) { hip.last[c] = -99; this.fire(hip, c); } }
  *nextLink(cells) {                             // one theta beat: hand activity from this word cell to the next
    const { hip } = this.R; hip.thr = 0.45; hip.epoch++; this.open({ chain: 1 });
    this.refire(cells); this.step(); const got = hip.fired.filter(c => !cells.includes(c)); yield;
    hip.thr = 4; this.open({});
    return got;
  }
  *ripple(first) {
    const { hip, con } = this.R, words = []; let cells = first;
    for (let n = 0; n < 24 && cells.length; n++) {
      hip.thr = 9; con.epoch++; this.open({ hcon: 1 });
      this.refire(cells); this.step(); yield;
      const w = this.major(con.fired); if (w < 0) break;   // the stop cell has no meaning attached
      words.push(w);
      cells = yield* this.nextLink(cells);
    }
    hip.thr = 4;
    return words;
  }
  major(cells) { const m = new Map(); let b = -1, n = 0; for (const c of cells) { const w = c / 3 | 0, k = (m.get(w) || 0) + 1; m.set(w, k); if (k > n) { n = k; b = w; } } return b; }
  feeling() { return this.sleepy > 0.75 ? 2 : this.mood > 0.12 ? 0 : this.mood < -0.12 ? 1 : -1; }

  stranger(ids) { const k = this.kin; for (const w of ids) if (w > 2 && this.heard[w] < 40 && !this.cue.n[w * 3] && !this.said.n[w * 3] && !Array.from({ length: k.n[w * 3] }, (_, i) => k.to[w * 3][i]).some(c => this.cue.n[c])) return w; return -1; }   // a word with no memories attached

  /* ---------- does this memory answer the question? ---------- */
  fit(ids, mem) {
    const m = new Set(mem.words); let have = 0, all = 0;
    ids.forEach((w, k) => {
      if (k === 0 && ids.length > 1) return;
      const r = w < 0 ? 1 : Math.pow(1 + this.heard[w], -0.45); all += r;
      if (w < 0) return;
      if (m.has(w)) { have += r; return; }
      for (let j = 0; j < this.kin.n[w * 3]; j++) if (m.has(this.kin.to[w * 3][j] / 3 | 0)) { have += r; return; }
    });
    return all ? have / all : 0;
  }
  *evaluate(ids, mem) {
    const f = mem ? this.fit(ids, mem) : 0, lvl = !mem ? 0 : f < 0.3 ? 1 : f < 0.62 ? 2 : f < 0.86 ? 3 : 4;
    const neg = mem && mem.words.some(w => /^(not|never|no)$/.test(this.words[w])) ? 1 : 0;
    const { acc } = this.R; acc.epoch++; acc.fired.length = 0; acc.thr = 2.5; this.open({});
    const sets = [Math.max(0, ids[0]), W - 1 - lvl, W - 8 - neg - (this.stranger(ids) >= 0 ? 2 : 0)];   // opening word, fit, any 'not' or any stranger
    for (const s of sets) for (let k = s * 141, e = k + 141; k < e; k++) this.excite(acc, this.A[k], 1);
    acc.touched = [...new Set(acc.touched)]; this.resolve(acc);
    const cells = acc.fired.slice(); if (this.rasterOn) for (let i = 0; i < 5; i++) { this.sig('pfc', 'acc'); this.sig('hip', 'acc'); } this.step(); yield;
    return { cells, fit: f, lvl, neg };
  }
  *choose(ev, explore = 0) {                     // striatum: each action's go cells race, no-go cells hold back
    this.phase = 'deciding';
    const { str } = this.R, score = ACTIONS.map(() => 0);
    this.open({ go: 1 });
    str.thr = 1; str.epoch++;
    const drive = new Float32Array(120);
    for (const c of ev.cells) for (let k = 0; k < this.go.n[c]; k++) drive[this.go.to[c][k]] += this.go.w[c][k];
    for (let b = 0; b < 12; b++) {
      if (b % 3 === 0) for (const c of ev.cells) this.fire(this.R.acc, c);
      this.step(); yield;
    }
    for (let a = 0; a < 5; a++) { let g = 0; for (let i = 0; i < 12; i++) g += drive[a * 24 + i] - drive[a * 24 + 12 + i]; score[a] = g / 12 + (a === 0 ? 0.01 : 0) + (explore ? explore * (this.rng.next() - 0.5) : 0); }
    if (str.loss >= 1) for (let a = 0; a < 5; a++) score[a] = this.rng.next();
    else if (str.loss) for (let a = 0; a < 5; a++) score[a] += (this.rng.next() - 0.5) * str.loss * 2;
    const a = score.indexOf(Math.max(...score));
    for (let i = 0; i < 12; i++) this.fire(str, a * 24 + i);
    this.step(); yield;
    return a;
  }
  reward(ev, a, r, lr = 0.3) {                   // dopamine = reward minus what this action was expected to bring
    const n = Math.max(1, ev.cells.length), T = this.go; let v = 0;
    for (const c of ev.cells) for (let k = 0; k < T.n[c]; k++) { const j = T.to[c][k] - a * 24; if (j >= 0 && j < 24) v += T.w[c][k] * (j < 12 ? 1 : -1) / 12; }
    const d = r - v; lr *= this.mod('dopamine', d > 0 ? Math.min(32, 6 + d * 26 | 0) : 2);   // no dopamine, no learning from the outcome
    for (const c of ev.cells) for (let i = 0; i < 12; i++) {
      const up = a * 24 + i + (d > 0 ? 0 : 12), dn = a * 24 + i + (d > 0 ? 12 : 0), k = T.at(c, dn); let x = lr * Math.abs(d) / n;
      if (k >= 0) { const y = Math.min(x, T.w[c][k]); T.w[c][k] -= y; x -= y; }          // go and no-go synapses pull against each other
      if (x > 0) T.add(c, up, x, 3);
    }
    return d;
  }

  /* ---------- speaking: word groups race in Broca's area ---------- */
  *speak(o = {}) {
    const { bro, con, hip, seq, cer } = this.R, said = [], max = o.max || 14;
    this.phase = 'speaking';
    this.ctx = [SELF, SELF, SELF]; yield* this.advance(SELF);
    let cells = o.first || [], effort = 0;
    const primed = new Float32Array(W);
    if (o.topic) { let top = 0; for (let w = 3; w < W; w++) top = Math.max(top, this.rate[w]); if (top) for (let w = 3; w < W; w++) primed[w] = Math.min(1, this.rate[w] / top); }
    const spread = w => { if (con.loss >= 1) return; const T = this.assoc, i = w * 3; for (let k = 0; k < T.n[i]; k++) { const t = T.to[i][k] / 3 | 0; if (!said.includes(t)) primed[t] = Math.max(primed[t], Math.min(1, T.w[i][k] * this.P.spread * Math.pow(1 + this.heard[t], -0.7))); } };
    if (o.topic && !cells.length) for (const w of this.hold) spread(w);
    const heat = o.noise === undefined ? this.noise : o.noise;
    for (let n = 0; n < max; n++) {
      bro.wta = true; bro.cap = 3; bro.epoch++; let won = -1, k = 0;
      const jit = new Float32Array(W); if (heat) for (let w = 1; w < W; w++) jit[w] = heat * (this.rng.next() + this.rng.next() - 1);
      const tally = new Map(), T = 33;
      for (; k < T && won < 0; k++) {
        bro.thr = 1 - 0.93 * k / T;
        if (k % 3 === 0) {
          this.open({});
          const ns = Math.max(1, this.act.seq.length), nc = Math.max(1, this.act.cer.length);
          const pour = (Tr, pre, g) => { for (const i of pre) { const p = Tr.to[i], v = Tr.w[i]; for (let s = 0; s < Tr.n[i]; s++) { const w = p[s] / 3 | 0; this.excite(bro, p[s], g * Math.sqrt(v[s]) * (1 + (cells.length ? 2 : this.P.prime) * primed[w]) * (1 + jit[w])); } } };
          for (const c of this.act.seq) this.fire(seq, c); for (const c of this.act.cer) this.fire(cer, c);
          const cg = cells.length ? 0.25 : 1;      // while a memory is leading, cortex only smooths
          if (seq.loss < 1) pour(this.tri, this.act.seq, cg * 0.3 / ns); if (cer.loss < 1) pour(this.quad, this.act.cer, cg * 0.3 / nc);
          pour(this.bi, this.group('con', this.ctx[0]).filter(c => this.alive(con, c)), cg * 0.1 / 3);
          if (this.rasterOn) { this.sig('seq', 'bro'); this.sig('cer', 'bro'); if (cells.length) { this.sig('hip', 'bro'); this.sig('hip', 'bro'); } }
          if (cells.length) { for (const c of cells) { hip.last[c] = -99; this.fire(hip, c); if (this.alive(hip, c)) for (let s = 0; s < this.hbro.n[c]; s++) this.excite(bro, this.hbro.to[c][s], this.hbro.w[c][s] * 1.6 / 2 * (1 + 0.5 * jit[this.hbro.to[c][s] / 3 | 0])); } }
          bro.touched = [...new Set(bro.touched)];
        }
        this.step(); yield;
        for (const c of bro.fired) { const w = c / 3 | 0, m = (tally.get(w) || 0) + 1; tally.set(w, m); if (m >= 2 || (bro.loss && m)) won = w; }
      }
      effort += k; if (won < 0 || won === END) break;
      said.push(won); primed[won] *= 0.1; if (!cells.length) spread(won);
      this.burst('wer', this.group('wer', won)); this.burst('con', this.group('con', won));      // it hears itself
      if (o.onWord) o.onWord(this.words[won]);
      if (cells.length) cells = yield* this.nextLink(cells);
      yield* this.advance(won);
      yield* this.run(o.gap === undefined ? 3 : o.gap);
      if (won < 3) break;
    }
    bro.thr = 1; bro.wta = false; bro.cap = 1e9;
    return { ids: said, text: said.map(w => this.words[w]).join(' '), effort: said.length ? effort / said.length : 99 };
  }

  /* ---------- sleep: replay the day into cortex ---------- */
  *sleep(replays = 60, o = {}) {
    this.phase = 'asleep'; const { hip } = this.R, eta = o.eta || 0.3; let done = 0;
    for (let k = 0; k < replays && hip.loss < 1; k++) {
      let best = -1, s = -1;                     // tagged memories win the lottery more often
      for (let j = 0; j < 160; j++) { const c = this.rng.next() * hip.n | 0; if (this.tag[c] <= 0) continue; const v = this.tag[c] * (0.25 + this.rng.next()); if (v > s) { s = v; best = c; } }
      if (best < 0) continue;
      const first = yield* this.complete([best]), words = yield* this.ripple(first);
      if (!words.length) continue;
      done++; if (o.onReplay) o.onReplay(words.map(w => this.words[w]).join(' '));
      this.ctx = [SELF, SELF, SELF]; yield* this.advance(SELF);
      for (const w of words) { this.burst('con', this.group('con', w)); this.learnNext(w, eta); yield* this.advance(w); }
      this.learnNext(END, eta); this.bond(words, 0.05);
      for (const c of this.indexFull) this.tag[c] = Math.max(0.12, this.tag[c] * 0.72);
      this.sleepy = Math.max(0, this.sleepy - 1.4 / replays);
      if (o.gap) yield* this.run(o.gap);
    }
    if (o.dream) {                               // REM: hippocampus quiet, cortex talks to itself with the noise turned up
      this.phase = 'dreaming';
      for (let d = 0; d < o.dream; d++) {
        this.rate.fill(0); for (let j = 0; j < 3; j++) this.rate[3 + (this.rng.next() * (this.words.length - 3) | 0)] = 1;
        const r = yield* this.speak({ topic: true, noise: 0.9, max: 9, gap: o.gap || 0 }); if (o.onDream && r.ids.length > 2) o.onDream(r.text);
      }
    }
    this.mood += (0.25 - this.mood) * 0.5; this.sleepy = 0; this.phase = 'rest';
    return done;
  }

  /* ---------- feelings ---------- */
  *react(ids) {                                  // amygdala: words with a past pull the mood about
    this.open({ feel: 1 }); let j = 0, f = 0; const { amy } = this.R;
    if (amy.loss >= 1) return 0;
    for (const w of ids) { if (w < 3) continue; for (const c of this.group('con', w)) for (let k = 0; k < this.feel.n[c]; k++) { if (this.feel.to[c][k] < 30) j += this.feel.w[c][k]; else f += this.feel.w[c][k]; } }
    j /= 90; f /= 90; const d = Math.max(-1, Math.min(1, j - f));
    if (Math.abs(d) > 0.04) { const o = d > 0 ? 0 : 30; for (let i = 0; i < 30; i++) if (this.rng.next() < Math.abs(d) * 2) this.fire(amy, o + i); yield* this.run(3); }
    this.mood = Math.max(-1, Math.min(1, this.mood * 0.92 + 0.02 + d * 0.6));
    return d;
  }
  feelAbout(ids, v, e = 0.35) { const o = v > 0 ? 0 : 30, x = v > 0 ? 30 : 0; for (const w of new Set(ids)) { if (w < 3) continue; const s = e * this.release(w) * 2; for (const c of this.group('con', w)) for (let i = 0; i < 30; i++) { this.feel.add(c, o + i, s * Math.abs(v), 1); const k = this.feel.at(c, x + i); if (k >= 0) this.feel.w[c][k] *= 0.8; } } }

  /* ---------- a whole conversational turn ---------- */
  static tokens(s) {
    s = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019`]/g, "'");
    s = s.replace(/\bwhat's\b/g, 'what is').replace(/\bcan't\b|\bcannot\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/\bi'm\b/g, 'i am').replace(/'re\b/g, ' are').replace(/\b(it|he|she|that|who|where|there|how)'s\b/g, '$1 is').replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have').replace(/'s\b/g, 's').replace(/'/g, '');
    return s.replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean).map(w => w.slice(0, 16));
  }
  /* wired in, not learned: "you" said to me means "I" */
  static flip(t) {
    const S = { my: 'your', your: 'my', mine: 'yours', yours: 'mine', me: 'you', myself: 'yourself', yourself: 'myself', i: 'you' };
    const lead = /^(do|did|can|are|am|will|would|should|could|have|were|if|when|that|because|what|and|but|think)$/, verb = /^(are|am|is|can|have|like|love|know|want|were|will|do|eat|live|hate|see|feel|think|say|look|remember|sleep|dream|need|look)$/;
    const out = t.map((w, i) => w !== 'you' ? (S[w] || w) : (i === 0 || lead.test(t[i - 1]) || (verb.test(t[i + 1] || '') && !verb.test(t[i - 1] || ''))) && !(i === t.length - 1 && !/^(are|am|do|can)$/.test(t[i - 1])) ? 'i' : 'me');
    return out.map((w, i) => {
      const a = out[i - 1], b = out[i + 1];
      if (w === 'are' && t[i] === 'are' && ((t[i - 1] === 'you' && a === 'i') || (t[i + 1] === 'you' && b === 'i'))) return 'am';
      if (w === 'am' && (t[i - 1] === 'i' || t[i + 1] === 'i')) return 'are';
      return w;
    });
  }
  static asks(raw, t) { return /\?\s*$/.test(raw) || /^(what|who|where|when|why|how|which|is|are|am|do|does|did|can|could|will|would|tell)$/.test(t[0] || ''); }

  *turn(raw, o = {}) {
    const tk = Brain.tokens(raw); if (!tk.length) return { text: '', kind: 'silence', newWords: [] };
    const ask = Brain.asks(raw, tk), t = o.raw ? tk : Brain.flip(tk), info = { ask, heard: t.join(' ') };
    const before = this.lastQ; this.mute.fill(0);
    const ids = yield* this.hear(t, { question: ask, eta: ask ? 0.02 : 0.08, bond: ask ? 0.01 : 0.1, onWord: o.onHear });
    const known = ids.filter(x => x >= 0); info.newWords = this.newborn;
    const novel = this.fresh, pairs = this.qpairs;
    info.feel = yield* this.react(known);
    this.sleepy = Math.min(1, this.sleepy + 0.012);
    if (!known.length) { this.phase = 'rest'; return { ...info, text: '', kind: 'blind' }; }
    let mem = yield* this.recall(ids, { ask });
    if (mem && !mem.words.length) mem = null;
    const same = mem && mem.words.length === known.length && mem.words.every((w, i) => w === known[i]);
    const reply = mem && !ask && this.replies(known, mem);
    const say = f => this.speak({ first: f, topic: true, onWord: o.onSay, gap: o.gap });
    let out, kind;
    if (!ask && !reply) {                        // being told something
      if (same) { for (const c of mem.index) { this.tag[c] = 1; this.mute[c] = this.t + 4000; } info.known = true; }
      else info.stored = yield* this.encode(known, { tag: 1 + Math.abs(info.feel), quiet: 4000, ctx: before && before.lost ? before.ids : null, ctxPairs: before && before.lost ? before.pairs : null });
      this.hold = [...new Set(known)]; this.fresh = -1; this.qpairs = pairs;
      const near = yield* this.recall(ids); const link = near && near.words.length ? this.fit([0, ...known], near) : 0;
      if (near && near.words.length && link > 0.24 && novel < 0) { out = yield* say(near.first); kind = 'reminded'; this.rest(near); this.trial = { ids: known, pairs, mem: near, said: out.ids }; }
      else { const ack = yield* this.named('i will remember that'); out = ack ? yield* say(ack) : yield* say([]); kind = 'stored'; this.trial = { ids: known, pairs, said: out.ids }; }
      this.lastQ = null;
    } else {
      this.fresh = novel;
      const ev = yield* this.evaluate(ids, mem);
      info.fit = ev.fit; info.ms = mem ? mem.ms : null;
      let a = yield* this.choose(ev);
      if (reply) a = 0;
      kind = ACTIONS[a];
      let head = [];
      if (!mem) {                                // no memory came: let cortex try on its own
        out = yield* say([]); kind = 'cortex';
        const key = known.slice(1).sort((x, y) => this.heard[x] - this.heard[y])[0];
        if (this.R.hip.loss < 1 && !out.ids.includes(key)) a = 3; else a = 0;
      }
      if (a === 3) { const d = yield* this.named('i do not know'); if (d) { out = yield* say(d); kind = 'dunno'; const x = this.stranger(known); if (x >= 0) { if (o.onSay) o.onSay(this.words[x] + '?'); out.text += '. ' + this.words[x] + '?'; } } }
      else if (mem) {
        if ((a === 1 || a === 2) && this.R.bro.loss < 1) { const w = this.id.get(a === 1 ? 'yes' : 'no'); if (w) { this.burst('bro', this.group('bro', w)); yield* this.run(4); head = [w]; if (o.onSay) o.onSay(this.words[w]); } }
        out = yield* say(mem.first);
        if (head.length) out = { ...out, ids: head.concat(out.ids), text: this.words[head[0]] + ', ' + out.text };
        if (a === 4) { const parts = [out.text]; let m = mem; for (let k = 0; k < 2; k++) { this.rest(m); this.hold = [...new Set(m.words)]; this.qpairs = []; this.sayGap && this.sayGap(); m = yield* this.recall(m.words); if (!m || !m.words.length) break; if (o.onSay) o.onSay('|'); const r = yield* say(m.first); parts.push(r.text); } this.rest(m); out.text = parts.join('. '); }
      }
      if (!out) { out = yield* say([]); kind = 'cortex'; }
      this.trial = { ids: known, pairs, mem: a === 3 ? null : mem, ev, a, said: out.ids };
      this.lastQ = { ids: known, pairs, lost: a === 3 || !mem };
    }
    this.phase = 'rest'; this.open({});
    return { ...info, text: out ? out.text : '', kind, memory: mem ? mem.words.map(w => this.words[w]).join(' ') : null };
  }
  rest(m) { if (m) for (const c of m.index) this.mute[c] = this.t + 3000; }
  /* did an earlier exchange teach a reply to exactly this remark? (e.g. "hello") */
  replies(ids, mem) { let tot = 0, hit = 0; for (const w of new Set(ids)) { const r = Math.pow(1 + this.heard[w], -0.3); tot += r; let c = 0; for (const b of mem.index) if (this.said.at(w * 3, b) >= 0) c++; if (c >= 2) hit += r; } return hit / tot > 0.97; }
  /* being corrected: tie the words of the question to the words of the right answer, and to that memory */
  *correct(qids, pairs, index, words, wrong, e = 0.12) {
    const q = [...new Set(qids)].filter(w => w > 2), a = [...new Set(words)].filter(w => w > 2), Q = q.filter(w => !a.includes(w)), A = a.filter(w => !q.includes(w));
    for (const w of [...Q, ...A]) this.burst('con', this.group('con', w));
    yield* this.run(2);
    for (const x of Q) for (let i = 0; i < 3; i++) {
      const T = this.assoc, pre = x * 3 + i, v = T.w[pre];
      for (let k = T.n[pre] - 1; k >= 0; k--) { v[k] *= 1 - e; if (v[k] < 0.004) T.drop(pre, k); }
      for (const y of A) { T.add(pre, y * 3 + ((i + 1) % 3), e, 1); T.add(pre, y * 3 + i, e, 1); }
    }
    for (const s of pairs) for (const c of s) {
      const T = this.hint, v = T.w[c];
      for (let k = T.n[c] - 1; k >= 0; k--) { v[k] *= 1 - e; if (v[k] < 0.004) T.drop(c, k); }
      for (const y of A) T.add(c, y * 3 + (c % 3), e, 1), T.add(c, y * 3 + ((c + 1) % 3), e, 1);
    }
    for (const w of q) for (const i of this.group('con', w)) {
      for (const b of index) this.said.add(i, b, this.P.fix, 3);
      if (wrong) for (const b of wrong) for (const T of [this.said, this.cue]) { const k = T.at(i, b); if (k >= 0) T.w[i][k] *= T === this.said ? 0.6 : 0.96; }
    }
  }
  pairCells(w, prev) { const k = w * 225, a = new Set(this.S[0].subarray(k, k + 225)), p = prev * 225, out = new Set(); for (const c of this.S[1].subarray(p, p + 225)) if (a.has(c) && this.alive(this.R.seq, c)) out.add(c); return [...out]; }
  *named(s) {                                    // find a stock phrase by its own words
    const ids = s.split(' ').map(x => this.id.get(x)); if (ids.some(x => x === undefined) || this.R.hip.loss >= 1) return null;
    const r = this.rate.slice(), h = this.hold, q = this.qpairs, f = this.fresh; this.hold = [...new Set(ids)]; this.qpairs = ids.map((w, i) => this.pairCells(w, i ? ids[i - 1] : SELF)); this.fresh = -1;
    const m = yield* this.recall(ids); this.hold = h; this.qpairs = q; this.fresh = f; this.rate.set(r); this.phase = 'speaking';
    return m && m.words.join() === ids.join() ? m.first : null;
  }

  /* ---------- praise and scolding ---------- */
  *feedback(v) {
    const x = this.trial; if (!x) return 0;
    this.mood = Math.max(-1, Math.min(1, this.mood + v * 0.35)); let d = v;
    if (x.ev) d = this.reward(x.ev, x.a, v > 0 ? 1 : 0, 0.15);
    if (v > 0) { this.mod('dopamine', 32); for (let i = 0; i < 30; i++) this.fire(this.R.amy, i); } else { for (let i = 30; i < 60; i++) this.fire(this.R.amy, i); }
    yield* this.run(4);
    if (x.mem) for (const w of new Set(x.ids)) for (const i of this.group('con', w)) for (const b of x.mem.index) {
      if (v > 0) this.cue.add(i, b, 0.12, 2); else { const k = this.cue.at(i, b); if (k >= 0) this.cue.w[i][k] *= 0.6; }
    }
    if (x.mem && v < 0) { for (const s of x.pairs || []) for (const c of s) for (const b of x.mem.index) { const k = this.pcue.at(c, b); if (k >= 0) this.pcue.w[c][k] *= 0.6; } }
    if (x.said && v > 0) { this.ctx = [SELF, SELF, SELF]; yield* this.advance(SELF); for (const w of x.said) { this.learnNext(w, 0.2); yield* this.advance(w); } this.learnNext(END, 0.2); }
    this.feelAbout(x.ids.slice(-3), v, 0.15);
    return d;
  }

  /* ---------- save / load (weights packed to one byte each) ---------- */
  save() {
    const parts = [], u32 = a => parts.push(new Uint8Array(Uint32Array.from(a).buffer)), f32 = a => parts.push(new Uint8Array(Float32Array.from(a).buffer));
    const head = JSON.stringify({ v: 1, words: this.words, mood: this.mood, sleepy: this.sleepy, clock: this.clock, memories: this.memories, t: this.t, rng: this.rng.s });
    const hb = new TextEncoder().encode(head), pad = (4 - hb.length % 4) % 4; u32([hb.length + pad]); parts.push(hb, new Uint8Array(pad).fill(32));
    f32(this.heard); f32(this.first); f32(this.age.seq); f32(this.age.cer); f32(this.age.con); f32(this.tag); u32(this.used);
    for (const T of this.T) {
      let max = 1e-6; for (let i = 0; i < T.n.length; i++) for (let k = 0; k < T.n[i]; k++) max = Math.max(max, T.w[i][k]);
      f32([max]); u32([T.size]); const n = Uint16Array.from(T.n), to = new Uint16Array(T.size), w = new Uint8Array(T.size); let p = 0;
      for (let i = 0; i < n.length; i++) for (let k = 0; k < n[i]; k++) { to[p] = T.to[i][k]; w[p++] = Math.round(Math.sqrt(T.w[i][k] / max) * 255); }
      for (const a of [new Uint8Array(n.buffer), new Uint8Array(to.buffer), w]) { parts.push(a); const e = (4 - a.length % 4) % 4; if (e) parts.push(new Uint8Array(e)); }
    }
    let L = 0; for (const a of parts) L += a.length; const out = new Uint8Array(L); let o = 0; for (const a of parts) { out.set(a, o); o += a.length; }
    return out;
  }
  static load(bytes) {
    const b = new Brain(7), buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length); let o = 0;
    const u32 = n => { const a = new Uint32Array(buf, o, n); o += n * 4; return a; }, f32 = n => { const a = new Float32Array(buf, o, n); o += n * 4; return a; };
    const hl = u32(1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o, hl))); o += hl;
    b.words = h.words; b.id = new Map(h.words.map((w, i) => [w, i])); b.mood = h.mood; b.sleepy = h.sleepy; b.clock = h.clock; b.memories = h.memories; b.t = h.t; b.rng.s = h.rng;
    b.heard.set(f32(W)); b.first.set(f32(W)); b.age.seq.set(f32(5000)); b.age.cer.set(f32(4000)); b.age.con.set(f32(W * 3)); b.tag.set(f32(10000)); b.used.set(u32(10000));
    for (const T of b.T) {
      const max = f32(1)[0], size = u32(1)[0], np = T.n.length, al = x => x + (4 - x % 4) % 4;
      const n = new Uint16Array(buf, o, np); o += al(np * 2); const to = new Uint16Array(buf, o, size); o += al(size * 2); const w = new Uint8Array(buf, o, size); o += al(size);
      let p = 0; for (let i = 0; i < np; i++) if (n[i]) { const m = n[i], a = new Uint16Array(m + 4), v = new Float32Array(m + 4); for (let k = 0; k < m; k++, p++) { a[k] = to[p]; v[k] = (w[p] / 255) ** 2 * max; } T.to[i] = a; T.w[i] = v; T.n[i] = m; T.size += m; }
    }
    return b;
  }
}
Brain.finish = g => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
Brain.W = W; Brain.ACTIONS = ACTIONS; Brain.REGIONS = REGIONS; Brain.SELF = SELF; Brain.END = END;
if (typeof module !== 'undefined' && module.exports) module.exports = Brain; else root.Brain = Brain;
})(typeof self !== 'undefined' ? self : globalThis);
