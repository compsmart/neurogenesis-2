/* A body in a small room. It sees shapes and colors as patterns of cells, not as names, and has to find out
   which words go with what it sees, which words go with what it can do, and how to walk. */
(function (root) {
'use strict';
const Brain = root.Brain || require('./brain.js'), P = Brain.prototype;
const W = 12, H = 4, HUE = 64, TURN = 80, STEP = 72;                          // the room; cells for hue and for direction; motor cells for steps
const SPRITES = {                                                             // what each thing looks like, 8 by 8
  ball: ['..####..', '.######.', '########', '########', '########', '########', '.######.', '..####..'],
  box:  ['########', '#......#', '#.####.#', '#.#..#.#', '#.#..#.#', '#.####.#', '#......#', '########'],
  cup:  ['........', '#####...', '#####.##', '#####..#', '#####..#', '#####.##', '.###....', '.###....'],
  star: ['...##...', '...##...', '#..##..#', '.######.', '..####..', '.######.', '##....##', '#......#'],
  cone: ['...##...', '...##...', '..####..', '..####..', '.######.', '.######.', '########', '########'],
};
const PAINT = { red: [0.9, 0.2, 0.2], blue: [0.25, 0.4, 0.95], green: [0.3, 0.75, 0.3], yellow: [0.98, 0.85, 0.25], white: [0.96, 0.95, 0.92], pink: [0.98, 0.6, 0.75] };
const TUNED = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1], [0.2, 0.2, 0.2], [1, 0.5, 0], [1, 0.6, 0.8], [0.5, 0.5, 0.5], [0.3, 0.8, 0.3]];   // color cells: each likes one corner of color space
const PROGRAMS = ['go', 'take', 'push', 'kick', 'drop'];                      // what the body can do. Which word means which is not given
const mask = Object.fromEntries(Object.entries(SPRITES).map(([k, r]) => [k, r.join('').split('').map(c => c === '#' ? 1 : 0)]));

P.birthRoom = function (things) {
  const r = this.rng, b = this.body = this.body || { typical: {}, plays: 0, lessons: 0 }; b.at = [W >> 1, H >> 1]; b.hand = null; b.things = [];
  const list = things || [['ball', 'red'], ['box', 'blue'], ['cup', 'yellow'], ['star', 'white'], ['cone', 'green']];
  for (const [shape, color] of list) { let x, y; do { x = r.next() * W | 0; y = r.next() * H | 0; } while (this.thingAt(x, y) || (x === b.at[0] && y === b.at[1])); b.things.push({ shape, color, x, y }); }
  return b;
};
P.thingAt = function (x, y) { return this.body.things.find(o => o.x === x && o.y === y); };
/* ---------- eyes ---------- */
P.gaze = function (o) {                            // looking at one thing: its outline (a little blurred by noise) and its color
  const f = new Float32Array(112), m = mask[o.shape], r = this.rng, dx = r.next() < 0.2 ? (r.next() < 0.5 ? 1 : -1) : 0;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let v = m[y * 8 + ((x + dx + 8) % 8)]; if (r.next() < 0.03) v = 1 - v; f[y * 8 + x] = v; }
  const c = PAINT[o.color].map(v => Math.max(0, Math.min(1, v + 0.08 * (r.next() - 0.5)))); TUNED.forEach((t, i) => { f[HUE + i] = Math.exp(-((t[0] - c[0]) ** 2 + (t[1] - c[1]) ** 2 + (t[2] - c[2]) ** 2) / 0.16); });
  let hi = 0; for (let i = 64; i < 76; i++) hi = Math.max(hi, f[i]); for (let i = 64; i < 76; i++) f[i] /= hi;     // the eye adapts: the strongest color cell always answers in full
  if (this.R.eye.loss) for (let i = 0; i < 112; i++) if (!this.alive(this.R.eye, i)) f[i] = 0; for (let i = 0; i < 112; i++) if (f[i] > 0.5) this.fire(this.R.eye, i); this.traffic += 76; return f;
};
P.bearing = function (dx, dy) { const f = new Float32Array(112), a = Math.atan2(dy, dx); for (let i = 0; i < 8; i++) { let d = Math.abs(a - (i * Math.PI / 4)); d = Math.min(d, 2 * Math.PI - d); f[TURN + i] = Math.exp(-(d * d) / 0.3); } f[TURN + 8] = Math.abs(dx) + Math.abs(dy) < 2 ? 1 : 0; return f; };
/* what a word makes it expect to see */
P.pictured = function (w, from = 0, to = 112) { const v = new Float32Array(112), T = this.see; for (const c of this.group('con', w)) for (let k = 0; k < T.n[c]; k++) { const j = T.to[c][k]; if (j >= from && j < to) v[j] += T.w[c][k] / 3; } return v; };
/* words heard while looking share the credit for what is seen. Each takes on only what the others do not explain, so "red" ends up meaning the color and "ball" the shape */
P.nameIt = function (ids, f, from = 0, to = 76, lr = 0.35) {
  const l = [...new Set(ids)].filter(x => x > 2); if (!l.length) return; const pics = l.map(w => this.pictured(w, from, to)), g = l.map(w => Math.pow(1 + this.heard[w], -0.25)), gs = Math.max(...g);
  if (from === 0) l.forEach((w, i) => { const y = this.body.typical[w] || (this.body.typical[w] = [0.5, 0.5]); [[0, 64], [64, 76]].forEach(([a, z], q) => { const n = size(pics[i].subarray(a, z)); if (n > 0.3) y[q] += 0.12 * (dot(pics[i], f, a, z) / n / size(f.subarray(a, z)) - y[q]); }); });   // how reliably does this word fit what is seen?
  for (let j = from; j < to; j++) { let p = 0; for (const v of pics) p += v[j]; const e = f[j] - p; if (Math.abs(e) < 0.02) continue; l.forEach((w, i) => { for (const c of this.group('con', w)) { const k = this.see.at(c, j), d = lr * e * g[i] / gs / Math.sqrt(l.length); if (k >= 0) { this.see.w[c][k] = Math.max(0, this.see.w[c][k] + d); if (this.see.w[c][k] < 0.01) this.see.drop(c, k); } else if (d > 0.01) this.see.grow(c, j, d); } }); }
};
const size = v => Math.sqrt(v.reduce((a, x) => a + x * x, 0)) || 1, dot = (a, b, i, j) => { let s = 0; for (; i < j; i++) s += a[i] * b[i]; return s; };
P.sight = function (w) {                           // is this a word for a shape or for a color, and how strongly?
  const v = this.pictured(w, 0, 76), s = size(v.subarray(0, 64)), h = size(v.subarray(64, 76)), t = this.body.typical[w]; return { v, shape: s, hue: h, kind: !t ? null : t[1] > 0.88 && h > 0.35 && t[1] >= t[0] - 0.05 ? 'hue' : t[0] > 0.8 && s > 1.6 ? 'shape' : null };
};
P.matches = function (w, f) { const m = this.sight(w); if (!m.kind) return null; const [i, j] = m.kind === 'hue' ? [64, 76] : [0, 64]; return dot(m.v, f, i, j) / size(m.v.subarray(i, j)) / size(f.subarray(i, j)); };
P.seenWords = function () { const l = []; for (let w = 3; w < this.words.length; w++) if (this.see.n[w * 3]) { const m = this.sight(w); if (m.kind) l.push([w, m.kind]); } return l; };
/* three quick glances, then the best word for its shape and for its color */
P.nameOf = function (o) { const f = this.gaze(o), best = {}; for (let k = 0; k < 2; k++) { const g = this.gaze(o); for (let i = 0; i < 76; i++) f[i] += g[i]; } for (let i = 0; i < 76; i++) f[i] /= 3; for (const [w, k] of this.seenWords()) { const m = this.matches(w, f); if (m !== null && (!best[k] || m > best[k][1])) best[k] = [w, m]; } return { shape: best.shape && best.shape[1] > 0.6 ? this.words[best.shape[0]] : null, hue: best.hue && best.hue[1] > 0.7 ? this.words[best.hue[0]] : null }; };
/* which of the things in view fits these words best, if any does */
P.glances = function (o) { const f = this.gaze(o); for (let k = 0; k < 2; k++) { const g = this.gaze(o); for (let i = 0; i < 76; i++) f[i] += g[i]; } for (let i = 0; i < 76; i++) f[i] /= 3; return f; };
P.find = function (ids) {
  const l = [...new Set(ids)].map(w => [w, this.sight(w).kind]).filter(x => x[1]); if (!l.length) return { words: [] };
  let best = null, top = -1; for (const o of this.body.things) { const f = this.glances(o); let s = 0, ok = true; for (const [w, k] of l) { const m = this.matches(w, f); s += m; if (m < 0.86 * (this.body.typical[w] || [0.9, 0.95])[k === 'hue' ? 1 : 0]) ok = false; } if (s > top) { top = s; best = { o, ok }; } }
  // the same outline can fool a glance: check that no other word fits it better
  if (best && best.ok) { const n = this.nameOf(best.o); for (const [w, k] of l) if (k === 'shape' ? n.shape && n.shape !== this.words[w] : n.hue && n.hue !== this.words[w]) best.ok = false; }
  return { words: l, o: best && best.ok ? best.o : null };
};

/* ---------- walking, learned by trying ---------- */
const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
P.stride = function (f, learn) {                   // direction cells drive the four step cells
  const d = STEPS.map((_, a) => { let s = 0; for (let i = 0; i < 9; i++) if (f[TURN + i] > 0.05) { const T = this.reach, c = TURN + i; for (let k = 0; k < T.n[c]; k++) { const j = T.to[c][k] - STEP; if (j >= a * 6 && j < a * 6 + 6) s += T.w[c][k] * (j % 6 < 3 ? 1 : -1) * f[c] / 3; } } return s; });
  if (learn) { const [a, r] = learn, e = r - d[a]; for (let i = 0; i < 9; i++) { const c = TURN + i; if (f[c] < 0.05) continue; for (let q = 0; q < 3; q++) { const up = STEP + a * 6 + q + (e > 0 ? 0 : 3), dn = STEP + a * 6 + q + (e > 0 ? 3 : 0); let x = 0.25 * Math.abs(e) * f[c]; const k = this.reach.at(c, dn); if (k >= 0) { const y = Math.min(x, this.reach.w[c][k]); this.reach.w[c][k] -= y; x -= y; } if (x > 0) this.reach.add(c, up, x, 3); } } if (e > 0) this.mod('dopamine', 4); }
  return d;
};
P.walk = function* (to, o = {}) {                  // until it stands next to it
  const B = this.body, been = new Map(); let n = 0;
  for (; n < 40; n++) {
    const dx = to.x - B.at[0], dy = to.y - B.at[1]; if (Math.abs(dx) + Math.abs(dy) <= 1) return true;
    const f = this.bearing(dx, dy), d = this.stride(f), free = STEPS.map(([sx, sy]) => { const x = B.at[0] + sx, y = B.at[1] + sy; return x >= 0 && y >= 0 && x < W && y < H && !this.thingAt(x, y); }), v = d.map((s, a) => free[a] ? s - 0.5 * (been.get((B.at[0] + STEPS[a][0]) + ',' + (B.at[1] + STEPS[a][1])) || 0) + 0.1 * this.rng.next() : -99);
    let a = v.indexOf(Math.max(...v)); if (o.explore && this.rng.next() < o.explore) { do a = this.rng.next() * 4 | 0; while (!free[a] && free.some(Boolean)); } if (!free[a]) return false;
    for (let i = 0; i < 8; i++) if (f[TURN + i] > 0.4) this.fire(this.R.eye, TURN + i); for (let i = 0; i < 6; i++) this.fire(this.R.mot, STEP + a * 6 + i); if (this.rasterOn) for (let i = 0; i < 5; i++) this.sig('eye', 'mot');
    const was = Math.abs(dx) + Math.abs(dy); B.at = [B.at[0] + STEPS[a][0], B.at[1] + STEPS[a][1]]; been.set(B.at.join(), (been.get(B.at.join()) || 0) + 1); if (B.hand) { B.hand.x = -1; }
    if (o.learn) this.stride(f, [a, Math.abs(to.x - B.at[0]) + Math.abs(to.y - B.at[1]) < was ? 1 : 0]);
    if (o.onMove) o.onMove(); yield* this.run(o.pace || 1);
  }
  return false;
};
/* ---------- doing ---------- */
P.perform = function* (p, o, k = {}) {             // carry out one program on one thing. Returns what actually happened
  const B = this.body; if (this.R.mot.loss >= 1) return null; for (let i = 0; i < 12; i++) this.fire(this.R.mot, p * 12 + i); if (this.rasterOn) for (let i = 0; i < 6; i++) this.sig('str', 'mot');
  if (PROGRAMS[p] === 'drop') { if (!B.hand) return null; const spot = STEPS.map(([x, y]) => [B.at[0] + x, B.at[1] + y]).find(([x, y]) => x >= 0 && y >= 0 && x < W && y < H && !this.thingAt(x, y)); if (!spot) return null; const h = B.hand; [h.x, h.y] = spot; B.hand = null; if (k.onMove) k.onMove(); yield* this.run(4); return { did: 'drop', o: h }; }
  if (!o || o === B.hand) return null; if (!(yield* this.walk(o, k))) return { did: null, o }; const dx = Math.sign(o.x - B.at[0]), dy = Math.sign(o.y - B.at[1]); if (k.onMove) k.onMove(); yield* this.run(4);
  if (PROGRAMS[p] === 'go') return { did: 'go', o };
  if (PROGRAMS[p] === 'take') { if (B.hand) yield* this.perform(4, null, k); B.hand = o; o.x = o.y = -1; if (k.onMove) k.onMove(); return { did: 'take', o }; }
  let far = 0; const can = () => { const x = o.x + dx, y = o.y + dy; return x >= 0 && y >= 0 && x < W && y < H && !this.thingAt(x, y); };
  const most = PROGRAMS[p] === 'kick' ? (o.shape === 'ball' ? 9 : 1) : 1; while (far < most && can()) { o.x += dx; o.y += dy; far++; if (k.onMove) k.onMove(); yield* this.run(2); }
  if (PROGRAMS[p] === 'push' && far) { B.at = [B.at[0] + dx, B.at[1] + dy]; if (k.onMove) k.onMove(); }
  return { did: PROGRAMS[p], o, far };
};
P.urges = function (ids) {                         // which program do these words call for?
  const d = new Float32Array(PROGRAMS.length), T = this.will, l = [...new Set(ids)].filter(x => x > 2); if (this.R.mot.loss >= 1) return d;
  for (const w of l) for (const c of this.group('con', w)) for (let k = 0; k < T.n[c]; k++) { const j = T.to[c][k], p = j / 12 | 0; if (p < PROGRAMS.length) d[p] += T.w[c][k] * (j % 12 < 6 ? 1 : -1) / 18; } return d;
};
P.learnUrge = function (ids, p, r, lr = 0.35) {
  const l = [...new Set(ids)].filter(x => x > 2), e = r - this.urges(ids)[p]; this.mod('dopamine', e > 0 ? 6 + e * 20 | 0 : 2);
  for (const w of l) for (const c of this.group('con', w)) for (let i = 0; i < 6; i++) { const up = p * 12 + i + (e > 0 ? 0 : 6), dn = p * 12 + i + (e > 0 ? 6 : 0); let x = lr * Math.abs(e) / l.length; const k = this.will.at(c, dn); if (k >= 0) { const y = Math.min(x, this.will.w[c][k]); this.will.w[c][k] -= y; x -= y; } if (x > 0) this.will.add(c, up, x, 3); }
};
/* ---------- lessons in the room ---------- */
const kept = (never, s, c) => never.some(([a, b]) => a === c && b === s);
P.roomLesson = function* (n, o = {}) {
  const never = o.never || [], apart = o.apart || [], r = this.rng, any = l => l[r.next() * l.length | 0], I = s => s.split(' ').map(x => this.id.get(x)).filter(x => x > 2), S = Object.keys(SPRITES), C = Object.keys(PAINT); let ok = 0, tries = 0;
  for (const w of [...S, ...C, ...PROGRAMS, ...'this is a the look at to it left right above below near of see i do not can roll'.split(' ')]) if (!this.id.has(w)) yield* this.hear([w], { strict: true });
  for (let i = 0; i < n; i++) {
    const set = []; while (set.length < 4) { const s = any(S), c = any(C); if (!kept(never, s, c) && !set.some(x => x[0] === s && x[1] === c)) set.push([s, c]); } this.birthRoom(set); const B = this.body;
    if (i < n * 0.25) { yield* this.walk(any(B.things), { learn: true, explore: 0.5 * (1 - i / n * 4) }); }                                                            // finding its feet
    for (let k = 0; k < 2; k++) { const t = any(B.things), say = any([`this is a ${t.color} ${t.shape}`, `look at the ${t.color} ${t.shape}`, `the ${t.shape} is ${t.color}`, `it is ${t.color}`, `see the ${t.shape}`]); this.nameIt(I(say), this.gaze(t)); }     // naming
    { const a = any(B.things), z = any(B.things.filter(t => t !== a)), dx = a.x - z.x, dy = a.y - z.y, w = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'above' : 'below'; this.nameIt(I(w), this.bearing(dx, dy), TURN, TURN + 8); }
    { const p = r.next() * PROGRAMS.length | 0, t = any(B.things.filter(t => !apart.some(([v, s]) => v === PROGRAMS[p] && s === t.shape))); if (!t) continue; if (p === 4) { B.hand = t; t.x = t.y = -1; }       // a command, and praise if it was carried out
      const say = I(p === 0 ? `go to the ${t.color} ${t.shape}` : p === 4 ? 'drop it' : `${PROGRAMS[p]} the ${t.color} ${t.shape}`), d = this.urges(say), v = [...d].map(x => x + 0.6 * r.next() * Math.max(0.1, 1 - i / n * 1.3)), q = v.indexOf(Math.max(...v)); const res = yield* this.perform(q, q === 4 ? null : t, { learn: i < n * 0.5 }); const good = res && res.did === PROGRAMS[p]; tries++; if (good) ok++; this.learnUrge(say, q, good ? 1 : 0); }
    this.body.lessons++;
  }
  this.birthRoom(); return ok / tries;
};

/* ---------- talking about what it sees, and doing what it is told ---------- */
P.whereIs = function (o) { const B = this.body, z = B.things.filter(t => t !== o && t.x >= 0).sort((p, q) => Math.hypot(p.x - o.x, p.y - o.y) - Math.hypot(q.x - o.x, q.y - o.y))[0]; if (!z) return null; const f = this.bearing(o.x - z.x, o.y - z.y); let best = null, top = 0; for (let w = 3; w < this.words.length; w++) { if (!this.see.n[w * 3]) continue; const v = this.pictured(w, TURN, TURN + 8), s = size(v); if (s < 0.3) continue; const m = dot(v, f, TURN, TURN + 8) / s; if (m > top) { top = m; best = this.words[w]; } } return best && { word: best, z }; };
const call = (n, art = 'the') => [art, ...(n.hue ? [n.hue] : []), n.shape || 'thing'];
P.senses = function* (t, ask, o = {}) {            // returns a reply if the words are about something in the room
  const B = this.body; if (!B || !B.things || this.R.eye.loss >= 1) return null; let ids = t.map(s => this.id.get(s)).filter(x => x > 2); this.phase = 'looking';
  // "the color of a banana": something it only knows from hearsay can stand in for a color it can see
  const k = t.indexOf('of'); if (/^colou?r$/.test(t[k - 1] || '')) { const x = this.operands ? this.operands(ids).find(w => t.indexOf(this.words[w]) > k) : null, hue = x && this.facetsOf(x).find(f => f.tie === 'is' && this.sight(f.value).kind === 'hue'); if (hue) ids = [...ids.filter(w => w !== x), hue.value]; }
  const F = this.find(ids), shape = F.words.find(w => w[1] === 'shape'), hue = F.words.find(w => w[1] === 'hue');
  if (ask) {
    if (!shape) return null; const only = B.things.filter(q => q.x >= 0 && this.nameOf(q).shape === this.words[shape[0]]), yn = /^(is|are)$/.test(t[0]);
    if (/^what$/.test(t[0]) && /^colou?r$/.test(t[1] || '')) { const q = only[0]; if (!q) return null; const n = this.nameOf(q); return ['the', n.shape, 'is', n.hue]; }
    if (yn && hue && !t.includes('there')) { const q = only[0]; if (!q) return null; const n = this.nameOf(q); return [n.hue === this.words[hue[0]] || only.some(z => this.nameOf(z).hue === this.words[hue[0]]) ? 'yes' : 'no', 'the', n.shape, 'is', only.some(z => this.nameOf(z).hue === this.words[hue[0]]) ? this.words[hue[0]] : n.hue]; }
    if (t[0] === 'where' && F.o) { const w = this.whereIs(F.o), n = this.nameOf(F.o); return w ? [...call(n), 'is', w.word, ...(/^(left|right)$/.test(w.word) ? ['of'] : []), ...call(this.nameOf(w.z))] : null; }
    if (t[0] === 'where' && B.hand && this.matches(shape[0], this.gaze(B.hand)) > 0.8) return ['i', 'have', 'it'];
    return null;
  }
  const d = this.urges(ids), p = d.indexOf(Math.max(...d)); if (d[p] < 0.45) return null;
  if (PROGRAMS[p] !== 'drop' && !F.words.length) return null; if (PROGRAMS[p] !== 'drop' && !F.o) return ['i', 'do', 'not', 'see', ...F.words.sort((x, y) => (x[1] === 'shape') - (y[1] === 'shape')).map((x, i) => (i ? '' : 'a ') + this.words[x[0]]).join(' ').split(' ')];
  const say = this.words[ids.filter(x => !F.words.some(y => y[0] === x) && !/^(the|it|to|a)$/.test(this.words[x])).map(x => [x, this.urges([x])[p]]).sort((x, y) => y[1] - x[1]).filter(x => x[1] > 0.12).map(x => x[0])[0]] || PROGRAMS[p];
  const name = F.o ? this.nameOf(F.o) : B.hand ? this.nameOf(B.hand) : { shape: null }, res = yield* this.perform(p, F.o, o); if (!res || !res.did) return ['i', 'can', 'not', say, 'it'];
  B.deeds = (B.deeds || []).concat([[say, ...(say === 'go' ? ['to'] : []), ...call(name)]]).slice(-8); this.body.last = { p, shape: name.shape, far: res.far }; return ['i', say, ...(say === 'go' ? ['to'] : []), ...call(name)];
};
P.describeRoom = function () { const l = this.body.things.filter(o => o.x >= 0).slice(0, 5).map(o => call(this.nameOf(o), 'a')); return ['i', 'see', ...l.flatMap((x, i) => i ? [i === l.length - 1 ? 'and' : ',', ...x] : x)]; };
/* playing: what happens if? Things turn out to roll, or not */
P.play = function* (o = {}) {
  const B = this.body; if (!B || !B.things || this.R.mot.loss >= 1) return null; const l = B.things.filter(t => t.x >= 0); if (!l.length) return null; B.plays++;
  const odd = l.map(t => { const n = this.nameOf(t), w = n.shape ? this.id.get(n.shape) : -1, know = w > 2 && this.facetsOf ? this.facetsOf(w).some(f => /^can( not)?$/.test(f.tie) && this.words[f.value] === 'roll') : true; return [t, (know ? 0 : 1) + this.rng.next() - (t.bored || 0)]; }).sort((a, b) => b[1] - a[1])[0][0];
  for (const t of l) t.bored = (t.bored || 0) * 0.7; odd.bored += 1; const n = this.nameOf(odd), res = yield* this.perform(odd && this.rng.next() < 0.7 ? 3 : 2, odd, o); if (!res || !res.did) return null; const w = n.shape && this.id.get(n.shape), roll = this.id.get('roll'); let learned = null;
  if (res.did === 'kick' && res.far && w > 2 && roll > 2) { const tie = res.far > 1 ? 'can' : 'can not', no = res.far > 1 ? 'can not' : 'can'; if (!(res.far === 1 && odd.shape === 'ball') && !this.facetsOf(w).some(f => f.tie === tie && f.value === roll)) { for (const f of this.facetsOf(w)) if (f.tie === no && f.value === roll) this.unlearn(w, f.i); const s = `a ${n.shape} ${tie} roll`.split(' ').map(x => this.id.get(x)); yield* this.encode(s, { tag: 1.5, from: 3 }); learned = s.map(x => this.words[x]).join(' '); } }
  return { kind: 'play', text: `${res.did === 'kick' ? 'kicks' : 'pushes'} ${call(n).join(' ')}`, learned };
};
Brain.Room = { W, H, SPRITES, PAINT, PROGRAMS };
if (typeof module !== 'undefined' && module.exports) module.exports = Brain;
})(typeof self !== 'undefined' ? self : globalThis);
