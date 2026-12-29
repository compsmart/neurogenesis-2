/* Where the cells sit. A dot stands for a handful of cells; the gaps between dots form the folds. */
(function (root) {
'use strict';
const GW = 366, GH = 274, Z = 1.2;             // the drawing is laid out on a 304 x 228 sketch and scaled up
const outline = [[30,132],[17,108],[15,80],[29,50],[60,25],[104,11],[152,6],[200,13],[244,34],[274,66],[284,100],[274,126],[250,139],[214,143],[192,153],[164,169],[126,178],[92,175],[72,163],[64,149],[46,143]];
function curve(p, x, y) {                         // even-odd test against a smoothed outline
  let inside = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside;
}
function smooth(p) { for (let k = 0; k < 3; k++) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } p = o; } return p; }
function build(regions) {
  let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const P = smooth(outline.map(([x, y]) => [(150 + (x - 150) * 1.06) * Z, (94 + (y - 92) * 1.06) * Z])), owner = new Int8Array(GW * GH).fill(-1), idx = {}; regions.forEach((r, i) => idx[r.name] = i);
  const all = regions.reduce((a, r) => a + r.n + r.ni, 0), PER = all / 50000, need = regions.map(r => Math.round((r.n + r.ni) / PER));      // about fifty thousand dots stand for however many cells there are
  // folds: ridged value noise
  const gq = 40, gr = Array.from({ length: gq * gq }, rnd), vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), g = (a, b) => gr[((b % gq + gq) % gq) * gq + ((a % gq + gq) % gq)]; return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v; };
  const fold = (x, y) => { const w = vn(x / 30 + 9, y / 30) * 2; return Math.abs(vn(x / 11 + w, y / 9 - w) - 0.5) * 2 + 0.2 * Math.abs(vn(x / 5, y / 5 + 20) - 0.5); };
  const cortex = [], core = [];
  const cx = 150, cy = 98, HR = 1.27;
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const k = gy * GW + gx, x = gx / Z, y = gy / Z;
    if (curve(P, gx, gy)) {
      const a = Math.atan2((y - cy) / 40, (x - cx) / 70), r = Math.hypot((x - cx) / 70, (y - cy) / 40), wob = 0.03 * Math.sin(a * 7);
      const gap = a > 0.18 && a < 0.62;            // the open mouth of the curl
      if (r < HR + wob && r > 0.42 && !gap) owner[k] = idx.hip;
      else if (r <= 0.42 || (gap && r < 0.7)) core.push(k);
      else if (r > HR + 0.05 + wob || gap) cortex.push(k);
    } else {
      const dx = (x - 238) / 47, dy = (y - 178) / 32; if (dx * dx + dy * dy < 1 && y > 150) owner[k] = idx.cer;
      else if (x > 166 + (y - 150) * 0.22 && x < 180 + (y - 150) * 0.2 && y > 158 && y < 224) owner[k] = idx.mod;
    }
  }
  const share = (px, seeds) => {                   // weighted Voronoi whose areas are pushed to match each region's cell count
    const tot = seeds.reduce((a, q) => a + need[idx[q[0]]], 0), wt = seeds.map(() => 0); let lab;
    for (let it = 0; it < 70; it++) {
      lab = new Int8Array(px.length); const cnt = seeds.map(() => 0);
      px.forEach((k, i) => { const x = k % GW / Z, y = (k / GW | 0) / Z; let b = 0, m = 1e9; seeds.forEach((q, j) => { const d = Math.hypot((x - q[1]) * (q[3] || 1), (y - q[2]) * (q[4] || 1)) - wt[j]; if (d < m) { m = d; b = j; } }); lab[i] = b; cnt[b]++; });
      seeds.forEach((q, j) => { wt[j] += (need[idx[q[0]]] / tot - cnt[j] / px.length) * 160 * (it < 40 ? 1 : 0.4); });
    }
    px.forEach((k, i) => { owner[k] = idx[seeds[lab[i]][0]]; });
  };
  share(cortex, [['pfc', 26, 76], ['bro', 62, 118], ['seq', 160, 14, 0.62], ['vis', 280, 108], ['wer', 238, 116], ['ang', 212, 42, 1, 1.5], ['prp', 122, 178, 0.9], ['eye', 262, 134], ['mot', 112, 20, 1.4], ['con', 150, 172, 0.7], ['hub', 92, 186]]);
  { core.sort((a, b) => (a % GW) - (b % GW)); let q = 0; const tot = need[idx.acc] + need[idx.str] + need[idx.amy]; for (const n of ['acc', 'str', 'amy']) { const m = Math.ceil(core.length * need[idx[n]] / tot); for (let e = Math.min(core.length, q + m); q < e; q++) owner[core[q]] = idx[n]; } }
  // line between regions, then the folds, take the leftover pixels
  const info = [], dots = regions.map((r, i) => {
    const px = []; for (let k = 0; k < owner.length; k++) if (owner[k] === i) { const e = [1, -1, GW, -GW].some(d => owner[k + d] !== i && owner[k + d] >= 0); px.push([k, fold(k % GW / Z, (k / GW | 0) / Z) + (e ? -0.9 : 0) + rnd() * 0.02]); }
    const keep = px.sort((a, b) => b[1] - a[1]).slice(0, Math.min(need[i], Math.round(px.length * 0.72))).map(p => p[0]);
    let sx = 0, sy = 0; for (const p of keep) { sx += p % GW; sy += p / GW | 0; } sx /= keep.length; sy /= keep.length; if (r.name === 'hip') { sx = 142; sy = 98; }
    // nearest the middle first, in small clumps, so a young region is a small patch that spreads as it grows
    const near = new Map(keep.map(p => [p, Math.hypot(p % GW - sx, (p / GW | 0) - sy) + 26 * vn(p % GW / 7, (p / GW | 0) / 7 + i)]));
    return { px: Uint32Array.from(keep.sort((a, b) => near.get(a) - near.get(b))), per: (r.n + r.ni) / keep.length, x: sx, y: sy };
  });
  regions.forEach((r, i) => info.push({ name: r.name, x: dots[i].x, y: dots[i].y }));
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  /* which dot each cell shines through. Called again whenever the brain has grown */
  const place = list => {
    const pos = new Uint32Array(list.reduce((a, r) => a + r.n + r.ni, 0)), used = [];
    list.forEach((r, i) => {
      const d = dots[i], n = r.n + r.ni, m = Math.max(1, Math.min(d.px.length, Math.round(n / d.per)));
      let st = 7919 % m || 1; while (gcd(st, m) > 1) st++;                                // neighbouring cells land on scattered dots
      for (let q = 0; q < n; q++) pos[r.base + q] = d.px[(q * m / n | 0) * st % m]; used.push(m);
    });
    return { pos, used };
  };
  return { GW, GH, place, dots, owner, info };
}
const A = { build, GW, GH }; if (typeof module !== 'undefined' && module.exports) module.exports = A; else root.Atlas = A;
})(typeof self !== 'undefined' ? self : globalThis);
