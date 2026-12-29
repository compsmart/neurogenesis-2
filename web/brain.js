/* Lofi brain: a small spiking brain.
   Every cell is a leaky integrate-and-fire neuron, advanced in 1 ms steps.
   There is no backpropagation: synapses change from what their own two cells did, nudged by a broadcast
   chemical such as dopamine or by a teacher's correction. A few sums are worked out directly rather than
   spiked; docs/ARCHITECTURE.md lists them.

   Regions (cells)
     vis  visual cortex       letter-pair detectors, driven by typed text
     wer  Wernicke's area     3 cells per word form, recruited the first time a word is met
     con  temporal cortex     3 cells per word meaning; learns which words belong together
     hub  temporal pole       concept cells shared between words; alike words light the same ones
     pfc  prefrontal cortex   2 cells per word; latches on and holds the sentence in mind
     seq  parietal cortex     coincidence cells: fire for "this word right after that word"
     cer  cerebellum          granule cells: fire for one exact run of three words
     bro  Broca's area        3 cells per spoken word; first group to threshold gets said
     hip  hippocampus         one-shot memory; each sentence recruits its own chain of cells
     acc  cingulate cortex    mixes question type + how well the memory fits
     str  striatum            go / no-go cells that pick what kind of answer to give
     amy  amygdala            joy, fear and tiredness cells
     mod  brainstem           dopamine, acetylcholine and noradrenaline cells
     ang  angular gyrus       this kind of thing + the last two words: what is usually said next about its kind
     prp  perirhinal cortex   property cells: "eats fish", "is red". A thing is known by the ones it lights up
     eye  ventral stream      what the attended thing looks like: outline, hue, and where it is
     mot  motor cortex        things the body can do                                              */
(function (root) {
'use strict';

const W = 900, SLOTS = 44;                       // word groups it is born with; rows of the evidence wiring that are not words
const ANG = 12000, SENSE = 24;                   // angular gyrus; how many concept cells stand for what is being talked about
const BUD = 6;                                   // newborn cells per run of words
const GLUE = /^(a|an|the|my|your|and|not|now|very|i|you|we|it|is|are|am|do|does|did|can|in|on|of|to|with|for)$/;     // words that hold sentences together
const TIRED = 10;                                // most thinking steps in one go
const SELF = 0, END = 1, OTHER = 2;              // "I start talking", "stop", "someone else starts talking"
const H = 12000, HUB = 3000, KHUB = 200;         // memory cells; shared concept cells; how many of those one word lights
const REGIONS = [
  // name, excitatory cells, inhibitory cells (one in five, as in cortex), tau (ms), threshold
  ['vis',   800, 200, 30, 0.5 ],
  ['wer', W * 3, 675, 30, 1.9 ],
  ['con', W * 3, 675, 12, 1.0 ],
  ['hub',   HUB, 750,  6, 1.0 ],
  ['pfc', W * 2, 450, 20, 0.5 ],
  ['seq',  5000, 1250, 4, 1.5 ],
  ['cer',  4000, 1000, 4, 2.5 ],
  ['bro', W * 3, 675,  8, 1.0 ],
  ['hip',     H, 3000, 40, 4.0 ],
  ['acc',   800, 200,  5, 4.5 ],
  ['str',   960, 240, 10, 1.0 ],
  ['amy',    90,  22, 15, 1.0 ],
  ['mod',   540,   0, 10, 0.5 ],
  ['ang',  ANG, 3000, 5, 1.0 ],
  ['prp',  6000, 1500, 10, 1.0 ],
  ['eye',   112,  28, 10, 1.0 ],
  ['mot',    96,  24, 10, 1.0 ],
];
const ACTIONS = ['tell', 'yes', 'no', 'dunno', 'story', 'try'];      // 'try' = improvise a mental move; moves it invents get cells of their own after these
const MOVES = 10, FROM = 16, TO = 21, EDIT = 25, LINK = 29, SOCIAL = 30, POOLS = 40;             // room for invented moves, then the three improvising loops, then abilities that mature last
/* The only thinking equipment it is born with. A mental move is one from each row. None is marked as useful. */
const MUSCLES = {
  from: ['the word the memory is about', 'the word the memory leaves unexplained', 'the strangest word', 'the rarest word', 'the last word'],
  to: ['something new from that memory', 'words it resembles', 'words spelled like it', 'what it usually goes with', 'whatever links it to the word left unexplained'],     // the last one matures late too
  edit: ['swap it for', 'drop it', 'keep it and add', 'set that memory aside and look again'],     // the last one matures late, like self-control does
};

function mulberry(seed) {
  const r = { s: seed >>> 0 };
  r.next = () => { let t = (r.s = (r.s + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return r;
}

/* A bundle of plastic synapses from one region to another. Synapses are grown one at a time. */
const GAIN = Float32Array.from({ length: 4096 }, (_, n) => Math.pow(1 + n, -0.35));
class Tract {
  constructor(name, pre, post) { this.name = name; this.pre = pre; this.post = post; this.to = []; this.w = []; this.n = new Uint32Array(pre.n); this.size = 0; this.gate = 0; }
  widen() { const n = new Uint32Array(this.pre.n); n.set(this.n); this.n = n; }                     // the sending region grew
  quick() { this.map = new Int16Array(this.pre.n * this.post.n).fill(-1); }     // look-up table for the busiest bundle
  at(i, j) { if (this.map) return this.map[i * this.post.n + j]; const p = this.to[i]; if (!p) return -1; for (let k = this.n[i] - 1; k >= 0; k--) if (p[k] === j) return k; return -1; }
  grow(i, j, w) {
    let p = this.to[i], n = this.n[i];
    if (!p) { p = this.to[i] = new Uint32Array(6); this.w[i] = new Float32Array(6); }
    if (n === p.length) { const a = new Uint32Array(n * 2), b = new Float32Array(n * 2); a.set(p); b.set(this.w[i]); p = this.to[i] = a; this.w[i] = b; }
    p[n] = j; this.w[i][n] = w; if (this.map) this.map[i * this.post.n + j] = n; this.n[i]++; this.size++;
  }
  add(i, j, dw, max) { const k = this.at(i, j); if (k < 0) this.grow(i, j, Math.min(max, dw)); else this.w[i][k] = Math.min(max, this.w[i][k] + dw); }
  drop(i, k) { const n = --this.n[i]; if (this.map) { this.map[i * this.post.n + this.to[i][k]] = -1; if (k !== n) this.map[i * this.post.n + this.to[i][n]] = k; } this.to[i][k] = this.to[i][n]; this.w[i][k] = this.w[i][n]; this.size--; }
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
      T('mean', 'con', 'hub'),     // word -> the concept cells it shares with words used alike
      T('alike', 'hub', 'con'),    // and back again
      T('kin', 'con', 'con'),      // cat ~ cats
      T('cue', 'con', 'hip'),      // word -> memories containing it
      T('said', 'con', 'hip'),     // word -> memory of what was answered to it
      T('pcue', 'seq', 'hip'),     // word pair -> memories containing it
      T('retort', 'cer', 'hip'),   // exact short phrase -> what was answered to it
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
      T('query', 'con', 'hip'),    // word -> questions it has heard about that
      T('bid', 'con', 'str'),      // word -> what this remark is asking for (repeat, explain, go on ...)
      T('own', 'con', 'prp'),      // thing -> its properties
      T('whose', 'prp', 'con'),    // property -> the things that have it
      T('see', 'con', 'eye'),      // word -> what that looks like
      T('will', 'con', 'mot'),      // word -> what to do with the body
      T('reach', 'eye', 'mot'),    // where it is -> which way to step
      T('gist', 'ang', 'bro'),     // kind of thing talked about, and the words so far -> next word
    ];
    this.go.quick(); this.gist.on = false;
    // fixed wiring laid down "before birth" (never changes)
    const wire = mulberry(1234), pick = (n, k) => { const a = new Uint16Array(W * k); for (let i = 0; i < a.length; i++) a[i] = wire.next() * n; return a; };
    this.S = [pick(5000, 225), pick(5000, 225)]; this.C = [pick(4000, 459), pick(4000, 459), pick(4000, 459)];
    this.A = new Uint16Array(W * 290); for (let w = 0; w < W; w++) { const set = new Set(); while (set.size < 290) set.add(wire.next() * 800 | 0); this.A.set([...set], w * 290); }
    const late = mulberry(77001); this.B = new Uint16Array(16 * 290); for (let w = 0; w < 16; w++) { const set = new Set(); while (set.size < 290) set.add(late.next() * 800 | 0); this.B.set([...set], w * 290); }
    this.born = { seq: new Map(), cer: new Map() };          // cells grown later: the exact run of words each group was born to
    this.X = [0, 1, 2, 3].map(() => pick(HUB, 48));           // context wiring: word just before, just after, further before, further after
    this.W = W; this.H = H; this.growth = true; this.free = H; this.sprouted = { words: 0, hip: 0, seq: 0, cer: 0 }; this.room = { seq: 0, cer: 0 }; this.wonder = false; this.grown = false; this.asked = new Set(); this.frames = new Map(); this.shock = this.shocks = 0;
    this.words = ['\u22a2', '.', '\u22a3']; this.id = new Map([['\u22a2', 0], ['.', 1], ['\u22a3', 2]]);
    this.heard = new Float32Array(W);            // how often each word has fired (sets its release strength)
    this.age = { ang: new Float32Array(ANG), seq: new Float32Array(5000), cer: new Float32Array(4000), con: new Float32Array(W * 3) };   // metaplasticity: experienced cells change more slowly
    this.known = new Float32Array(W);            // how many contexts have shaped each word's concept cells
    this.traffic = 0;                            // synaptic signals sent, for the efficiency readout
    this.held = new Float32Array(W); this.alt = new Float32Array(W); this.brT = new Int32Array(H); this.brN = new Uint8Array(H); this.ap = new Float32Array(H); this.apEp = new Int32Array(H).fill(-1); this.eff = new Float32Array(H);
    this.second = new Float32Array(W);           // ... or come second in one
    this.ties = new Map(); this.read_ = new Map(); this.link_ = null; this.deep = false;     // which kinds of link have led somewhere, by experience
    this.moves = []; this.tries = new Map();     // thinking moves it has invented, and combinations it has been playing with
    this.diary = [];                             // today's choices and their outcomes
    this.first = new Float32Array(W);            // how often each word has opened a question
    this.origin = new Uint8Array(H);         // who a memory came from: 0 lessons, 1 you, 2 worked out alone, 3 seen
    this.tag = new Float32Array(H);          // "replay me tonight" tag on memory index cells
    this.used = new Int32Array(H);           // when a memory cell was last recruited (0 = still free)
    this.mute = new Int32Array(H);           // after-hyperpolarisation: just-used memories stay quiet for a while
    this.itch = new Float32Array(W);             // curiosity: how much surprise a word has been part of lately
    this.rate = new Float32Array(W);             // recent firing of meaning cells
    this.hold = []; this.ctx = [SELF, SELF, SELF];
    this.act = { seq: [], cer: [], ang: [] }; this.about = -1; this.sense = new Map();
    this.mood = 0.25; this.sleepy = 0; this.noise = 0.05;
    this.clock = 0; this.memories = 0; this.lastQ = null; this.trial = null;
    this.phase = 'rest';
    this.P = { recent: 0.5, prudence: 5, kindred: 0.3, kind: 1, crowdVoice: 0.3, calm: 0.4, alarm: 1.4, stun: 0.5, packed: 4, effort: 0.9, urge: 0.3, tie: 2, assoc: 0.08, hint: 6, kin: 8.12, said: 0.069, xs: 1.294, fix: 0.243, pcue: 0.346, xp: 3.564, xw: 0.287, len: 0.336, reply: 2, prime: 4, spread: 2, second: 0, far: 0.5, slow: 0.092, near: 9, boost: 1.341, thr: 2.268, rx: 0, topic: 3.147, lit: 400, mood: 0.15, retort: 5, first: 0.499, share: 0.591, lean: 20.325 };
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
    this.traffic++;
    const d = this.t - r.tl[c];
    let v = r.ep[c] === r.epoch ? r.V[c] * (d < 256 ? r.dec[d] : 0) : 0;
    r.ep[c] = r.epoch; r.tl[c] = this.t;
    if (d > 0 || !v) r.touched.push(c);
    r.V[c] = v + w;
  }
  /* memory cells have two kinds of dendrite: words of the question charge the cell (excite), while mere associations
     only turn up the gain on that charge (prime). A hint alone can never make a memory fire. */
  prime(c, w) { this.traffic++; if (this.apEp[c] !== this.R.hip.epoch) { this.apEp[c] = this.R.hip.epoch; this.ap[c] = 0; } this.ap[c] += w; this.R.hip.touched.push(c); }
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
        if (T.name === 'pcue' && n > 32) continue;            // a word pair found in many memories says nothing: those synapses have fallen silent
        if (this.rasterOn) this.sig(r.name, T.post.name);
        const to = T.to[c], w = T.w[c], post = T.post;
        let g = T.gate;
        if (T.name === 'cue') g *= Math.pow(1 + this.fan(c / 3 | 0) / 4, -this.P.xw);
        else if (T.name === 'said') g *= Math.pow(1 + n / 4, -this.P.xs);        // a cell has one budget to share among its synapses,
        else if (T.name === 'pcue') g *= Math.pow((n + 4) / 8, -this.P.xp);                       // so words with many memories hint weakly at each
        else if (T.name === 'hint') g /= Math.max(4, this.vol);
        if (T.name === 'assoc' || T.name === 'hint') for (let i = 0; i < n; i++) this.excite(post, to[i], g * w[i] * this.gainOf(to[i] / 3 | 0));
        else if (T.name === 'cue' && this.alt[c / 3 | 0]) for (let i = 0; i < n; i++) { const x = to[i]; if (this.brT[x] !== this.t) { this.brT[x] = this.t; this.brN[x] = 0; } if (this.brN[x]++ < 3) this.excite(post, x, g * w[i] * this.alt[c / 3 | 0]); }   // stand-ins share one dendrite branch, which saturates at one word's worth
        else if (T.name === 'cue' && this.held[c / 3 | 0] > 1) for (let i = 0; i < n; i++) this.excite(post, to[i], g * w[i] * this.held[c / 3 | 0]);
        else if (T.name === 'mcue' || (T.name === 'cue' && !this.held[c / 3 | 0])) for (let i = 0; i < n; i++) this.prime(to[i], g * w[i]);
        else for (let i = 0; i < n; i++) this.excite(post, to[i], g * w[i]);
      }
    }
    Q.length = 0;
    for (const r of this.list) if (r.touched.length) this.resolve(r);
    for (const r of this.list) if (r.fired.length && r.ni) this.interneurons(r);
  }
  /* cells over threshold fire, strongest first; inhibition then silences the rest */
  resolve(r) {
    const thr = r.thr; let cand = null, V = r.V;
    if (r.gain) {                                // basal charge x apical gain
      const G = this.eff; r.touched = [...new Set(r.touched)];
      for (const c of r.touched) { const d = this.t - r.tl[c]; G[c] = r.ep[c] === r.epoch ? V[c] * (d < 256 ? r.dec[d] : 0) * (1 + this.P.boost * Math.sqrt(this.apEp[c] === r.epoch ? this.ap[c] : 0)) * (this.deep ? 1 + this.P.recent * Math.exp((this.used[c] - this.clock) / 260) : 1) : 0; }
      V = G;
    }
    for (const c of r.touched) if (V[c] >= thr && this.t - r.last[c] >= 2) (cand || (cand = [])).push(c);
    r.touched.length = 0;
    if (!cand) return;
    if (r === this.R.hip) cand = cand.filter(c => this.mute[c] < this.t);
    if (!cand.length) return;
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
  settle() { const { hip, bro, con, wer } = this.R; this.open({}); hip.thr = 4; hip.wta = false; hip.gain = false; hip.cap = 1e9; bro.thr = 1; bro.wta = false; bro.cap = 1e9; for (const r of this.list) { r.touched.length = 0; r.epoch++; } this.queue.length = 0; this.next.length = 0; this.phase = 'rest'; this.trial = null; this.lastQ = null; }
  /* follow synapses by eye, without firing anything (for the word viewer) */
  trace(c) { const full = new Set([c]); for (let k = 0; k < this.rec.n[c]; k++) full.add(this.rec.to[c][k]); let cells = [...full], out = [], seen = new Set(full); for (let g = 0; g < 20; g++) { const nx = new Set(); for (const x of cells) for (let k = 0; k < this.chain.n[x]; k++) if (!seen.has(this.chain.to[x][k])) nx.add(this.chain.to[x][k]); if (!nx.size) break; cells = [...nx]; cells.forEach(x => seen.add(x)); const votes = []; for (const x of cells) for (let k = 0; k < this.hbro.n[x]; k++) votes.push(this.hbro.to[x][k]); const w = this.major(votes); if (w < 3) break; out.push(this.words[w]); } return { words: out.join(' '), index: [...full] }; }
  memoriesOf(w) { const seen = new Set(), out = []; for (let k = 0; k < this.cue.n[w * 3]; k++) { const c = this.cue.to[w * 3][k]; if (seen.has(c)) continue; const m = this.trace(c); m.index.forEach(x => seen.add(x)); if (m.words) out.push(m.words); } return out; }
  peek(tokens, question) { const keep = [this.ctx, this.act], ids = tokens.map(t => this.id.get(t)); if (ids.some(x => x === undefined)) return []; const c = [question ? OTHER : SELF, SELF, SELF]; for (const w of ids) { c.unshift(w); c.pop(); } const [w, ...rest] = c; this.ctx = [rest[0], rest[1], SELF]; const g = this.advance(w); while (!g.next().done); const e = this.expect(8).filter(x => !/[^a-z0-9]/.test(x.word)); this.settleSeq(); [this.ctx, this.act] = keep; return e; }
  settleSeq() { this.queue.length = 0; this.next.length = 0; }
  release(w) { return Math.pow(1 + this.heard[w], -0.4); }
  gainOf(w) { const n = this.heard[w] | 0; return n < 4096 ? GAIN[n] : 0.05; }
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
  /* the more words it knows, the closer a near miss has to be: "horses" may be read as horse, but "steal" is not seal */
  nearly(s, w, L) { const t = this.words[w]; if (s.startsWith(t) || t.startsWith(s)) return true; let f = 0; for (const c of L.keys()) { const k = this.read.at(c, w * 3); if (k >= 0) f += this.read.w[c][k]; } return f > 0.79; }
  *readWord(s, strict) {
    const { vis, wer, con } = this.R, L = Brain.letters(s), tally = new Map();
    this.phase = 'reading'; this.now = s;
    wer.epoch++; wer.wta = true; wer.cap = 3; this.open({ read: 1 });
    const limit = strict || s.length < 5 ? 3 : 5;          // an exact match fires on the second volley, a near miss needs a third
    let won = -1;
    for (let k = 0; k < limit && won < 0; k++) {
      if (k % 2 === 0) for (const c of L.keys()) this.fire(vis, c);
      this.step(); yield;
      for (const c of wer.fired) { const w = c / 3 | 0, n = (tally.get(w) || 0) + 1; tally.set(w, n); if (n >= 2 || wer.loss) won = w; }
    }
    if (won >= 0 && this.grown && !this.id.has(s) && !this.nearly(s, won, L)) won = -1;
    if (won < 0 && !this.id.has(s) && wer.loss < 1 && vis.loss < 1 && con.loss < 1) {     // nobody recognised it: recruit fresh cells
      won = this.words.length < this.W - (this.growth ? 0 : SLOTS) ? this.words.length : this.growth ? this.moreWords() : this.spare(); this.words[won] = s; this.id.set(s, won); this.fresh = won; (this.newborn || (this.newborn = [])).push(s);
      let sum = 0; for (const v of L.values()) sum += v;
      this.mod('noradrenaline', 24);
      this.burst('wer', this.group('wer', won));
      for (const [c, v] of L) for (const j of this.group('wer', won)) this.read.grow(c, j, v / sum * (0.997 + 0.006 * this.rng.next()));
      if (this.deep && s.endsWith('ies')) this.link(this.id.get(s.slice(0, -3) + 'y'), won); if (this.deep && s.endsWith('y')) this.link(this.id.get(s.slice(0, -1) + 'ies'), won);
      for (const suf of ['s', 'es', 'ing', 'y', 'er']) {
        if (s.endsWith(suf)) this.link(this.id.get(s.slice(0, -suf.length)), won);
        this.link(this.id.get(s + suf), won);
      }
      yield* this.run(2);
    }
    return won;
  }
  /* ---------- growing: new cells where they are needed ---------- */
  resize(name, n) {                              // a region gets more room; its old cells keep their place and their synapses
    const r = this.R[name], big = (a, fill) => { const b = new a.constructor(n); if (fill) b.fill(fill); b.set(a); return b; };
    r.V = big(r.V); r.tl = big(r.tl); r.ep = big(r.ep); r.last = big(r.last, -99); r.n = n; if (r.ni) r.ni = Math.round(n / 4);
    for (const T of this.T) if (T.pre === r) T.widen();
    let off = 0; for (const q of this.list) { q.base = off; off += q.n + q.ni; } this.N = off; this.raster.length = 0; this.shape = (this.shape || 0) + 1;
  }
  moreWords(add = 150) {                         // word cortex sprouts a new patch of word groups
    const w0 = this.W, n = this.W = w0 + add, big = a => { const b = new a.constructor(n * (a.length / w0)); b.set(a); return b; };
    for (const [name, k] of [['wer', 3], ['con', 3], ['pfc', 2], ['bro', 3]]) this.resize(name, n * k);
    for (const k of ['heard', 'known', 'held', 'alt', 'second', 'first', 'rate', 'itch']) this[k] = big(this[k]); this.age.con = big(this.age.con);
    this.S = this.S.map(big); this.C = this.C.map(big); this.X = this.X.map(big); this.A = big(this.A); this.wire(w0, n); this.sprouted.words += add;
    return this.words.length;
  }
  wire(from, to) {                               // each new word group is wired at birth, at random but always the same way
    for (let w = from; w < to; w++) {
      const g = mulberry(0x51ed27 + w * 7919), put = (a, n) => { const k = a.length / this.W; for (let i = w * k, e = i + k; i < e; i++) a[i] = g.next() * n; };
      for (const a of this.S) put(a, 5000); for (const a of this.C) put(a, 4000); for (const a of this.X) put(a, HUB);
      const set = new Set(); while (set.size < 290) set.add(g.next() * 800 | 0); this.A.set([...set], w * 290);
    }
  }
  moreMemory(add) {                              // hippocampal neurogenesis: fresh cells for new memories
    const n = this.H + add, big = (a, fill) => { const b = new a.constructor(n); if (fill) b.fill(fill); b.set(a); return b; }; this.H = n; this.resize('hip', n);
    for (const k of ['brT', 'brN', 'ap', 'eff', 'tag', 'used', 'mute', 'origin']) this[k] = big(this[k]); this.apEp = big(this.apEp, -1); this.free += add; this.sprouted.hip += add;
  }
  spare() {                                      // every word group is taken: give up the least used one that no memory needs
    let b = 3, m = 1e9; for (let w = 3; w < this.words.length; w++) if (!this.cue.n[w * 3] && !this.said.n[w * 3] && this.heard[w] < m) { m = this.heard[w]; b = w; }
    for (const T of this.T) for (let i = 0; i < 3; i++) { if (T.pre.name === 'con') T.clearPre(b * 3 + i); if (/^(con|wer|bro)$/.test(T.post.name)) T.clearPost(b * 3 + i); }
    this.id.delete(this.words[b]); this.heard[b] = 0; this.first[b] = 0; return b;
  }
  link(a, b) { if (!(a > 2) || !(b > 2)) return; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { this.kin.add(a * 3 + i, b * 3 + j, 1, 1); this.kin.add(b * 3 + i, a * 3 + j, 1, 1); } }

  /* ---------- prediction: what usually comes next ---------- */
  *advance(w, fine = true) {                     // move the word window on; coincidence cells find the current run
    this.ctx = [w, this.ctx[0], this.ctx[1]];
    if (w < 3) this.about = -1; else if (this.gist.on && !this.common(w) && this.senseOf(w).length && (this.about < 0 || this.fan(w) <= this.fan(this.about))) this.about = w;   // attention settles on the most telling word so far
    yield* this.window(fine);
  }
  *window(fine) {
    const { con, seq, cer } = this.R; seq.epoch++; cer.epoch++; seq.fired.length = 0; cer.fired.length = 0;
    this.open({});
    for (let d = 0; d < 3; d++) {
      const x = this.ctx[d];
      for (let i = 0; i < 3; i++) {
        if (!this.alive(con, x * 3 + i)) continue;
        if (d < 2 && seq.loss < 1) for (let k = x * 225 + i * 75, e = k + 75; k < e; k++) this.excite(seq, this.S[d][k], 1);
        if (fine && cer.loss < 1) for (let k = x * 459 + i * 153, e = k + 153; k < e; k++) this.excite(cer, this.C[d][k], 1);
      }
    }
    // these arrive as one volley; the step below lets cells that got enough coincident input fire
    this.nursery(fine);
    for (const r of [seq, cer]) { r.cap = 40; r.touched = [...new Set(r.touched)]; this.resolve(r); }
    this.act = { seq: seq.fired.slice(), cer: cer.fired.slice(), ang: fine ? this.kinds() : [] };
    if (this.rasterOn) for (let i = 0; i < 4; i++) { this.sig('con', 'seq'); this.sig('con', 'cer'); }
    this.step(); yield; this.step(); yield;
  }
  /* the few concept cells that say most about what kind of thing a word is */
  senseOf(w) {
    let a = this.sense.get(w); if (a) return a; a = []; const M = this.mean;
    for (let q = 0; q < 3; q++) for (let k = 0; k < M.n[w * 3 + q]; k++) a.push([M.to[w * 3 + q][k], M.w[w * 3 + q][k]]);
    a = a.sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, SENSE).map(x => x[0]); this.sense.set(w, a); return a;
  }
  kinds() {                                      // each cell here is lit by one concept cell together with the last two words
    if (this.about < 0 || this.R.ang.loss >= 1 || this.R.hub.loss >= 1) return [];
    const me = this.about, a = this.ctx[0] === me ? 1 : this.ctx[0], b = this.ctx[1] === me ? 1 : this.ctx[1], k = Math.imul(a, 0x9E3779B1) ^ Math.imul(b + 7, 0x85EBCA77);
    const out = []; for (const h of this.senseOf(me)) { let x = Math.imul(k ^ (h + 1), 0xC2B2AE3D); x ^= x >>> 15; const c = (x >>> 0) % ANG; if (this.alive(this.R.ang, c)) { out.push(c); this.fire(this.R.ang, c); } } this.traffic += out.length * 3;
    return out;
  }
  /* newborn cells answer only to the run of words they were born to */
  nursery(fine) {
    const [a, b, c] = this.ctx, { con, seq, cer } = this.R, up = (r, at, n) => { if (at !== undefined && this.alive(con, a * 3)) for (let i = 0; i < BUD; i++) this.excite(r, at + i, n); };
    if (seq.loss < 1) up(seq, this.born.seq.get(a * 65536 + b), 2); if (fine && cer.loss < 1) up(cer, this.born.cer.get((a * 65536 + b) * 65536 + c), 3);
  }
  /* cortex grows where it keeps being surprised: the cells in charge are shared by too many other runs of words, so this run gets cells of its own */
  sprout() {
    const [a, b, c] = this.ctx;
    for (const [name, key, T] of [['seq', a * 65536 + b, this.tri], ['cer', (a * 65536 + b) * 65536 + c, this.quad]]) {
      const act = this.act[name], r = this.R[name]; if (r.loss >= 1 || !act.length || this.born[name].has(key)) continue;
      let n = 0; for (const i of act) n += T.n[i] / 3; if (n / act.length < this.P.packed) continue;                     // not crowded: practice will do
      if (this.sprouted[name] + BUD > this.room[name]) { this.room[name] += 1000; this.resize(name, r.n + 1000); const g = new Float32Array(r.n); g.set(this.age[name]); this.age[name] = g; }
      const at = (name === 'seq' ? 5000 : 4000) + this.sprouted[name]; this.sprouted[name] += BUD; this.born[name].set(key, at); this.act[name] = act.concat(Array.from({ length: BUD }, (_, i) => at + i));
    }
  }
  adolescence() { this.link(this.id.get('has'), this.id.get('have')); this.grown = this.wonder = this.gist.on = true; }                  // the late-maturing parts come on line
  maturity() { if (!this.grown) this.adolescence(); this.deep = true; }
  /* how surprising was this word? 0 = fully expected, 1 = never crossed its mind */
  surprise(w) { let p = 0, all = 0.1; this.voices((x, v) => { all += v; if (x === w) p += v; }); return 1 - p / all; }
  /* everything the next-word synapses are saying right now. Cells born to this very run of words speak louder than ones that share it */
  voices(f) {
    const add = (T, pre, g) => { for (const i of pre) { const to = T.to[i], v = T.w[i]; for (let k = T.n[i] - 1; k >= 0; k--) if (to[k] % 3 === 0) f(to[k] / 3, g * v[k] / pre.length); } };
    for (const [T, name, g, n0] of [[this.tri, 'seq', 0.45, 5000], [this.quad, 'cer', 0.4, 4000]]) { const act = this.act[name], own = act.filter(c => c >= n0); if (own.length) { add(T, own, g * 0.85); add(T, act.filter(c => c < n0), g * 0.15); } else add(T, act, g * (this.gist.on ? this.P.crowdVoice : 1)); }
    add(this.bi, this.group('con', this.ctx[0]), 0.15); if (this.act.ang) add(this.gist, this.act.ang, this.P.kind * (this.act.cer.some(c => c >= 4000) ? 0.25 : 1));
  }
  learnNext(w, eta) {                            // cells that just fired strengthen onto the word that really came, and weaken elsewhere
    if (eta <= 0 || w < 0) return;
    if (this.grown) { const u = this.surprise(w); this.shock += u; this.shocks++; if (this.phase !== 'asleep') for (const x of [w, this.ctx[0]]) if (x > 2) this.itch[x] = Math.min(9, this.itch[x] * 0.97 + u * 0.5); if (this.wonder) eta *= this.P.calm + (this.P.alarm - this.P.calm) * u; if (this.wonder && this.phase === 'asleep' && u > this.P.stun && this.growth) this.sprout(); }
    const f = (T, pre, e, age) => {
      if (T.post.loss >= 1) return;
      for (const i of pre) {
        const p = T.to[i], v = T.w[i], x = Math.max(0.012, e / (1 + 0.35 * age[i])); age[i] += Math.min(1, e * 4);
        for (let k = T.n[i] - 1; k >= 0; k--) { v[k] *= 1 - x; if (v[k] < 0.0016) T.drop(i, k); }
        for (let j = 0; j < 3; j++) T.add(i, w * 3 + j, x, 1);
      }
    };
    f(this.tri, this.act.seq, eta, this.age.seq); f(this.quad, this.act.cer, Math.min(0.6, eta * 1.5), this.age.cer); f(this.bi, this.group('con', this.ctx[0]), eta * 0.4, this.age.con);
    if (this.gist.on && this.act.ang && w !== END) f(this.gist, this.act.ang, eta, this.age.ang);
  }
  expect(n = 5) {                                // read out the odds the next-word synapses currently hold
    const p = new Map(); this.voices((w, v) => p.set(w, (p.get(w) || 0) + v));
    let s = 0; for (const v of p.values()) s += v;
    return [...p].sort((a, b) => b[1] - a[1]).slice(0, n).map(([w, v]) => ({ word: this.words[w], p: s ? v / s : 0 }));
  }

  /* ---------- listening to a sentence ---------- */
  *hear(tokens, o = {}) {
    const { con } = this.R, ids = [], eta = o.eta || 0;
    this.prevHold = this.hold; this.hold = []; this.fresh = -1; this.newborn = []; this.qpairs = [];
    this.ctx = [SELF, SELF, SELF];
    const fine = !o.question; yield* this.advance(o.question ? OTHER : SELF, fine);
    for (const s of tokens) {
      const w = yield* this.readWord(s, !o.question || o.strict);
      if (w < 0) { ids.push(-1); continue; }
      if (o.question) { if (!ids.length) this.first[w]++; else if (ids.length === 1) this.second[w]++; } ids.push(w); this.heard[w]++;
      this.burst('con', this.group('con', w)); if (this.rasterOn) for (let i = 0; i < 6; i++) { this.sig('wer', 'con'); this.sig('con', 'pfc'); }
      if (this.R.pfc.loss < 1) { this.burst('pfc', this.group('pfc', w)); if (this.alive(this.R.pfc, w * 2) && !this.hold.includes(w)) this.hold.push(w); }
      this.learnNext(w, eta);
      yield* this.advance(w, fine);
      this.qpairs.push(this.act.seq);
      if (o.onWord) o.onWord(s, w);
    }
    if (o.question) { const t = this.turned(ids); if (t && t[0] > 2) this.qpairs.push(this.pairCells(t[1], t[0])); }
    this.learnNext(END, eta);
    if (eta > 0 || o.bond) this.bond(ids.filter(x => x > 2), o.bond || 0.06);
    if (!o.question && eta > 0) yield* this.liken(ids);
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

  /* ---------- shared concepts: words used alike come to light the same hub cells ---------- */
  *liken(ids, around = [], only = null, fast = 1) {
    const { hub } = this.R; if (hub.loss >= 1) return;
    this.open({}); hub.thr = 0.01; hub.cap = KHUB;
    for (let i = 0; i < ids.length; i++) {
      const w = ids[i]; if (w < 3 || (only && !only.includes(w))) continue;
      hub.epoch++; hub.fired.length = 0; hub.touched.length = 0;
      const push = (c, d, g) => {                // by the neighbour itself, and by what the neighbour is like
        for (let k = c * 48, e = k + 48; k < e; k++) this.excite(hub, this.X[d][k], g);
        for (let q = 0; q < 3; q++) { const p = c * 3 + q; for (let k = 0; k < this.mean.n[p]; k++) if (this.mean.w[p][k] > 0.12) this.excite(hub, (this.mean.to[p][k] + 700 * (d + 1)) % HUB, g * this.P.second * this.mean.w[p][k]); }
      };
      for (let j = 0; j < ids.length; j++) if (j !== i && ids[j] > 2) push(ids[j], Math.abs(i - j) === 1 ? (j < i ? 0 : 1) : (j < i ? 2 : 3), Math.pow(Math.abs(i - j), -this.P.far) * Math.pow(1 + this.cue.n[ids[j] * 3] / 4, -this.P.rx));
      for (const c of around) push(c, 2, this.P.topic);
      hub.touched = [...new Set(hub.touched)]; for (const c of hub.touched) hub.last[c] = -99; this.resolve(hub);
      this.sense.delete(w); const e = Math.max(this.P.slow * fast, 1 / ++this.known[w]), M = this.mean, B = this.alike;
      for (let q = 0; q < 3; q++) { const p = w * 3 + q; for (let k = M.n[p] - 1; k >= 0; k--) { const h = M.to[p][k], v = M.w[p][k] *= 1 - e, z = B.at(h, p); if (v < 0.03) { M.drop(p, k); if (z >= 0) B.drop(h, z); } else if (z >= 0) B.w[h][z] = v; } }
      for (const h of hub.fired) { const p = w * 3 + h % 3; M.add(p, h, e, 1); const v = M.w[p][M.at(p, h)], z = B.at(h, p); if (z < 0) B.grow(h, p, v); else B.w[h][z] = v; }
      this.step(); yield;
    }
    hub.thr = 1; hub.cap = 1e9;
  }
  *resembles(w, not, n = 3) {                    // light a word's concept cells and see which other words light up with it
    const { hub, con } = this.R, sum = new Map(), self = []; if (hub.loss >= 1 || con.loss >= 1) return [];
    this.phase = 'comparing'; this.open({});
    this.burst('con', this.group('con', w)); this.step(); yield;
    const lit = []; for (const p of this.group('con', w)) for (let k = 0; k < this.mean.n[p]; k++) { const h = this.mean.to[p][k]; if (this.alive(hub, h)) lit.push([h, this.mean.w[p][k]]); }
    lit.sort((a, b) => b[1] - a[1]); lit.length = Math.min(lit.length, this.P.lit | 0);
    for (const [h] of lit) this.fire(hub, h); if (this.rasterOn) for (let i = 0; i < 6; i++) { this.sig('con', 'hub'); this.sig('hub', 'con'); }
    // a concept cell shared by nearly every word says little, so its signal is weaker; effects saturate (square root)
    for (const [h, g] of lit) { const share = 1 / (1 + this.alike.n[h]); for (let k = 0; k < this.alike.n[h]; k++) { const v = this.alike.to[h][k] / 3 | 0; this.traffic++; sum.set(v, (sum.get(v) || 0) + Math.sqrt(g * this.alike.w[h][k]) * share); } }
    const size = v => { let q = 0; for (let i = 0; i < 3; i++) for (let k = 0; k < this.mean.n[v * 3 + i]; k++) q += this.mean.w[v * 3 + i][k] / (1 + this.alike.n[this.mean.to[v * 3 + i][k]]); return Math.sqrt(q) || 1; };
    this.step(); yield; this.step(); yield;
    if (this.grown && sum.size > 90) { const top = [...sum].filter(([v]) => v !== w && v > 2 && !not.includes(v)).sort((a, b) => b[1] - a[1]).slice(0, 90); sum.clear(); for (const [v, x] of top) sum.set(v, x); }
    const me = size(w); return [...sum].filter(([v]) => v !== w && v > 2 && !not.includes(v)).map(([v, x]) => [v, x / me / size(v)]).sort((a, b) => b[1] - a[1]).slice(0, n);
  }

  /* ---------- hippocampus: store in one go ---------- */
  recruit(n) {                                   // the most excitable cells win: unused first, then the oldest and least needed
    const out = [], hip = this.R.hip; if (this.growth && this.free < this.H * (this.grown ? 0.2 : 0.12)) this.moreMemory(Math.ceil(this.H * 0.15 / 300) * 300);
    while (out.length < n) {
      let best = -1, score = 1e18;
      for (let k = 0; k < 28; k++) { const c = this.rng.next() * hip.n | 0; if (out.includes(c)) continue; const s = this.used[c] === 0 ? this.rng.next() - 1 : this.used[c] + this.tag[c] * 1e6; if (s < score) { score = s; best = c; } }
      if (this.used[best] && this.grown && this.growth && this.free > 50) continue;        // no need to overwrite anything while there are fresh cells
      if (!this.used[best]) this.free--; else for (const T of this.T) { if (T.pre === hip) T.clearPre(best); if (T.post === hip) T.clearPost(best); }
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
      if (w !== END && !seen.has(w)) for (const i of this.group('con', w)) for (const b of index) (o.asked ? this.query : this.cue).add(i, b, fan / 3, 2);
      seen.add(w); before = cells;
      yield* this.advance(w);
      if (w !== END && !o.asked) this.pin(index, fan);
      yield* this.run(2);
    }
    if (o.ctx) for (const w of new Set(o.ctx)) if (w >= 0) for (const i of this.group('con', w)) for (const b of index) this.said.add(i, b, (o.bondTo || 0.75) * fan / 3, 30);
    if (o.ctxPairs) { const s = this.runCells(o.ctx); for (const c of s) for (const b of index) this.retort.add(c, b, 1 / Math.max(3, s.length), 1); }
    if (o.mood !== undefined) for (let i = 0; i < 30; i++) for (const b of index) this.mcue.add(o.mood * 30 + i, b, 0.03, 1);
    for (const c of index) { this.tag[c] = o.tag || 1; this.origin[c] = o.from || 0; }
    if (o.quiet) for (const c of index) this.mute[c] = this.t + o.quiet;
    if (!o.asked) this.memories++; if (this.deep && this.noteFacts && !o.asked) this.noteFacts(ids);      // and what it says about things becomes part of what those things are
    return { index, cells: all.length, synapses: this.synapses() - grown };
  }
  pin(index, fan) {                              // the cells for this pair of words get tied to the memory; cells of its own do it better than shared ones
    const own = this.act.seq.filter(c => c >= 5000), s = own.length ? own : this.act.seq;
    s.forEach((c, k) => { if (k % 2 === 0) for (const b of index) this.pcue.add(c, b, 1.6 * fan / Math.max(4, s.length), 1); });
  }
  synapses() { let s = 0; for (const T of this.T) s += T.size; return s; }

  /* ---------- hippocampus: remember from a hint ---------- */
  *recall(ids, o = {}) {
    const { con, hip, amy } = this.R;
    this.phase = 'remembering'; const P = this.P; this.open({ assoc: o.shared ? P.share : P.assoc, hint: o.shared ? P.hint * P.lean : P.hint, kin: P.kin, cue: 1, said: P.said, pcue: P.pcue, retort: P.retort, mcue: P.mood });
    con.wta = false; con.cap = 90; con.epoch++; hip.wta = true; hip.gain = true; hip.cap = 4; hip.epoch++;
    this.rate.fill(0);
    // words that keep opening questions (what, where, tell) steer the search but are not searched for
    const hold = ids.filter((w, i) => w > 2 && this.hold.includes(w)), ask = o.ask && ids.length > 2 && this.first[ids[0]] > 4, lead = ask ? [ids[0], ids.length > 3 && this.second[ids[1]] > 12 ? ids[1] : -1] : [], T = 72, moodPool = this.feeling();
    this.held.fill(0); let topic = false; for (const w of hold) if (!lead.includes(w)) { this.held[w] = 1; if (!topic && !this.common(w)) { topic = true; this.held[w] = 1 + P.first; } }   // what is mentioned first is usually what it is about
    let phrase = o.phrase ? this.runCells(ids) : []; if (phrase.filter(c => this.retort.n[c]).length < Math.max(2, phrase.length * 0.6)) phrase = [];   // only a phrase heard before, not a cell or two in common
    this.alt.fill(0); if (o.alt) for (const [w, g] of o.alt) this.alt[w] = g;
    let index = null, k = 0;
    for (; k < T && !index; k++) {
      if (k % 3 === 0) {
        for (const w of hold) { this.burst('pfc', this.group('pfc', w)); if (!lead.includes(w) && con.loss < 1) { this.burst('con', this.group('con', w)); this.rate[w]++; } }
        this.vol = 0; for (const c of phrase) this.fire(this.R.cer, c); for (const s of this.qpairs) { this.vol = Math.max(this.vol, s.length); for (const c of s) this.fire(this.R.seq, c); }
        if (moodPool >= 0) for (let i = 0; i < 30; i++) this.fire(amy, moodPool * 30 + i);
      }
      hip.thr = this.P.thr * (1 - 0.95 * k / T);                 // a slow general wake-up brings weaker memories within reach
      this.step(); yield;
      for (const c of con.fired) this.rate[c / 3 | 0] += 1 / 3;
      if (hip.fired.length) index = hip.fired.slice();
    }
    hip.thr = 4; hip.wta = false; hip.gain = false; hip.cap = 1e9;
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

  akin(a, b) { for (let j = 0; j < this.kin.n[a * 3]; j++) if ((this.kin.to[a * 3][j] / 3 | 0) === b) return true; return false; }
  stranger(ids) { const k = this.kin; for (const w of ids.length > 2 ? ids.slice(1) : ids) if (w > 2 && this.heard[w] < 40 && !this.cue.n[w * 3] && !this.said.n[w * 3] && !Array.from({ length: k.n[w * 3] }, (_, i) => k.to[w * 3][i]).some(c => this.cue.n[c])) return w; return -1; }   // a word with no memories attached

  /* ---------- curiosity: noticing gaps ---------- */
  *askedAbout(w, n = 4) {                        // questions it has heard about a thing (kept apart from facts: they hang on synapses of their own)
    const { hip } = this.R, got = [], T = this.query, seen = new Set(); if (hip.loss >= 1) return got;
    for (let k = 0; k < T.n[w * 3] && got.length < n; k++) {
      const c = T.to[w * 3][k]; if (seen.has(c)) continue; this.traffic++;
      const first = yield* this.complete([c]); this.indexFull.forEach(x => seen.add(x)); const q = yield* this.ripple(first); if (q.length > 1) got.push(q);
    }
    return got;
  }
  /* what could be asked about this, going by what has been asked about things like it? */
  *analogies(x) {
    const out = new Map(), near = yield* this.resembles(x, [x], 6);
    for (const [y, sim] of near) if (sim > this.P.kindred) for (const q of yield* this.askedAbout(y, 5)) { if (q.some((w, i) => i && w !== y && this.weightOf(w) > this.weightOf(y))) continue; const t = q.map(w => w === y ? x : w), key = t.join(); if (!out.has(key)) out.set(key, { q: t, frame: q.map(w => w === y ? '_' : w).join(), like: y, sim }); }
    return [...out.values()];
  }
  *noteQuestion(ids) {                           // a question it could not have come up with itself is worth keeping
    if (ids.includes(-1)) return false; let x = -1, n = 1e9; for (const w of ids) if (w > 2 && this.cue.n[w * 3] && !this.common(w) && this.fan(w) < n) { n = this.fan(w); x = w; } if (x < 0) return false;
    const key = ids.join(); for (const q of yield* this.askedAbout(x, 9)) if (q.join() === key) return false;
    for (const a of yield* this.analogies(x)) if (a.q.join() === key) return false;
    yield* this.encode(ids, { tag: -1, asked: true }); return true;
  }
  /* pick something that keeps coming up and that it knows little about, and put a question together. Returns the words of the question */
  *wonderAbout(tries = 14, topic = -1) {
    let best = null; const N = this.words.length;
    for (let k = 0; k < (topic > 0 ? 1 : tries) || (!best && k < 50 && topic < 0); k++) {
      let x = topic, v = 0; if (x < 0) for (let j = 0; j < 30; j++) { const w = 3 + (this.rng.next() * (N - 3) | 0); if (!this.cue.n[w * 3] || this.common(w)) continue; const u = this.itch[w] * this.rng.next(); if (u > v) { v = u; x = w; } }
      if (x < 0) continue;
      for (const a of yield* this.analogies(x)) {
        const key = a.q.join(); if (this.asked.has(key)) continue;
        const worth = Math.sqrt(this.itch[x]) * a.sim * this.hunch(a.frame, x) ** this.P.prudence * (0.7 + 0.6 * this.rng.next());
        if (!best || worth > best.worth) { this.mute.fill(0); if (yield* this.sure(a.q, x)) { this.asked.add(key); continue; } best = { ...a, about: x, worth, key }; }
      }
    }
    if (best) this.asked.add(best.key); return best;
  }
  /* it asked, and someone answered with a word or two. What would the whole sentence be? Say it the way it is said of the thing it was thinking of */
  *phrase(a, reply) {
    const qy = a.q.map(w => w === a.about ? a.like : w), has = (m, w) => m.includes(w) || m.some(x => this.akin(x, w)); this.mute.fill(0);
    this.hold = [...new Set(qy.filter(w => w > 2))]; this.qpairs = qy.map((w, i) => this.pairCells(w, i ? qy[i - 1] : OTHER));
    let m = null; for (let k = 0; k < 5; k++) { const x = yield* this.recall(qy, { ask: true }); if (!x || !x.words.length) break; if (x.words.includes(a.like) && this.fit(qy, x) > 0.86 && !this.missed) { m = x; break; } this.rest(x); } this.mute.fill(0); if (!m) return null;
    const w = m.words, open = w.map(x => !qy.includes(x) && !qy.some(y => this.akin(x, y)) && !this.common(x)); let e = open.lastIndexOf(true); if (e < 0) return null; let b = e; while (b > 0 && open[b - 1]) b--;
    return [...w.slice(0, b), ...reply, ...w.slice(e + 1)].map(x => x === a.like ? a.about : x);
  }
  *sure(q, x) {                                  // does it already know, or can it work it out?
    const set = () => { this.hold = [...new Set(q.filter(w => w > 2))]; this.qpairs = q.map((w, i) => this.pairCells(w, i ? q[i - 1] : OTHER)); }; set(); let yes = false, first = null;
    for (let k = 0; k < 4 && !yes; k++) { const m = yield* this.recall(q, { ask: true }); if (!k) first = m; if (!m || !m.words.includes(x)) break; yes = this.fit(q, m) > 0.86 && !this.missed; this.rest(m); }
    this.mute.fill(0); if (!yes && first && first.words.length) { set(); const p = yield* this.ponder(q, first); yes = p.a < 3 && p.chain.length > 0 && !p.ev.miss && p.ev.fit > 0.86; this.mute.fill(0); }
    return yes;
  }
  /* a hunch about whether this kind of question has an answer for this kind of thing, read from the concept cells of the thing */
  opener(frame) { return frame.split(',')[0]; }                                      // a sort of question never tried is judged by how others that open the same way went
  hunch(frame, x) { const f = this.frames.get(frame) || this.frames.get(this.opener(frame)); if (!f) return 0.5; let v = f.b; const S = this.senseOf(x); for (const h of S) v += (f.w[h] || 0) / S.length; return Math.max(0.02, Math.min(1, v)); }
  satisfied(a, answered) {                       // finding out feels good; asking in vain does not. Either way the hunch gets better
    this.itch[a.about] *= answered ? 0.7 : 0.4; const d = (answered ? 1 : 0) - this.hunch(a.frame, a.about); this.mod('dopamine', d > 0 ? 6 + d * 26 | 0 : 2);
    for (const k of [this.opener(a.frame), a.frame]) {
      let f = this.frames.get(k); if (!f) { const o = this.frames.get(this.opener(a.frame)); f = o ? { b: o.b, w: { ...o.w } } : { b: 0.5, w: {} }; this.frames.set(k, f); }
      f.b = +(f.b + 0.12 * d).toFixed(3); for (const h of this.senseOf(a.about)) f.w[h] = +((f.w[h] || 0) + 0.6 * d).toFixed(3);
    }
  }

  /* ---------- does this memory answer the question? ---------- */
  fan(w) { let n = this.cue.n[w * 3]; for (let j = 0; j < this.kin.n[w * 3]; j++) n = Math.max(n, this.cue.n[this.kin.to[w * 3][j]]); return n; }   // memories a word takes part in, counting live and lives as one
  weightOf(w) {                                  // how telling a word is: few memories = telling; heard all the time but in no memory = grammar
    if (w < 0) return 1; if (this.deep && GLUE.test(this.words[w])) return 0.1;
    const n = this.fan(w); if (this.grown && this.heard[w] > 40 && n / 4 < this.heard[w] * 0.01 && !(this.deep && this.solid && this.solid(w))) return 0.1;     // heard constantly, yet in hardly any memory: it only glues sentences together
    return n ? Math.pow(1 + n / 4 / this.crowd(), -0.35) : this.heard[w] > 40 ? 0.1 : 1;
  }
  fit(ids, mem) {
    const m = new Set(mem.words); let have = 0, all = 0; this.missed = false;
    ids.forEach((w, k) => {
      if (k === 0 && ids.length > 1) return;
      const r = this.weightOf(w); all += r;
      if (w >= 0) { if (m.has(w)) { have += r; return; } for (let j = 0; j < this.kin.n[w * 3]; j++) if (m.has(this.kin.to[w * 3][j] / 3 | 0)) { have += r; return; } }
      if (r > 0.17) this.missed = true;
    });
    return all ? have / all : 0;
  }
  /* homeostasis: what counts as "many memories" keeps pace with how many there are altogether */
  crowd() { return this.growth && this.grown ? Math.max(1, (this.H - this.free) / 9000) : 1; }
  common(w) { return w > 2 && (this.cue.n[w * 3] > 84 * this.crowd() || (!this.cue.n[w * 3] && this.heard[w] > 20)); }
  *evaluate(ids, mem, step = 0, goal = ids, numb = false) {
    const f = mem ? this.fit(ids, mem) : 0, miss = mem && this.missed ? 5 : 0, lvl = !mem ? 0 : f < 0.3 ? 1 : f < 0.62 ? 2 : f < 0.86 ? 3 : 4, words = mem ? mem.words.map(w => this.words[w]) : [];
    const neg = words.some(w => /^(not|never|no)$/.test(w)) ? 1 : 0, kind = words.some((w, i) => /^an?$/.test(w) && /^(is|am|are)$/.test(words[i - 1])) ? 2 : 0;
    const t = this.turned(ids), order = mem && t && !(this.deep && !/^(is|are|am|a|an|the)$/.test(this.words[ids[ids.length - 2]])) && !mem.words.some((w, i) => w === t[0] && mem.words[i + 1] === t[1]) ? 4 : this.deep && mem && !t && this.backwards(ids, mem) ? 4 : 0;
    // the feeling that something it knows connects the two, before it can say what
    let felt = null; if (this.deep && miss && !numb) felt = (this.connects(ids, mem) || {}).l || null;
    const { acc } = this.R; acc.epoch++; acc.fired.length = 0; acc.touched.length = 0; this.open({});
    // prefrontal cortex still holds the question as it was first asked: does this memory bear on that?
    let aim = -1; for (const w of goal) if (w > 2 && !(this.common(w) && !this.kin.n[w * 3])) aim = w;
    const bears = !mem ? 0 : aim < 0 ? 1 : mem.words.includes(aim) || mem.words.some(x => this.akin(x, aim)) ? 2 : 1;
    // six kinds of evidence meet here: opening word, second word, fit, the look of the memory, how the thinking is going, and the original aim
    const second = ids.slice(1).find(w => w >= 0 && !/^(a|an|the)$/.test(this.words[w])), kindQ = /^an?$/.test(this.words[ids[ids.length - 2]] || '') ? this.id.get('a') : SELF;
    const opener = this.first[ids[0]] > 4 ? ids[0] : this.id.get('what') ?? SELF;      // an unfamiliar question word is taken as "what"
    const sets = [opener, this.common(second) ? second : kindQ, W - 1 - lvl - miss, W - 10 - neg - kind - order - (mem && this.subject(ids, mem) >= 0 ? 0 : 8), (felt ? -1 : step === 5 ? W - 41 - (this.stranger(ids) >= 0 ? 1 : 0) : W - 28 - step - (this.stranger(ids) >= 0 ? 5 : 0)), felt ? (order && !t ? -3 : -2) : this.deep && order && !t ? -4 : W - 38 - bears];
    for (const d of [0, 1]) if (sets[d] >= W - SLOTS) sets[d] += SLOTS;                          // rows below W hold the other kinds of evidence
    if (felt) { sets[0] = -5; sets[1] = -6; }     // when something feels connected, how the question was worded no longer matters
    else if (this.deep) {                        // otherwise: does this memory say just what was asked, nothing missing and the right way round? And was it a yes-or-no question?
      sets[4] = this.stranger(ids) >= 0 ? -11 : mem && !miss && lvl > 2 && !order && !neg ? -7 : -10;
      if (/^(is|are|am|was|does|do|did|can|has|have)$/.test(this.words[ids[0]] || '')) { sets[0] = -8; sets[1] = -9; }
    }
    sets.forEach((s, d) => { const A = s < 0 ? this.B : this.A, i = s < 0 ? -s : s; for (let k = i * 290, e = k + 290; k < e; k++) this.excite(acc, (A[k] + d * 131) % 800, 1); });      // late evidence has wiring of its own
    acc.touched = [...new Set(acc.touched)]; for (const c of acc.touched) acc.last[c] = -99; this.resolve(acc);
    const cells = acc.fired.slice(); if (this.rasterOn) for (let i = 0; i < 5; i++) { this.sig('pfc', 'acc'); this.sig('hip', 'acc'); } this.step(); yield;
    // conflict: the best memory does not settle the question. That is only an urge to think; it says nothing about how
    const vague = !(this.deep && !/^(is|are|am|a|an|the)$/.test(this.words[ids[ids.length - 2]])) && this.turned(ids) && ids.length <= 4 && this.words[ids[0]] === 'what' && !kind && mem && mem.words.includes(this.subject(ids, mem));
    const urge = felt ? 1 : this.deep ? (miss || (step === 0 && (vague || this.stranger(ids) >= 0)) ? this.P.urge : 0) : miss && (kind || step === 5) ? (step ? 1 : this.P.urge) : step === 0 && (miss || vague || this.stranger(ids) >= 0) ? this.P.urge : 0;
    // what kind of stuck is this? (used only to judge whether a trick keeps working in the same kind of situation)
    const kindOf = [miss ? 1 : 0, kind ? 1 : 0, order ? 1 : 0, this.stranger(ids) >= 0 ? 1 : 0, mem && this.subject(ids, mem) >= 0 ? 1 : 0].join('') + (felt ? 'L' : '');
    return { cells, fit: f, lvl, neg, miss, order, urge, kindOf, felt: !!felt };
  }
  /* the question names two things in one order, the memory in the other */
  backwards(ids, mem) { const w = ids.slice(1).filter(x => x > 2 && !this.common(x) && mem.words.includes(x)); return w.length > 1 && mem.words.indexOf(w[0]) > mem.words.indexOf(w[w.length - 1]); }
  /* "what is a lion" expects "a lion is ...": the order a statement would have */
  turned(ids) { const is = ids.length > 2 && ids[0] !== ids[1] ? ids.findIndex((w, i) => i > 0 && /^(is|are|am)$/.test(this.words[w])) : -1; return is > 0 && is < ids.length - 1 ? [ids[ids.length - 1], ids[is]] : null; }
  drives(ev) { const d = new Float32Array(POOLS); for (const c of ev.cells) for (let k = 0; k < this.go.n[c]; k++) { const j = this.go.to[c][k]; d[j / 24 | 0] += this.go.w[c][k] * (j % 24 < 12 ? 1 : -1) / 12; } return d; }
  *choose(ev, explore = 0, not = () => false) {  // striatum: each action's go cells race, no-go cells hold back
    this.phase = 'deciding';
    const { str, acc } = this.R, n = ACTIONS.length + this.moves.length;
    this.open({ go: 1 }); str.thr = 9; str.epoch++;
    for (const c of ev.cells) { acc.last[c] = -99; this.fire(acc, c); }
    const all = this.drives(ev), score = Array.from({ length: n }, (_, a) => all[a] + (a === 0 ? 0.01 : 0) + (a > 4 && acc.loss < 1 ? ev.urge : 0) + (explore ? explore * (this.rng.next() - 0.5) : 0));
    for (let b = 0; b < 8; b++) { this.step(); yield; }
    if (str.loss >= 1) for (let a = 0; a < n; a++) score[a] = this.rng.next();
    else if (str.loss) for (let a = 0; a < n; a++) score[a] += (this.rng.next() - 0.5) * str.loss * 2;
    for (let a = 0; a < n; a++) if (not(a) || (a > 5 && !this.moves[a - 6]) || (this.deep && a > 4 && !ev.urge)) score[a] = -9;      // nothing left open, nothing to think about
    let a = score.indexOf(Math.max(...score));
    if (explore && this.rng.next() < explore * 0.3) { const g = a; do a = this.rng.next() * n | 0; while (not(a) || (a > 5 && !this.moves[a - 6]) || (this.deep && a > 4 && !ev.urge)); ev.wild = a !== g; }   // while learning, sometimes just try something
    for (let i = 0; i < 12; i++) this.fire(str, a * 24 + i);
    this.step(); yield;
    return a;
  }
  loops(m) { return [m.from >= 0 ? FROM + m.from : -1, m.to === 4 ? LINK : m.to >= 0 ? TO + m.to : -1, EDIT + m.edit].filter(p => p >= 0); }
  improvise(ev, bold) {                          // three small loops each pick a part; boldness is how often they pick at random
    const known = [...this.tries].filter(([k, t]) => k.endsWith(ev.kindOf) && t.w > 0.9);
    if (known.length && this.rng.next() < bold * 0.7) { let best = null, v = -1; for (const [k, t] of known) { const x = (t.w + 1) / (t.n + 2) + 0.3 * this.rng.next(); if (x > v) { v = x; best = k; } } const [f, t, e] = best.split(',').map(Number); return { from: f, to: t, edit: e }; }   // what worked last time it was stuck like this
    const all = this.drives(ev), pick = (o, n) => { if (this.rng.next() < bold) return this.rng.next() * n | 0; let b = 0, m = -9; for (let i = 0; i < n; i++) { const v = all[o === TO && i === 4 ? LINK : o + i] + 0.15 * this.rng.next(); if (v > m) { m = v; b = i; } } return b; };
    const m = { from: pick(FROM, 5), to: pick(TO, this.deep ? 5 : 4), edit: pick(EDIT, this.grown ? 4 : 3) }; if (m.edit === 1 || m.edit === 3) m.to = -1; if (m.edit === 3) m.from = -1;
    for (const p of this.loops(m)) for (let i = 0; i < 12; i++) this.fire(this.R.str, p * 24 + i);
    return m;
  }

  /* ---------- thinking: ask the question again with one word swapped ---------- */
  subject(ids, mem) {                            // the most telling word of the question (that this memory is about)
    let best = -1, n = 1e9; ids.forEach((w, i) => { if (w > 2 && i > 0 && !(this.deep && GLUE.test(this.words[w])) && (!mem || mem.words.includes(w)) && !this.common(w)) { const c = this.cue.n[w * 3] || 1e6; if (c < n || (c === n && best < 0)) { n = c; best = w; } } }); return best;
  }
  attend(kind, ids, mem) {
    if (kind === 0) return mem ? this.subject(ids, mem) : -1;
    if (kind === 2) return this.stranger(ids);
    if (kind === 3) return this.subject(ids, null);
    if (kind === 4) return ids[ids.length - 1];
    if (this.deep) return this.unexplained(ids, mem);
    let best = -1, x = 0.17; if (mem) ids.forEach((w, i) => { if (i === 0 || w < 3 || mem.words.includes(w) || !this.cue.n[w * 3]) return; const v = this.weightOf(w); if (v > x) { x = v; best = w; } }); return best;
  }
  /* the most telling word of the question that this memory says nothing about */
  unexplained(ids, mem, not = -1) { let best = -1, x = 0.17; ids.forEach((w, i) => { if (i === 0 || w < 3 || w === not || GLUE.test(this.words[w]) || !this.fan(w) || (this.common(w) && !this.kin.n[w * 3]) || (mem && (mem.words.includes(w) || mem.words.some(y => this.akin(y, w))))) return; const v = this.weightOf(w); if (v > x) { x = v; best = w; } }); return best; }
  /* what a memory says, read off its synapses. Remembered, since a memory's cells do not change */
  engram(c) { let m = this.read_.get(c); if (m && m.at === this.used[c]) return m; const t = this.trace(c); m = { at: this.used[c], ids: t.words.split(' ').map(w => this.id.get(w)).filter(x => x > 2), index: t.index }; for (const i of t.index) this.read_.set(i, m); return m; }
  /* the run of words that ties one thing to another inside a memory: "is a", "lives in", "is called" ... */
  tie(m, a, b) { const i = m.ids.indexOf(a), j = m.ids.indexOf(b), back = j < i; return (back ? '<' : '') + m.ids.slice(Math.min(i, j) + 1, Math.max(i, j)).filter(w => !/^(the|my|your|now|very|also)$/.test(this.words[w])).map(w => this.words[w] === 'an' ? this.id.get('a') : w).join('_'); }
  trust(tie, asked) { const t = this.ties.get(tie + '|' + asked) ?? this.ties.get(tie) ?? (tie[0] === '<' ? 0.42 : 0.6); return t; }      // arguing backwards starts out less trusted
  /* when a line of thought fails, the link it was least sure of takes the blame; when it works, all of them get credit */
  blame(links, r, lr) { if (!links.length) return; if (r) return links.forEach(l => this.judge(l, r, lr)); this.judge(links.slice().sort((a, b) => this.trust(a.tie, a.asked) - this.trust(b.tie, b.asked))[0], 0, lr); }
  judge(l, r, lr) { for (const k of [l.tie, l.tie + '|' + l.asked]) { const v = this.ties.get(k) ?? (k[0] === '<' ? 0.42 : 0.6); this.ties.set(k, +(v + Math.min(0.5, lr * (k === l.tie ? 0.4 : 1) * (r ? 1 : 1.6)) * (r - v)).toFixed(4)); } }
  /* does anything connect the thing this memory is about with what is still unexplained? If not, start from what the question named first */
  connects(ids, mem) {
    const w = this.subject(ids, mem), to = this.unexplained(ids, mem, w); if (w >= 0 && to >= 0) { const l = this.bridge(w, to, ids); if (l) return { from: w, l }; }
    const c = ids.filter((x, i) => i && x > 2 && !GLUE.test(this.words[x]) && !this.common(x) && this.cue.n[x * 3]); if (c.length > 1 && c[0] !== w) { const l = this.bridge(c[0], c[c.length - 1], ids); if (l) return { from: c[0], l }; } return null;
  }
  /* activity spreads outward from one word, memory by memory, until it meets the memories of another word.
     It does not matter what kind of link it is. Links that have misled it before carry less */
  bridge(from, to, ids) {
    const goal = new Set(); const mark = w => { for (const T of [this.cue]) for (let k = 0; k < T.n[w * 3]; k++) goal.add(T.to[w * 3][k]); };
    mark(to); for (let j = 0; j < this.kin.n[to * 3]; j++) mark(this.kin.to[to * 3][j] / 3 | 0);
    // one memory may already hold both: then there is nothing to connect, only something to recall
    for (let k = 0, T = this.cue; k < T.n[from * 3]; k++) { const c = T.to[from * 3][k]; if (goal.has(c) && !(this.mute[c] > this.t)) { const m = this.engram(c); if (m.ids.length && ids.filter(w => w > 2 && w !== from && !this.common(w) && this.weightOf(w) > 0.35).every(w => m.ids.includes(w) || m.ids.some(y => this.akin(y, w)))) return { w: from, p: 1, tie: '', asked: to, mem: m, direct: true }; } }
    let edge = [{ w: from, p: 1, first: null }], seen = new Set([from, to]), done = new Set(), looked = 0;
    for (let d = 0; d < 5 && edge.length; d++) {
      const next = new Map(); let best = null;
      for (const e of edge) for (let k = 0, T = this.cue, n = Math.min(T.n[e.w * 3], 400); k < n && looked < 600; k++) {
        const c = T.to[e.w * 3][k]; if (done.has(c) || (d === 0 && this.mute[c] > this.t)) continue; const m = this.engram(c); m.index.forEach(x => done.add(x)); looked++; this.traffic += m.ids.length;
        if (!m.ids.includes(e.w)) continue;
        for (const x of new Set(m.ids)) {
          if (seen.has(x) || ids.includes(x) || GLUE.test(this.words[x]) || this.common(x) || this.weightOf(x) < 0.35) continue;
          const tie = this.tie(m, e.w, x), p = e.p * this.trust(tie, to) * (0.6 + 0.4 * this.weightOf(x)); if (p < (d ? 0.22 : 0.3)) continue;
          const step = { w: x, p, first: e.first || { w: x, tie, asked: to, mem: m } }; let meets = false; for (let q = 0, C = this.cue; q < C.n[x * 3] && !meets; q++) if (goal.has(C.to[x * 3][q]) && !m.index.includes(C.to[x * 3][q])) meets = true;
          if (meets) { if (!best || p > best.p) best = step; } else if (!next.has(x) || next.get(x).p < p) next.set(x, step);
        }
      }
      if (best) return best.first; for (const x of next.keys()) seen.add(x); edge = [...next.values()].sort((a, b) => b.p - a.p).slice(0, 24);
    }
    return null;
  }
  *fetch(kind, w, ids, mem) {
    if (kind === 4) {
      this.R.con.epoch++; const l = this.felt_ || (() => { const to = this.unexplained(ids, mem, w); return to < 0 ? null : this.bridge(w, to, ids); })(); if (!l) return []; this.burst('con', this.group('con', w)); this.burst('con', this.group('con', l.asked)); this.step(); yield; this.link_ = l; for (let i = 0; i < 6; i++) { if (this.rasterOn) { this.sig('con', 'hip'); this.sig('hip', 'con'); } this.step(); yield; } return l ? [[l.w, 1]] : [];
    }
    if (kind === 0) { let key = -1, n = 1e9; if (mem) for (const x of mem.words) if (!ids.includes(x) && !this.common(x) && this.cue.n[x * 3] < n) { n = this.cue.n[x * 3]; key = x; } return key < 0 ? [] : [[key, 1]]; }
    if (kind === 1) { const near = (yield* this.resembles(w, ids, this.P.near | 0)).filter(x => x[1] > 0.3); return near.map(x => [x[0], x[1] / near[0][1]]); }
    if (kind === 2) { const o = new Set(); for (let k = 0; k < this.kin.n[w * 3]; k++) o.add(this.kin.to[w * 3][k] / 3 | 0); return [...o].filter(x => !ids.includes(x)).map(x => [x, 1]); }
    const T = this.assoc, i = w * 3, near = new Map(); for (let k = 0; k < T.n[i]; k++) { const x = T.to[i][k] / 3 | 0; if (x > 2 && !ids.includes(x) && !this.common(x)) near.set(x, Math.max(near.get(x) || 0, T.w[i][k] * this.gainOf(x))); }
    const top = [...near].sort((p, q) => q[1] - p[1]).slice(0, 3); return top.map(x => [x[0], x[1] / top[0][1]]);
  }
  /* one mental move: pick a word of the question, bring something to mind, change the question, search memory again */
  *carryOut(m, ids, mem, been = []) {
    this.phase = 'thinking';
    if (m.edit === 3) { if (!mem) return null; this.rest(mem); const next = yield* this.recall(ids, { ask: true }); this.phase = 'deciding'; return next && next.words.length ? { mem: next, q: ids, key: -1, from: -1, m, before: mem } : null; }
    const w0 = this.attend(m.from, ids, mem); if (w0 === undefined || w0 < 0) return null; this.link_ = this.felt_ = null;
    let w = w0; if (m.to === 4 && m.edit === 0 && this.deep) { const f = this.connects(ids, mem), l = f && f.l; if (f) { w = f.from; this.felt_ = l; } if (l && l.direct) { const first = yield* this.complete(l.mem.index); this.phase = 'deciding'; return { mem: { index: this.indexFull, first, words: l.mem.ids, ms: 3 }, q: ids, key: -1, from: -1, m: { from: -1, to: -1, edit: 3 }, before: mem }; } }
    const got = m.edit === 1 ? [] : (yield* this.fetch(m.to, w, ids, mem)).filter(x => !been.includes(x[0]));   // no going back over the same ground
    if (this.deep && m.edit !== 1 && !got.length) return null; const link = this.link_;
    const make = x => m.edit === 0 ? ids.map(y => y === w ? x : y).filter((y, i) => !(this.deep && ids[i + 1] === w && /^(my|your)$/.test(this.words[y]))) : m.edit === 1 ? ids.filter((y, i) => y !== w || i === 0) : [...ids, x];
    const q = make(got.length ? got[0][0] : -1), keep = [this.hold, this.qpairs]; if (q.length < 2) return null;
    if (m.to === 0) this.rest(mem);              // that memory has been used
    this.hold = [...new Set([...q.filter(x => x > 2), ...got.map(x => x[0])])]; this.qpairs = q.map((x, i) => x < 0 ? [] : this.pairCells(x, i ? Math.max(0, q[i - 1]) : OTHER)); const t = this.turned(q); if (t && t[0] > 2) this.qpairs.push(this.pairCells(t[1], t[0]));
    // several stand-ins at once: whatever they have in common adds up
    const next = yield* this.recall([...q, ...got.slice(1).map(x => x[0])], { ask: true, shared: got.length > 1, alt: got.length > 1 ? got : null });
    [this.hold, this.qpairs] = keep; this.phase = 'deciding';
    if (!next || !next.words.length) return null;
    const hit = got.find(x => next.words.includes(x[0])); if (got.length && !hit) return null;
    return { mem: next, q: got.length ? make(hit[0]) : q, key: hit ? hit[0] : -1, from: w, m, link, before: link ? { words: link.mem.ids, index: link.mem.index, first: null } : mem };
  }
  *ponder(ids, mem, explore = 0, o = {}) {        // keeps going until something settles the question, nothing more turns up, or it tires
    const trail = [], chain = [], been = new Set(); let q = ids, step = 0, state = 0, ev, a;
    for (;;) {
      ev = yield* this.evaluate(q, mem, state, ids);
      if (ev.felt && step < (o.tired || TIRED) && !(step === 0 && o.force)) {         // two things feel connected, and the next thought is whatever connects them. That needs no deciding
        const m = { from: 0, to: 4, edit: 0 }, nx = yield* this.carryOut(m, q, mem, chain.map(c => c.from));
        if (nx) { trail.push([ev, -1, m, nx.link]); chain.push(nx); q = nx.q; mem = nx.mem; step++; state = 1; continue; }
        ev = yield* this.evaluate(q, mem, state, ids, true);                            // the feeling came to nothing
      }
      a = step === 0 && o.force ? 5 : yield* this.choose(ev, explore, x => x > 4 && step >= (o.tired || TIRED));
      const m = a < 5 ? null : a === 5 ? (step === 0 && o.force) || this.improvise(ev, explore) : this.moves[a - 6];
      trail.push([ev, a, m]); if (a < 5) break;
      if (a > 5) m.used++;
      const nx = yield* this.carryOut(m, q, mem, chain.map(c => c.from));
      const same = nx && this.deep && been.has(nx.q.join() + '|' + nx.mem.words.join()); if (nx) been.add(nx.q.join() + '|' + nx.mem.words.join());      // going round in circles gets boring
      if (!nx || same) { if (step === 0 && o.force) return { a: 3, ev, mem, trail, chain, q, stuck: true }; step = TIRED; state = 4; continue; }  // led nowhere
      if (nx.link) trail[trail.length - 1][3] = nx.link; chain.push(nx); q = nx.q; mem = nx.mem; step++; state = m.edit === 3 ? 5 : 1 + m.edit;
    }
    return { a, ev, mem, trail, chain, q };
  }
  /* A trick must keep working in the same kind of situation, on several different questions, before it gets cells of its own. */
  tally(m, ev, won, content, q) {
    const key = [m.from, m.to, m.edit, ev.kindOf].join(), t = this.tries.get(key) || { n: 0, w: 0, on: new Set(), ex: [] }; this.tries.set(key, t);
    const x = content ? 1 : 0.4; t.n += x; if (won) { t.w += x; if (content) t.on.add(q); } t.ex.push([ev, won]); if (t.ex.length > 30) t.ex.shift();
    if (t.n < 5 || t.w / t.n < 0.6 || t.on.size < 3 || this.moves.some(x => x && x.from === m.from && x.to === m.to && x.edit === m.edit)) return null;
    let slot = this.moves.indexOf(null); if (slot < 0) { if (this.moves.length >= MOVES) return null; slot = this.moves.length; }
    const mv = this.moves[slot] = { from: m.from, to: m.to, edit: m.edit, used: 0, key }, a = ACTIONS.length + slot;
    for (let j = 0; j < 24; j++) this.go.clearPost(a * 24 + j);
    for (let p = 0; p < 4; p++) for (const [e, r] of t.ex) this.reward(e, a, r ? 1 : 0, 0.3);
    return mv;
  }
  /* every night: does each trick still work in the situation it was made for? If not, it is lost */
  grade(trail, won) { for (const [, a, m] of trail) if (a > 5 && m) { m.n = (m.n || 0) + 1; m.w = (m.w || 0) + (won ? 1 : 0); m.best = Math.max(m.best || 0, m.n >= 12 ? m.w / m.n * Math.min(60, m.life = (m.life || 0) + 1) : 0); } }
  prune(idle = 0) { const gone = [];
     if (this.grown) {                           // grown up: a habit is judged by its own record, and one that has served long and well is forgiven a bad patch
       this.moves.forEach((m, i) => { if (!m) return; const n = m.n || 0; if (n >= 10 && m.w / n < 0.4 - Math.min(0.25, (m.best || 0) / 100)) { gone.push(m); this.moves[i] = null; const t = this.tries.get(m.key); if (t) { t.on.clear(); t.n = t.w = 0; t.ex = []; } } else { m.n = n * 0.8; m.w = (m.w || 0) * 0.8; } });
       for (const t of this.tries.values()) { t.n *= 0.8; t.w *= 0.8; } return gone;
     } this.moves.forEach((m, i) => { if (m && idle && m.used - (m.was || 0) < idle) { gone.push(m); this.moves[i] = null; } else if (m) m.was = m.used; });
     this.moves.forEach((m, i) => { const t = m && this.tries.get(m.key); if (t && t.n >= 3 && t.w / t.n < 0.42) { gone.push(m); this.moves[i] = null; t.on.clear(); } }); for (const t of this.tries.values()) { t.n *= 0.8; t.w *= 0.8; } return gone; }
  worth(ev) { return Math.max(0, ...this.drives(ev).subarray(0, ACTIONS.length + this.moves.length).map((v, a) => a > 5 && !this.moves[a - 6] ? 0 : v)); }
  /* asleep, it also goes back over the day's choices and how they turned out */
  rehearse(passes, lr) { const D = this.diary; for (let p = 0; p < passes; p++) for (let i = 0; i < D.length; i++) { const x = D[this.rng.next() * D.length | 0]; this.learnFrom(x[0], x[1], lr, null); } }
  learnFrom(trail, r, lr, led = r) {                      // the last choice is paid by the outcome; a thinking step is paid the same, less a little effort (or by how promising it looked, if a later step was just a wild try)
    if (led !== null) this.blame(trail.map(x => x[3]).filter(Boolean), led, lr);          // were the links themselves any good? Not the same as whether the answer came out right
    let d = 0; for (let i = trail.length - 1; i >= 0; i--) {
      if (trail[i][1] < 0) continue;
      const [ev, a, m] = trail[i], pay = i === trail.length - 1 ? r : this.P.effort * (trail.slice(i + 1).some(x => x[0].wild) ? Math.max(r, this.worth(trail[i + 1][0])) : r);
      d = this.reward(ev, a, pay, lr);
      if (a === 5) for (const p of this.loops(m)) this.reward(ev, p, pay, lr);
    }
    return d;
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
    let cells = o.first || [], effort = 0, seen = false;
    this.ctx = [SELF, SELF, SELF]; if (!cells.length) { yield* this.advance(SELF); seen = true; } else this.act = { seq: [], cer: [], ang: [] };
    const W = this.W, primed = new Float32Array(W);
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
          const pour = (Tr, pre, g) => { for (const i of pre) { const p = Tr.to[i], v = Tr.w[i]; for (let s = 0; s < Tr.n[i]; s++) { const w = p[s] / 3 | 0; this.excite(bro, p[s], g * (this.grown && !cells.length && primed[w] ? Math.pow(v[s], 0.5 - 0.3 * primed[w]) : Math.sqrt(v[s])) * (1 + (cells.length ? 2 : this.P.prime) * primed[w]) * (1 + jit[w])); } } };
          for (const c of this.act.seq) this.fire(seq, c); for (const c of this.act.cer) this.fire(cer, c);
          const cg = cells.length ? 0.25 : 1;      // while a memory is leading, cortex only smooths
          if (!cells.length || k > 2) {            // cortex stays quiet while memory has the word ready
          if (!seen) { yield* this.window(true); seen = true; }
          for (const [T, r, name, n0] of [[this.tri, seq, 'seq', 5000], [this.quad, cer, 'cer', 4000]]) { if (r.loss >= 1) continue; const act = this.act[name], own = act.filter(c => c >= n0), old = act.filter(c => c < n0); if (own.length) { pour(T, own, cg * 0.3 * 0.85 / own.length); pour(T, old, cg * 0.3 * 0.15 / Math.max(1, old.length)); } else pour(T, act, cg * 0.3 / Math.max(1, act.length)); }
          if (this.act.ang && this.act.ang.length) pour(this.gist, this.act.ang, cg * 0.3 * this.P.kind / this.act.ang.length);
          pour(this.bi, this.group('con', this.ctx[0]).filter(c => this.alive(con, c)), cg * 0.1 / 3);
          }
          if (this.rasterOn) { this.sig('seq', 'bro'); this.sig('cer', 'bro'); if (cells.length) { this.sig('hip', 'bro'); this.sig('hip', 'bro'); } }
          if (cells.length) { for (const c of cells) { hip.last[c] = -99; this.fire(hip, c); if (this.alive(hip, c)) for (let s = 0; s < this.hbro.n[c]; s++) this.excite(bro, this.hbro.to[c][s], this.hbro.w[c][s] * 1.8 / 2 * (1 + 0.5 * jit[this.hbro.to[c][s] / 3 | 0])); } }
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
      if (cells.length) { this.ctx = [won, this.ctx[0], this.ctx[1]]; seen = false; } else { yield* this.advance(won); seen = true; }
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
      for (let j = 0, J = o.fresh ? 160 * this.H / H | 0 : 160; j < J; j++) { const c = this.rng.next() * hip.n | 0; if (this.tag[c] <= 0) continue; const v = this.tag[c] * (0.25 + this.rng.next()); if (v > s) { s = v; best = c; } }
      if (best < 0) continue;
      const first = yield* this.complete([best]), words = yield* this.ripple(first);
      if (!words.length) continue;
      done++; if (o.onReplay) o.onReplay(words.map(w => this.words[w]).join(' '));
      this.ctx = [SELF, SELF, SELF]; yield* this.advance(SELF);
      const fan = Math.pow(6 / Math.max(3, words.length), this.P.len), index = this.indexFull;
      for (const w of words) {
        this.burst('con', this.group('con', w)); this.learnNext(w, eta); yield* this.advance(w);
        if (this.grown && !index.some(b => this.act.seq.some(c => c >= 5000 && this.pcue.at(c, b) >= 0))) { if (this.act.seq.some(c => c >= 5000)) this.pin(index, fan); }     // newborn cells also learn which memories they belong to
      }
      this.learnNext(END, eta); this.bond(words, 0.05); if (this.deep && this.noteFacts) this.noteFacts(words, 0.25);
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
    this.rehearse(o.rehearse === undefined ? 1 : o.rehearse, 0.06);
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
    let mem = yield* this.recall(ids, { ask, phrase: true });
    if (mem && !mem.words.length) mem = null;
    const same = mem && mem.words.length === known.length && mem.words.every((w, i) => w === known[i]);
    const reply = mem && this.replies(known, mem, ask);
    const say = f => this.speak({ first: f, topic: true, onWord: o.onSay, gap: o.gap });
    let out, kind, steps = null;
    if (!ask && !reply) {                        // being told something
      if (same) { for (const c of mem.index) { this.tag[c] = 1; this.mute[c] = this.t + 4000; } info.known = true; }
      else info.stored = yield* this.encode(known, { tag: (this.grown ? 1.6 : 1) + Math.abs(info.feel), quiet: 4000, from: 1, ctx: before && before.lost ? before.ids : null, ctxPairs: before && before.lost ? before.pairs : null });
      this.hold = [...new Set(known)]; this.fresh = -1; this.qpairs = pairs;
      const near = yield* this.recall(ids); const link = near && near.words.length ? this.fit([0, ...known], near) : 0;
      if (near && near.words.length && link > 0.24 && novel < 0) { out = yield* say(near.first); kind = 'reminded'; this.rest(near); this.trial = { ids: known, pairs, mem: near, said: out.ids }; }
      else { const ack = yield* this.named('i will remember that'); out = ack ? yield* say(ack) : yield* say([]); kind = 'stored'; this.trial = { ids: known, pairs, said: out.ids }; }
      this.lastQ = null;
    } else {
      this.fresh = novel;
      const first = mem, p = reply ? { a: 0, mem, trail: [], chain: [] } : yield* this.ponder(ids, mem);
      let a = p.a; mem = p.mem; if (p.chain.length && a === 3) { mem = first; p.chain = []; }
      info.settled = !p.chain.some(c => c.link && c.link.tie[0] === '<' && !/^<\d+$/.test(c.link.tie)) && !p.ev || (!p.chain.some(c => c.link && c.link.tie[0] === '<' && !/^<\d+$/.test(c.link.tie)) && !p.ev.miss && p.ev.fit > 0.86 && !p.ev.order); info.fit = p.ev ? p.ev.fit : 1; info.ms = mem ? mem.ms : null; info.chain = p.chain.map(c => ({ m: c.m, from: this.words[c.from], to: this.words[c.key] }));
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
        const lead = [];
        for (const c of p.chain) {                 // say how it got there, one step at a time
          if (c.m.edit === 1 || c.m.edit === 3 || (c.m.to > 1 && c.m.to < 4)) continue;            // rewording is done in its head
          if (c.m.to === 0 || c.m.to === 4) lead.push((yield* say(c.before.first || (yield* this.complete(c.before.index)))).text);
          else { const ws = [c.from, this.id.get('is'), this.id.get('like'), c.key]; for (const w of ws) { this.phase = 'speaking'; this.burst('bro', this.group('bro', w)); yield* this.run(5); if (o.onSay && this.R.bro.loss < 1) o.onSay(this.words[w]); } if (this.R.bro.loss < 1) lead.push(ws.map(w => this.words[w]).join(' ')); }
          if (o.onSay) o.onSay('|');
        }
        if (p.chain.length && a < 3) steps = p.chain.filter(c => c.link || c.m.to === 0).map(c => c.before.words.map(w => this.words[w])).concat([mem.words.map(w => this.words[w])]);
        out = yield* say(mem.first); if (lead.length) out.text = lead.concat(out.text).join('. ');
        if (head.length) out = { ...out, ids: head.concat(out.ids), text: this.words[head[0]] + ', ' + out.text };
        if (a === 4) { const parts = [out.text]; let m = mem; for (let k = 0; k < 2; k++) { this.rest(m); this.hold = [...new Set(m.words)]; this.qpairs = []; this.sayGap && this.sayGap(); m = yield* this.recall(m.words); if (!m || !m.words.length) break; if (o.onSay) o.onSay('|'); const r = yield* say(m.first); parts.push(r.text); } this.rest(m); out.text = parts.join('. '); }
      }
      if (!out) { out = yield* say([]); kind = 'cortex'; }
      this.trial = { ids: known, pairs, mem: a === 3 ? null : mem, trail: p.trail, said: out.ids };
      this.lastQ = { ids: known, pairs, lost: a === 3 || !mem };
    }
    this.phase = 'rest'; this.open({});
    return { ...info, text: out ? out.text : '', kind, memory: mem ? mem.words.map(w => this.words[w]).join(' ') : null, from: mem && mem.index && mem.index.length ? this.origin[mem.index[0]] : 0, steps, sure: !!(kind !== 'dunno' && info.settled) };
  }
  rest(m) { if (m) for (const c of m.index) this.mute[c] = this.t + 3000; }
  /* did an earlier exchange teach a reply to exactly this remark? (e.g. "hello") */
  replies(ids, mem, ask) {
    const run = this.runCells(ids); if (run.length > 1 && run.filter(c => mem.index.some(b => this.retort.at(c, b) >= 0)).length > run.length * 0.6) return true;   // the whole phrase is familiar, not just a cell or two
    if (ask) return false;
    let tot = 0, hit = 0; for (const w of new Set(ids)) { const r = Math.pow(1 + this.heard[w], -0.3); tot += r; let c = 0; for (const b of mem.index) if (this.said.at(w * 3, b) >= 0) c++; if (c >= 2) hit += r; } return hit / tot > 0.97; }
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
    yield* this.liken(words, Q, A, 3);                // the question is part of what an answer means: "grey" is something you say about color
    for (const s of pairs) for (const c of s) {
      const T = this.hint, v = T.w[c];
      for (let k = T.n[c] - 1; k >= 0; k--) { v[k] *= 1 - e; if (v[k] < 0.004) T.drop(c, k); }
      for (const y of A) T.add(c, y * 3 + (c % 3), e, 1), T.add(c, y * 3 + ((c + 1) % 3), e, 1);
    }
    for (const w of q) for (const i of this.group('con', w)) {
      for (const b of index) this.said.add(i, b, this.P.fix, 3);
      if (wrong) for (const b of wrong) for (const T of [this.said, this.cue]) { const k = T.at(i, b); if (k >= 0) T.w[i][k] *= T === this.said ? 0.6 : 0.96; }
    }
    for (const s of pairs) s.forEach((c, k) => { if (k % 2 === 0) for (const b of index) this.pcue.add(c, b, this.P.tie / Math.max(4, s.length), 30); });   // this turn of phrase means that memory
  }
  runCells(ids) {                                // the cerebellar cells for the last three words of a short remark
    if (!ids || !ids.length || ids.length > 4 || ids.includes(-1) || this.R.cer.loss >= 1) return [];
    const x = [ids[ids.length - 1], ids[ids.length - 2] ?? OTHER, ids[ids.length - 3] ?? OTHER], sets = x.map((w, d) => new Set(this.C[d].subarray(w * 459, w * 459 + 459))); this.traffic += 1377;
    const at = this.born.cer.get((x[0] * 65536 + x[1]) * 65536 + x[2]), own = at === undefined ? [] : Array.from({ length: BUD }, (_, i) => at + i);
    return [...sets[0]].filter(c => sets[1].has(c) && sets[2].has(c)).concat(own).filter(c => this.alive(this.R.cer, c));
  }
  pairCells(w, prev) { const k = w * 225, a = new Set(this.S[0].subarray(k, k + 225)), p = prev * 225, out = new Set(); for (const c of this.S[1].subarray(p, p + 225)) if (a.has(c) && this.alive(this.R.seq, c)) out.add(c); const at = this.born.seq.get(w * 65536 + prev); if (at !== undefined) for (let i = 0; i < BUD; i++) if (this.alive(this.R.seq, at + i)) out.add(at + i); return [...out]; }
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
    if (x.trail && x.trail.length) d = this.learnFrom(x.trail, v > 0 ? 1 : 0, 0.15);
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
    const head = JSON.stringify({ v: 5, mirrored: true, mind: this.mind || null, grown: this.grown, deep: this.deep, facets: this.facets || null, body: this.body || null, ties: [...this.ties], wants: this.wants ? [...this.wants] : null, asked: [...this.asked], frames: [...this.frames], W: this.W, H: this.H, sprouted: this.sprouted, room: this.room, born: { seq: [...this.born.seq].map(([k, at]) => [Math.floor(k / 65536), k % 65536, at]), cer: [...this.born.cer].map(([k, at]) => [Math.floor(k / 4294967296), Math.floor(k / 65536) % 65536, k % 65536, at]) }, moves: this.moves, words: this.words, mood: this.mood, sleepy: this.sleepy, clock: this.clock, memories: this.memories, t: this.t, rng: this.rng.s });
    const hb = new TextEncoder().encode(head), pad = (4 - hb.length % 4) % 4; u32([hb.length + pad]); parts.push(hb, new Uint8Array(pad).fill(32));
    f32(this.heard); f32(this.first); f32(this.second); f32(this.known); f32(this.age.seq); f32(this.age.cer); f32(this.age.con); f32(this.age.ang); f32(this.itch); if (this.deep) { const o = new Uint8Array(this.H + (4 - this.H % 4) % 4); o.set(this.origin); parts.push(o); } f32(this.tag); u32(this.used);
    for (const T of this.T) {
      if (/^(alike|whose|hcon)$/.test(T.name)) continue;          // these mirror mean, own and hbro, and are rebuilt on loading
      let max = 1e-6; for (let i = 0; i < T.n.length; i++) for (let k = 0; k < T.n[i]; k++) max = Math.max(max, T.w[i][k]);
      const wide = T.post.n > 65535 || T.n.some(x => x > 65535), Int = wide ? Uint32Array : Uint16Array;
      f32([max]); u32([T.size, wide ? 1 : 0]); const n = Int.from(T.n), to = new Int(T.size), w = new Uint8Array(T.size); let p = 0;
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
    if (h.W > b.W) b.moreWords(h.W - b.W); if (h.H > b.H) b.moreMemory(h.H - b.H); if (h.born) { b.room = h.room; for (const n of ['seq', 'cer']) if (h.room[n]) { b.resize(n, b.R[n].n + h.room[n]); b.age[n] = new Float32Array(b.R[n].n); } for (const [x, y, at] of h.born.seq) b.born.seq.set(x * 65536 + y, at); for (const [x, y, z, at] of h.born.cer) b.born.cer.set((x * 65536 + y) * 65536 + z, at); } const { W, H } = b; if (h.grown) { b.adolescence(); b.asked = new Set(h.asked); b.frames = new Map(h.frames); } b.mind = h.mind || null; b.body = h.body || null; if (h.facets) { b.facets = h.facets; const n = h.facets.length * 2; if (n > b.R.prp.n) b.resize('prp', Math.ceil(n / 3000) * 3000); if (b.indexFacets) b.indexFacets(); } if (h.deep) { b.deep = true; b.ties = new Map(h.ties); if (h.wants) b.wants = new Map(h.wants); } if (h.sprouted) b.sprouted = h.sprouted; else b.sprouted = { words: 0, hip: 0, seq: 0, cer: 0 };
    b.words = h.words; b.moves = h.moves || []; b.id = new Map(h.words.map((w, i) => [w, i])); b.mood = h.mood; b.sleepy = h.sleepy; b.clock = h.clock; b.memories = h.memories; b.t = h.t; b.rng.s = h.rng;
    b.heard.set(f32(W)); b.first.set(f32(W)); b.second.set(f32(W)); b.known.set(f32(W)); b.age.seq.set(f32(b.R.seq.n)); b.age.cer.set(f32(b.R.cer.n)); b.age.con.set(f32(W * 3)); if (h.v > 3) { b.age.ang.set(f32(ANG)); b.itch.set(f32(W)); } if (h.deep) { b.origin.set(new Uint8Array(buf, o, H)); o += H + (4 - H % 4) % 4; } b.tag.set(f32(H)); b.used.set(u32(H)); b.free = b.used.reduce((n, x) => n + (x === 0), 0);
    for (const T of b.T) {
      if (h.mirrored && /^(alike|whose|hcon)$/.test(T.name)) continue;
      if (((T.name === 'gist' || T.name === 'query') && h.v < 4) || (/^(bid|own|whose|see|will|reach)$/.test(T.name) && h.v < 5)) continue;
      const max = f32(1)[0], size = u32(1)[0], Int = h.v > 3 && u32(1)[0] ? Uint32Array : Uint16Array, B = Int.BYTES_PER_ELEMENT, np = T.n.length, al = x => x + (4 - x % 4) % 4;
      const n = new Int(buf, o, np); o += al(np * B); const to = new Int(buf, o, size); o += al(size * B); const w = new Uint8Array(buf, o, size); o += al(size);
      let p = 0; for (let i = 0; i < np; i++) if (n[i]) { const m = n[i], a = new Uint32Array(m + 4), v = new Float32Array(m + 4); for (let k = 0; k < m; k++, p++) { a[k] = to[p]; v[k] = (w[p] / 255) ** 2 * max; } T.to[i] = a; T.w[i] = v; T.n[i] = m; T.size += m; if (T.map) for (let k = 0; k < m; k++) T.map[i * T.post.n + a[k]] = k; }
    }
    if (h.mirrored) { const flip = (A, B, w) => { for (let i = 0; i < A.n.length; i++) for (let k = 0; k < A.n[i]; k++) B.grow(A.to[i][k], i, A.w[i][k]); }; flip(b.mean, b.alike); flip(b.own, b.whose); for (let c = 0; c < b.hbro.n.length; c++) for (let k = 0; k < b.hbro.n[c]; k++) { const j = b.hbro.to[c][k]; if (j < 3 || j > 5) b.hcon.grow(c, j, 1.05); } }
    return b;
  }
  /* synaptic pruning: connections that no longer do anything are let go */
  trim() {
    const n0 = this.synapses(), P = this.pcue; for (let i = 0; i < P.n.length; i++) while (P.n[i] > 33) P.drop(i, 0);           // a word pair found in many memories fell silent long ago
    for (let w = 3; w < this.words.length; w++) if (this.common(w) || GLUE.test(this.words[w]) || this.first[w] > 40) for (let q = 0; q < 3; q++) this.query.clearPre(w * 3 + q);
    for (const [T, lo] of [[this.bid, 0.012], [this.tri, 0.008], [this.quad, 0.008], [this.gist, 0.008], [this.bi, 0.006], [this.assoc, 0.006]]) for (let i = 0; i < T.n.length; i++) for (let k = T.n[i] - 1; k >= 0; k--) if (T.w[i][k] < lo) T.drop(i, k);
    return n0 - this.synapses();
  }
}
Brain.finish = g => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
Brain.W = W; Brain.ACTIONS = ACTIONS; Brain.MUSCLES = MUSCLES; Brain.REGIONS = REGIONS; Brain.SELF = SELF; Brain.END = END;
if (typeof module !== 'undefined' && module.exports) module.exports = Brain; else root.Brain = Brain;
})(typeof self !== 'undefined' ? self : globalThis);
