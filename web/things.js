/* Things and what is true of them. Every noun lights a bundle of property cells ("eats fish", "lives in the river", "is red").
   Likeness is sharing them, difference is having others in their place, and a kind is a crowd of things that share many.
   The same cells are lit by hearing, by seeing and by trying things out. */
(function (root) {
'use strict';
const Brain = root.Brain || require('./brain.js'), P = Brain.prototype;
const PLACE = /^is (in|on|at|under|near|behind)$/;
const SMALL = /^(a|an|the|very|now|also|usually|really)$/, NOTHING = /^(what|who|where|when|why|how|which|yes|no|my|your|if|then|we|it|he|she|they|there|this|that|hello|good)$/;

/* one statement, taken apart: which thing, tied how, to what */
P.takeApart = function (ids) {
  const w = ids.map(x => this.words[x]); if (ids.length < 3 || ids.length > 9 || w.some(x => /^(my|your|because|than)$/.test(x))) return null;
  let t = w.findIndex((x, i) => !SMALL.test(x) && !NOTHING.test(x) && !/^(is|are|am|can|do|does|not|in|of|on|people|capital|baby|has|have)$/.test(x)); if (t < 0 || t > 3 || t >= w.length - 1) return null;
  const v = w.length - 1; if (SMALL.test(w[v]) || w[v] === w[t]) return null;
  const pre = w.slice(0, t).filter(x => !SMALL.test(x)), mid = w.slice(t + 1, v).filter(x => !SMALL.test(x) || (/^an?$/.test(x))).map(x => x === 'an' ? 'a' : x === 'am' || x === 'are' ? 'is' : x); if (!mid.length && !pre.length) return null;
  // "a country in europe", "a red flower": two things are being said at once
  let more = null; const a = mid.lastIndexOf('a'); if (a >= 0 && mid[a - 1] === 'is' && mid.length > a + 1) { const x = mid[a + 1], prep = mid.slice(a + 2); if (prep.length && /^(in|on|at|from|of|with)$/.test(prep[0])) more = [['is a', this.id.get(x)], ['is ' + prep.join(' '), ids[v]]]; else if (!prep.length) more = [['is a', ids[v]], ['is', this.id.get(x)]]; }
  return { more, thing: ids[t], tie: [...pre, pre.length ? '_' : '', ...mid].filter(Boolean).join(' '), value: ids[v], phrase: w.slice(t + 1), pre };
};
P.indexFacets = function () { this.facetOf = new Map(this.facets.map((f, i) => [f[0] + '|' + f[1], i])); };
P.solid = function (w) { return this.own.n[w * 3] > 0 && !NOTHING.test(this.words[w]) || !!(this.values_ || (this.values_ = new Set(this.facets ? this.facets.map(f => f[1]) : []))).has(w); };        // a word that stands for something, rather than holding a sentence together
P.facet = function (tie, value) {                  // the cells for one property; new ones are grown the first time it comes up
  if (!this.facets) { this.facets = []; this.facetOf = new Map(); } const k = tie + '|' + value; let i = this.facetOf.get(k);
  if (i === undefined) { i = this.facets.length; this.facets.push([tie, value]); if (this.values_) this.values_.add(value); this.facetOf.set(k, i); if (i * 2 + 2 > this.R.prp.n) this.resize('prp', this.R.prp.n + 1500); }
  return i;
};
P.learnFacet = function (thing, tie, value, e = 0.5) {
  if (this.R.prp.loss >= 1 || !(thing > 2)) return; const i = this.facet(tie, value);
  if (PLACE.test(tie)) for (const f of this.facetsOf(thing)) if (PLACE.test(f.tie) && f.value !== value && !this.facetsOf(thing).some(g => g.tie === 'is a' && this.words[g.value] === 'country')) this.unlearn(thing, f.i);     // a thing is only ever in one place
  for (let q = 0; q < 3; q++) for (let d = 0; d < 2; d++) { this.own.add(thing * 3 + q, i * 2 + d, e, 1); this.whose.add(i * 2 + d, thing * 3 + q, e, 1); }
};
P.unlearn = function (thing, i) { for (let q = 0; q < 3; q++) for (let d = 0; d < 2; d++) { let k = this.own.at(thing * 3 + q, i * 2 + d); if (k >= 0) this.own.drop(thing * 3 + q, k); k = this.whose.at(i * 2 + d, thing * 3 + q); if (k >= 0) this.whose.drop(i * 2 + d, k); } };
P.noteFacts = function (ids, e = 0.5) { const p = this.takeApart(ids); if (p) for (const [t, v] of p.more || [[p.tie, p.value]]) this.learnFacet(p.thing, t, v, e); return p; };
P.takeStock = function () { const seen = new Set(); let n = 0; for (let c = 0; c < this.H; c++) { if (!(this.tag[c] > 0) || seen.has(c)) continue; const m = this.engram(c); m.index.forEach(i => seen.add(i)); if (this.noteFacts(m.ids, 1)) n++; } return n; };     // go over everything it remembers
/* a property heard once still leans on the hippocampus. Replays during sleep make it stand on its own */
P.facetsOf = function (x, inherit = false) {
  const out = [], T = this.own, c = x * 3; if (!this.facets || this.R.prp.loss >= 1) return out;
  for (let k = 0; k < T.n[c]; k++) { const j = T.to[c][k]; if (j % 2 || !this.alive(this.R.prp, j)) continue; if (T.w[c][k] < 0.6 && !this.alive(this.R.hip, j)) continue; const f = this.facets[j / 2]; out.push({ i: j / 2, tie: f[0], value: f[1], w: T.w[c][k], owners: this.whose.n[j] / 3, from: x }); } this.traffic += T.n[c];
  if (inherit) { const kinds = out.filter(f => f.tie === 'is a').map(f => f.value); for (const y of kinds) if (y !== x) for (const f of this.facetsOf(y)) if (!out.some(g => g.i === f.i || (g.value === f.value && /^can( not)?$/.test(g.tie) && /^can( not)?$/.test(f.tie)))) out.push({ ...f, w: f.w * 0.6, via: y }); }
  return out;
};
/* light up everything a thing is, so it can be compared (this is what the picture shows) */
P.light = function* (list) { this.phase = 'comparing'; for (const x of list) { this.burst('con', this.group('con', x)); this.step(); yield; for (const f of this.facetsOf(x)) { this.fire(this.R.prp, f.i * 2); this.fire(this.R.prp, f.i * 2 + 1); } if (this.rasterOn) for (let i = 0; i < 6; i++) this.sig('con', 'prp'); yield* this.run(6); } };
const telling = f => f.w / Math.sqrt(f.owners + 1);                       // a property only a few things have says more
P.shared = function (a, b) { const A = this.facetsOf(a, true), B = new Map(this.facetsOf(b, true).map(f => [f.i, f])); return A.filter(f => B.has(f.i)).map(f => ({ ...f, s: telling(f) })).sort((p, q) => q.s - p.s); };
P.unlike = function (a, b) {
  const A = this.facetsOf(a), B = this.facetsOf(b), out = [], inB = new Set(B.map(f => f.i)), inA = new Set(A.map(f => f.i));
  for (const f of A) { if (inB.has(f.i)) continue; const anti = B.find(g => g.value === f.value && ((f.tie === 'can' && g.tie === 'can not') || (f.tie === 'can not' && g.tie === 'can'))); if (anti) { out.push([f, anti, 3]); continue; }
    const g = B.filter(g => g.tie === f.tie && !inA.has(g.i) && this.sameSort(f.value, g.value)).sort((p, q) => q.w - p.w)[0]; if (g) out.push([f, g, 1 + telling(f) + telling(g)]); }
  return out.sort((p, q) => q[2] - p[2]);
};
P.sameSort = function (a, b) { if (a === b) return true; const k = x => new Set(this.facetsOf(x).filter(f => f.tie === 'is a').map(f => f.value)), A = k(a), B = k(b); if (!A.size || !B.size) return true; for (const x of A) if (B.has(x)) return true; return false; };     // red and blue are both colors; red and big are not the same sort of thing
P.affinity = function (a, b) { let s = 0; for (const f of this.shared(a, b)) s += f.s; return s; };
/* which of these does not belong? The one that shares least with the rest */
P.oddOne = function (l) { const s = l.map(x => l.reduce((t, y) => t + (y === x ? 0 : this.affinity(x, y)), 0)); const i = s.indexOf(Math.min(...s)); return { odd: l[i], rest: l.filter((_, j) => j !== i), clear: Math.min(...s.filter((_, j) => j !== i)) - s[i] }; };

/* ---------- putting a property into words ---------- */
P.wordsFor = function (f, asked) {                        // the way it was said when it was heard
  const T = this.cue, x = f.from; for (let k = T.n[x * 3] - 1; k >= 0; k--) { const m = this.engram(T.to[x * 3][k]), p = this.takeApart(m.ids); if (p && p.thing === x && !p.more && p.tie === f.tie && p.value === f.value) return { pre: m.ids.slice(0, m.ids.indexOf(x)).map(w => this.words[w]), post: p.phrase }; }
  if (!asked && this.facetOf) { const i = this.facetOf.get(f.tie + '|' + f.value), O = this.whose; if (i !== undefined) for (let k = 0; k < Math.min(24, O.n[i * 2]); k++) { const y = O.to[i * 2][k]; if (y % 3 || y / 3 === x) continue; const r = this.wordsFor({ ...f, from: y / 3 }, true); if (r) return { pre: [], post: r.post }; } }      // or the way it was said of something else
  if (asked) return null;
  return { pre: [], post: [...(this.words[f.from] === 'i' ? f.tie.replace(/^is\b/, 'am') : f.tie).split(' ').filter(w => w !== '_').map((w, i, l) => w === 'a' && i === l.length - 1 && /^[aeiou]/.test(this.words[f.value]) ? 'an' : w), this.words[f.value]] };
};
P.plural_ = function (v) { if (v === 'is' || v === 'am') return 'are'; if (v === 'has') return 'have'; const w = this.id.get(v); if (/s$/.test(v)) for (const c of [v.slice(0, -1), v.slice(0, -2), v.slice(0, -3) + 'y']) if (this.id.has(c) && this.akin(w, this.id.get(c))) return c; return v; };
P.sayBoth = function (f) { const { post } = this.wordsFor(f), v = this.plural_(post[0]); return v === 'are' ? ['they', 'are', 'both', ...post.slice(1)] : ['they', 'both', v, ...post.slice(1)]; };
P.sayOne = function (f, name) { const { pre, post } = this.wordsFor(f); return name ? [...(pre.length ? pre : []), this.words[f.from], ...post] : ['it', ...post]; };
P.operands = function (ids) { return [...new Set(ids)].filter(x => x > 2 && !this.common(x) && this.facetsOf(x).length > 0 && !/^(i|you|we|me|tell|people|capital|color|is|what|different|alike|common|difference|same|belong|odd|one|which|like|between|fit|about|know|describe)$/.test(this.words[x])); };
const REPLY = {
  *alike(l) { const [a, b] = l; if (!(b > 2)) return null; yield* this.light([a, b]); const s = this.shared(a, b).slice(0, 2); if (!s.length) return ['nothing', 'i', 'know', 'of']; return s.flatMap((f, i) => i ? ['and', ...this.sayBoth(f)] : this.sayBoth(f)); },
  *differ(l) { const [a, b] = l; if (!(b > 2)) return null; yield* this.light([a, b]); const d = this.unlike(a, b)[0]; return d ? [...this.sayOne(d[0], true), 'but', ...this.sayOne(d[1], true)] : null; },
  *odd(l) { if (l.length < 3) return null; yield* this.light(l); const o = this.oddOne(l); if (!(o.clear > 0.001)) return null; const why = this.shared(o.rest[0], o.rest[1])[0]; return ['the', this.words[o.odd], ...(why ? ['because', 'the', 'others', ...(() => { const b = this.sayBoth(why); return [b[0] === 'they' && b[1] === 'are' ? 'are' : 'both', ...b.slice(b[1] === 'are' ? 2 : 2)]; })()] : [])]; },
  *about(l, all) { const x = l[0] || (all.some(w => /^(i|myself|me)$/.test(this.words[w])) ? this.id.get('i') : 0); if (!(x > 2)) return null; yield* this.light([x]); const F = this.facetsOf(x).filter(f => !f.tie.includes('_')).sort((p, q) => (q.tie === 'is a') - (p.tie === 'is a') || telling(q) - telling(p)).slice(0, 3); return F.length ? F.flatMap((f, i) => i ? [i === F.length - 1 ? 'and' : ',', ...this.sayOne(f, this.words[x] === 'i')] : this.sayOne(f, true)) : null; },
};
P.compare = function* (kind, ids) { return yield* REPLY[kind].call(this, this.operands(ids), ids); };

/* ---------- what sort of property a question is after ---------- */
P.frame = function (ids, x) { return ids.map(w => w === x ? '_' : this.words[w]).filter(w => !/^(a|an|the|now|just)$/.test(w)).map(w => /^(are|am)$/.test(w) ? 'is' : w).join(' '); };
P.subjectOf = function (ids) { const l = this.operands(ids); if (l.length) return l.sort((a, b) => this.fan(a) - this.fan(b))[0]; const i = this.id.get('i'); return ids.includes(i) && this.facetsOf(i).length ? i : -1; };
/* a question and its answer were heard together: remember which property answers this sort of question */
P.learnWant = function (q, s) {
  const p = this.takeApart(s); if (!p) return; const ps = p.more ? p.more.filter(e => e[1] === p.value) : [[p.tie, p.value]]; /* the answer is what the sentence ends on */ this.wants = this.wants || new Map();
  for (const x of [p.thing, p.value]) { if (!q.includes(x)) continue; for (const [t, v] of ps) { if (x !== p.thing && x !== v) continue; if (x === p.thing && q.includes(v)) continue; const f = this.frame(q, x), k = x === p.thing ? t : '^' + t, m = this.wants.get(f) || {}; for (const j in m) m[j] *= 0.95; m[k] = +((m[k] || 0) + 1).toFixed(2); this.wants.set(f, m); if (x === p.thing) { const g = 'v:' + f, c = this.wants.get(g) || {}; c[v] = (c[v] || 0) + 1; this.wants.set(g, c); } } return; }
};
P.wanted = function (ids, x) { const m = this.wants && this.wants.get(this.frame(ids, x)); if (!m) return null; const l = Object.entries(m).sort((a, b) => b[1] - a[1]); const all = l.reduce((s, e) => s + e[1], 0); return all < 1.5 ? null : l.filter(e => e[1] > all * 0.12); };
/* the thing lights its properties, the question lights the sort it is after; where both meet is the answer */
P.lookUp = function (ids) {
  if (!this.deep || !this.wants || this.R.prp.loss >= 1) return null; const x = this.subjectOf(ids); if (!(x > 2)) return null; const want = this.wanted(ids, x); if (!want) return null;
  const usual = this.wants.get('v:' + this.frame(ids, x)) || {}, few = Object.keys(usual).length < 14; let best = null; for (const [t, w] of want) {       // colors are picked from a short list; places are not
    if (t[0] === '^') { const i = this.facetOf.get(t.slice(1) + '|' + x); if (i === undefined) continue; const T = this.whose, l = []; for (let k = 0; k < T.n[i * 2]; k++) if (T.to[i * 2][k] % 3 === 0) l.push(T.to[i * 2][k] / 3); if (l.length) { const y = l[l.length - 1]; if (!best || w > best.w) best = { w, f: this.facetsOf(y).find(f => f.i === i) }; } }
    else for (const f of this.facetsOf(x)) if (f.tie === t && f.value !== x) { const s = w * (0.5 + f.w) * (few && !usual[f.value] ? 0.1 : 1); if (!best || s >= best.w) best = { w: s, f }; }
  }
  if (best) return { x, want, f: best.f };
  // not something it knows of the thing itself. Does it follow from what the thing is, or where it is, or whatever else it is tied to?
  const asked = this.askedOf(ids, x), seen = new Set([x]); let edge = [{ x, p: 1, path: [] }];
  for (let d = 0; d < 7 && edge.length; d++) { const next = []; let hit = null;
    for (const e of edge) for (const f of this.facetsOf(e.x)) { const y = f.value; if (seen.has(y) || y === e.x) continue; const p = e.p * this.trust(this.tieKey(f.tie), asked); if (p < (d ? 0.22 : 0.3)) continue;
      const g = this.facetsOf(y).filter(g => want.some(([t]) => t === g.tie) && (!few || usual[g.value]) && g.value !== x).sort((a, b) => b.w - a.w)[0], step = { x: y, p, path: [...e.path, { ...f, asked }] }; if (g) { if (!hit || p > hit.p) hit = { p, f: g, path: step.path }; } else next.push(step); }
    if (hit) return { x, want, f: hit.f, path: hit.path }; next.sort((a, b) => b.p - a.p); edge = next.slice(0, 20); edge.forEach(e => seen.add(e.x)); }
  return { x, want, f: null };
};
P.tieKey = function (t) { return t.split(' ').filter(w => w !== '_').map(w => this.id.get(w)).join('_'); };
P.askedOf = function (ids, x) { const l = ids.filter((w, i) => i && w !== x && !/^(does|do|is|are|am|a|an|the|in|on|of|can|did|for|with)$/.test(this.words[w])); return l.length ? l[l.length - 1] : 0; };
/* ---------- a guess: things that share its properties usually have this one too ---------- */
P.suppose = function (ids) {
  const w = ids.map(x => this.words[x]), l = this.operands(ids).filter(x => x !== ids[0]); if (!l.length) return null; const x = l.sort((a, b) => this.fan(a) - this.fan(b))[0], mine = this.facetsOf(x); if (mine.length < 2) return null;
  const isA = /^(is|are|am)$/.test(w[1]) && w[0] === 'what' && ids.length <= 4, verbs = ids.filter((y, i) => i && y !== x && !/^(does|do|is|are|a|an|the|can|in|on)$/.test(this.words[y]));
  const fits = tie => isA ? tie === 'is a' : verbs.length && verbs.every(v => tie.split(' ').some(t => { const z = this.id.get(t); return z === v || (z > 2 && this.akin(z, v)); })); if (!isA && !verbs.length) return null;
  if (mine.some(f => fits(f.tie))) return null;                          // it knows; no need to guess
  const near = new Map(); for (const f of mine) { const T = this.whose, c = f.i * 2, g = telling(f); for (let k = 0; k < T.n[c]; k++) if (T.to[c][k] % 3 === 0) { const y = T.to[c][k] / 3; if (y !== x) near.set(y, (near.get(y) || 0) + g); } }
  const votes = new Map(); let all = 0, tie = null; for (const [y, s] of [...near].sort((p, q) => q[1] - p[1]).slice(0, 25)) for (const f of this.facetsOf(y)) if (fits(f.tie)) { votes.set(f.value, (votes.get(f.value) || 0) + s * s); all += s * s; tie = f; }
  if (!tie) return null; const top = [...votes].sort((p, q) => q[1] - p[1])[0]; if (top[1] / all < 0.3) return null;
  return { x, value: top[0], sure: top[1] / all, like: [...near].sort((p, q) => q[1] - p[1])[0][0], f: { ...tie, value: top[0] } };
};
Brain.COMPARE = Object.keys(REPLY);
if (typeof module !== 'undefined' && module.exports) module.exports = Brain;
})(typeof self !== 'undefined' ? self : globalThis);
