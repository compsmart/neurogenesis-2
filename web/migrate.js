/* Reads a brain saved by an earlier version of this page and lists the sentences it had stored,
   so they can be taught to the current one. */
(function (root) {
'use strict';
const LAYOUT = {
  1: { skip: [800, 800, 5000, 4000, 2400], hip: 10000, tracts: [['read', 800], ['assoc', 2400], ['hint', 5000], ['kin', 2400], ['cue', 2400], ['said', 2400], ['pcue', 5000], ['mcue', 90], ['rec', 10000], ['chain', 10000], ['hcon', 10000], ['hbro', 10000]] },
  2: { skip: [900, 900, 900, 900, 5000, 4000, 2700], hip: 12000, tracts: [['read', 800], ['assoc', 2700], ['hint', 5000], ['mean', 2700], ['alike', 3000], ['kin', 2700], ['cue', 2700], ['said', 2700], ['pcue', 5000], ['retort', 4000], ['mcue', 90], ['rec', 12000], ['chain', 12000], ['hcon', 12000], ['hbro', 12000]] },
};
LAYOUT[3] = LAYOUT[2];
function oldFacts(bytes) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length); let o = 0;
  const u32 = n => { const a = new Uint32Array(buf, o, n); o += n * 4; return a; }, f32 = n => { const a = new Float32Array(buf, o, n); o += n * 4; return a; }, pad = x => x + (4 - x % 4) % 4;
  const hl = u32(1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o, hl))); o += hl; const L = LAYOUT[head.v]; if (!L) return [];
  for (const n of L.skip) f32(n); const H = L.hip, tag = f32(H); u32(H);
  const T = {}; for (const [name, np] of L.tracts) {
    f32(1); const size = u32(1)[0], n = new Uint16Array(buf, o, np); o += pad(np * 2); const to = new Uint16Array(buf, o, size); o += pad(size * 2); o += pad(size);
    const at = []; let p = 0; for (let i = 0; i < np; i++) { at.push(to.subarray(p, p + n[i])); p += n[i]; } T[name] = at;
  }
  const seen = new Set(), out = [];
  for (let c = 0; c < H; c++) {
    if (tag[c] <= 0 || seen.has(c)) continue;
    let cells = [c, ...T.rec[c]]; cells.forEach(x => seen.add(x)); const words = [];
    for (let g = 0; g < 24; g++) {
      const next = new Set(); for (const x of cells) for (const y of T.chain[x]) if (!seen.has(y)) next.add(y); if (!next.size) break;
      cells = [...next]; cells.forEach(x => seen.add(x)); const m = new Map(); for (const x of cells) for (const y of T.hbro[x]) { const w = y / 3 | 0; m.set(w, (m.get(w) || 0) + 1); }
      const w = [...m].sort((a, b) => b[1] - a[1])[0]; if (!w || w[0] < 3) break; words.push(head.words[w[0]]);
    }
    if (words.length > 1) out.push(words.join(' '));
  }
  return out;
}
if (typeof module !== 'undefined' && module.exports) module.exports = oldFacts; else root.oldFacts = oldFacts;
})(typeof self !== 'undefined' ? self : globalThis);
