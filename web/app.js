'use strict';
{
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const REG = {
  vis: ['Sight', 'visual cortex', 'Reads your letters, two at a time.', [96, 196, 190]],
  wer: ['Words', "Wernicke's area", 'Recognises whole words. New words recruit fresh cells here.', [240, 176, 82]],
  con: ['Meaning', 'temporal cortex', 'One small cluster per word, wired to everything the word goes with.', [236, 122, 98]],
  hub: ['Likeness', 'temporal pole', 'Cells shared between words used alike. Lets it guess by resemblance.', [244, 148, 84]],
  pfc: ['Focus', 'prefrontal cortex', 'Keeps your sentence in mind while it searches.', [244, 214, 120]],
  hip: ['Memory', 'hippocampus', 'Stores each sentence in one go and replays it at night.', [112, 200, 150]],
  acc: ['Checking', 'cingulate cortex', 'Weighs how well a memory answers the question.', [250, 232, 205]],
  str: ['Choice', 'striatum', "Picks an answer or a way to keep thinking. Moves it invents get cells here.", [202, 140, 222]],
  seq: ['Order', 'parietal cortex', 'Fires for one word right after another. Predicts the next.', [222, 140, 172]],
  cer: ['Rhythm', 'cerebellum', 'Fires for exact runs of three words, sharpening the next-word guess.', [166, 190, 116]],
  bro: ['Speech', "Broca's area", 'Word clusters race here; the first to fire gets said.', [244, 104, 134]],
  amy: ['Mood', 'amygdala', 'Links words to joy or fear, and colours how it feels.', [255, 84, 72]],
  mod: ['Drive', 'brainstem', 'Releases dopamine, noradrenaline and acetylcholine.', [168, 190, 226]],
};
const SPOT = { vis: [91.5, 42], wer: [81, 57], con: [60, 72], hub: [27, 73], pfc: [12, 27], hip: [55, 28], acc: [45, 42], seq: [54, 10], cer: [79, 80], bro: [14, 47], amy: [65, 48], mod: [60, 95] };
const PHASE = { rest: 'Resting', reading: 'Listening', storing: 'Storing it in the hippocampus', remembering: 'Searching its memory', deciding: 'Deciding how to answer', comparing: 'Asking itself what this resembles', speaking: 'Speaking', asleep: 'Asleep, replaying the day', dreaming: 'Dreaming' };

/* ---------- picture ---------- */
let brain = new Brain(5);
const map = Atlas.build(brain.list), { GW, GH, pos } = map, cx = $('cv').getContext('2d'), rx = $('ras').getContext('2d');
const img = cx.createImageData(GW, GH), px = new Uint32Array(img.data.buffer), heat = new Float32Array(brain.N), regOf = new Uint8Array(brain.N), names = brain.list.map(r => r.name), mid = {};
brain.list.forEach((r, i) => regOf.fill(i, r.base, r.base + r.n + r.ni)); map.info.forEach(i => { if (i.x) mid[i.name] = i; });
mid.hip = { x: 142, y: 98 };
const rgb = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0, BG = rgb(43, 20, 32), SH = names.map(n => { const c = REG[n][3], t = []; for (let i = 0; i < 64; i++) { const h = i / 63, k = 0.46 + 0.54 * Math.min(1, h * 1.8), w = Math.max(0, h - 0.5) * 1.7; t.push(rgb(...c.map((v, j) => { const base = [43, 20, 32][j] * (1 - k) + v * k; return Math.min(255, base + (255 - base) * w) | 0; }))); } return Uint32Array.from(t); }), DEAD = rgb(24, 10, 18);
let onscreen = true; const eye = new IntersectionObserver(e => { onscreen = e[0].isIntersecting; }); eye.observe($('cv'));
let packets = [], blink = [], lit = [];
function paint() {
  px.fill(BG);
  for (let c = 0; c < heat.length; c++) { const h = heat[c]; px[pos[c]] = SH[regOf[c]][h * 63 | 0]; if (h > 0.004) heat[c] = h * (calm ? 0.93 : 0.86); else heat[c] = 0; }
  for (const c of lit) { const p = pos[c], s = SH[regOf[c]][30]; for (const d of [1, -1, GW, -GW]) if (px[p + d] !== BG) px[p + d] = s; } for (const c of lit) px[pos[c]] = SH[regOf[c]][63];
  for (const r of brain.list) if (r.loss) for (let c = 0; c < r.n; c++) if (!brain.alive(r, c)) px[pos[r.base + c]] = DEAD;
  for (const w of brain.hold) for (let k = 0; k < 2; k++) { const c = brain.R.pfc.base + w * 2 + k; heat[c] = Math.max(heat[c], 0.75); }
  if (blink.length) { const on = calm || performance.now() % 700 < 420; for (const c of blink) { const p = pos[c]; if (on) { px[p] = 0xffffffff; for (const d of [1, -1, GW, -GW]) if (blink.length < 40) px[p + d] = 0xff8ae0ff; } } }
  packets = packets.filter(q => { const a = mid[q.a], b = mid[q.b], t = (q.t += 0.075), u = 1 - t, mx = (a.x + b.x) / 2 + q.o, my = (a.y + b.y) / 2 - 16 + q.o; const x = u * u * a.x + 2 * u * t * mx + t * t * b.x | 0, y = u * u * a.y + 2 * u * t * my + t * t * b.y | 0; if (x > 0 && y > 0 && x < GW - 1 && y < GH - 1) { const k = y * GW + x, c = SH[names.indexOf(q.a)][60]; px[k] = px[k + 1] = c; } return t < 1; });
  cx.putImageData(img, 0, 0);
}
function scroll(sp) {                             // spike raster: one row per region, newest at the right
  rx.drawImage($('ras'), -1, 0); rx.fillStyle = '#1f0d17'; rx.fillRect(GW - 1, 0, 1, 48);
  const n = {}; for (const c of sp) { const r = regOf[c]; n[r] = (n[r] || 0) + 1; }
  order.forEach((name, row) => { const r = names.indexOf(name), k = n[r]; if (k) { rx.fillStyle = `rgba(${REG[name][3]},${Math.min(1, 0.35 + k / 12)})`; rx.fillRect(GW - 1, row * 3.6 + 0.5 | 0, 1, 3); } });
}
const order = Object.keys(REG);
for (const [n, [x, y]] of Object.entries(SPOT)) { const s = document.createElement('span'); s.textContent = n === 'acc' ? 'Choice' : REG[n][0]; s.style.left = x + '%'; s.style.top = y + '%'; $('map').append(s); }

/* ---------- running it ---------- */
const jobs = []; let job = null, flat = false, speed = 1, debt = 0, ready = false, spikesSeen = 0, shown = '';
function add(gen, o = {}) { jobs.push({ gen, ...o }); }
function frame() {
  requestAnimationFrame(frame);
  if (!ready) return paint();
  if (!job && !jobs.length && !onscreen) return;
  if (!job && jobs.length) { job = jobs.shift(); job.g = job.gen(); }
  brain.rasterOn = true; brain.raster.length = 0; brain.flows.length = 0;
  if (job) {
    const t0 = performance.now(); let n = 0; debt += speed;
    while (job) {
      if (job.fast ? performance.now() - t0 > 13 : debt < 1 || performance.now() - t0 > 20) break;
      if (!job.fast) debt--; else if (++n % 40 === 0) { if (brain.raster.length > 4000) brain.raster.length = 0; brain.flows.length = 0; }
      const r = job.g.next(); if (r.done) { const j = job; job = null; brain.settle2(); j.done && j.done(r.value); }
    }
    if (debt > 30) debt = 0;
  } else if (!document.hidden) brain.idle();
  const sp = brain.raster; for (const c of sp) heat[c] = 1; lit = sp;
  if (!calm) for (let i = 0; i < brain.flows.length && packets.length < 70; i += 2) if (Math.random() < 0.3 && mid[brain.flows[i]] && mid[brain.flows[i + 1]]) packets.push({ a: brain.flows[i], b: brain.flows[i + 1], t: 0, o: Math.random() * 18 - 9 });
  paint(); scroll(sp); crackle(sp.length);
  const ph = job && job.label ? job.label : PHASE[brain.phase]; if (ph !== shown) { shown = ph; $('phase').textContent = ph === 'Resting' ? `Resting. ${brain.N.toLocaleString('en')} cells, ${brain.synapses().toLocaleString('en')} learned synapses` : ph; }
}
Brain.prototype.settle2 = function () { const t = this.trial, q = this.lastQ; this.settle(); this.trial = t; this.lastQ = q; };

/* ---------- sound: spikes as vinyl crackle, words as soft plucks ---------- */
let au = null, bus, noiseBuf, chord = 0, nextChord = 0;
$('snd').onclick = () => {
  if (au) { au.close(); au = null; $('snd').textContent = 'Sound off'; return; }
  try { au = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const lp = au.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; bus = au.createGain(); bus.gain.value = 0.5; bus.connect(lp).connect(au.destination);
  noiseBuf = au.createBuffer(1, 400, au.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < 400; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 40);
  nextChord = au.currentTime + 0.1; $('snd').textContent = 'Sound on';
};
function tone(f, t, len, vol, type = 'triangle') { const o = au.createOscillator(), g = au.createGain(); o.type = type; o.frequency.value = f; o.detune.value = Math.random() * 14 - 7; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g).connect(bus); o.start(t); o.stop(t + len); }
function crackle(n) {
  if (!au) return; const t = au.currentTime;
  for (let i = 0; i < Math.min(3, n / 14); i++) { const s = au.createBufferSource(), g = au.createGain(); s.buffer = noiseBuf; s.playbackRate.value = 0.5 + Math.random(); g.gain.value = 0.05 + Math.random() * 0.12; s.connect(g).connect(bus); s.start(t + Math.random() * 0.016); }
  if (t > nextChord - 0.1) { const sad = brain.mood < -0.12, set = sad ? [[53, 56, 60, 63], [50, 53, 57, 60], [48, 51, 55, 58], [51, 55, 58, 62]] : [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]; set[chord++ % 4].forEach((m, i) => tone(440 * 2 ** ((m - 69) / 12), nextChord + i * 0.03, 3.6, 0.07)); nextChord += 3.4; }
}
const pluck = w => { if (au) { let h = 0; for (const c of w) h = h * 31 + c.charCodeAt(0) >>> 0; tone(440 * 2 ** (([0, 2, 4, 7, 9, 12, 14, 16][h % 8] - 9) / 12), au.currentTime, 0.7, 0.16); } };

/* ---------- talking ---------- */
let words = [];
const sayBox = (html, hear) => { $('say').className = hear ? 'hear' : ''; $('say').innerHTML = html; };
function hearing(list, i) { sayBox(list.map((w, k) => k === i ? `<i>${esc(w)}</i>` : esc(w)).join(' '), true); }
const part = c => c.m.edit === 1 ? `dropped “${c.from}”` : c.m.to === 0 ? `went from ${c.from} to ${c.to}` : c.m.to === 1 ? `thought of ${c.to}, which is like ${c.from}` : c.m.to === 2 ? `read “${c.from}” as “${c.to}”` : `went from ${c.from} to ${c.to}, which go together`;
const via = r => r.chain && r.chain.length ? `No memory settled it, so it used its own moves: it ${r.chain.map(part).join(', then ')}. ` : '';
const KIND = {
  stored: r => r.stored ? `New memory: ${r.stored.cells} hippocampus cells, ${r.stored.synapses} new synapses.` : r.known ? 'It already knew that, so the memory got stronger.' : brain.R.mod.loss > 0.7 ? 'Nothing was stored: no acetylcholine from the brainstem.' : 'Nothing was stored: no working hippocampus.',
  reminded: r => (r.stored ? `New memory: ${r.stored.cells} cells. ` : r.known ? 'It already knew that. ' : '') + 'It reminded it of something else.',
  tell: r => via(r) || `Recalled in ${r.ms} ms of brain time.`, yes: r => via(r) || `Recalled “${r.memory}” in ${r.ms} ms, then chose to agree.`, no: r => via(r) || `Recalled “${r.memory}” in ${r.ms} ms, then chose to disagree.`,
  dunno: r => r.memory ? `The closest memory was “${r.memory}”, too poor a fit to use.` : 'Nothing in memory came close.', story: () => 'One memory set off the next.',
  cortex: () => 'No memory surfaced, so cortex guessed from word habits alone.', blind: () => 'The words never got through.', silence: () => '',
};
function entry(q) { const li = document.createElement('li'); li.innerHTML = `<div class="q">${esc(q)}</div><div class="a"></div><p class="w"></p>`; $('log').prepend(li); while ($('log').children.length > 30) $('log').lastChild.remove(); return li; }
function send(text, then) {
  const li = entry(text); let heard = 0; const tk = Brain.tokens(text); words = [];
  add(() => { hearing(tk, 0); packets.length = 0; document.querySelectorAll('#log .row').forEach(e => e.remove()); return brain.turn(text, { gap: 6, onHear: () => hearing(tk, ++heard), onSay: w => { if (w === '|') words.push('. '); else { words.push(w); pluck(w); } sayBox(esc(words.join(' ').replace(/ \. /g, '. '))); } }); }, {
    done(r) {
      const t = r.text || '(silence)'; sayBox(esc(t)); li.querySelector('.a').textContent = t; li.querySelector('.w').textContent = (KIND[r.kind] || (() => ''))(r) + (r.newWords.length && r.kind !== 'dunno' ? ` New ${r.newWords.length > 1 ? 'words' : 'word'}: ${r.newWords.join(', ')}.` : '');
      if (brain.trial && r.text) { const row = document.createElement('div'); row.className = 'row'; row.innerHTML = '<button>Good answer</button><button>Wrong</button>'; [1, -1].forEach((v, i) => row.children[i].onclick = () => { row.remove(); add(() => brain.feedback(v), { done: () => { li.querySelector('.w').textContent += v > 0 ? ' Praised: dopamine strengthened what it just did.' : ' Scolded: that link is weaker now. Tell it the right answer, or ask again.'; after(); } }); }); li.append(row); }
      after(); then && then(r);
    } });
}
function after() { const s = brain.sleepy; $('tired').textContent = s > 0.75 ? 'It is worn out.' : s > 0.3 ? 'Getting tired.' : ''; keep(); }
$('ask').onsubmit = e => { e.preventDefault(); const v = $('msg').value.trim(); if (!v || !ready || flat) return; $('msg').value = ''; guess(); v.match(/[^.!?\n]+[.!?]*/g).slice(0, 6).forEach(s => /[a-z0-9]/i.test(s) && send(s.trim())); $('tip').hidden = true; };
const TRY = ['bella is a poodle', 'what does bella eat?', 'can bella fly?', 'what do cows eat?', 'ana is a pilot', 'what does ana fly?', 'what is a swan?', 'the dragon eats rocks', 'what does the dragon eat?', 'can a penguin fly?', 'how are you?', 'tell me about the moon', 'is ice hot?', 'what do you like?', 'who flies a plane?', 'what comes after six?', 'what is a zebra?'];
$('chips').innerHTML = TRY.map(t => `<button>${t}</button>`).join(''); [...$('chips').children].forEach(b => b.onclick = () => ready && !flat && send(b.textContent));
function guess() {                                // live next-word odds for whatever is in the box
  const v = $('msg').value, tk = Brain.tokens(v), box = $('next'); if (!ready || job || jobs.length) { box.textContent = ''; return; }
  const ask = Brain.asks(v, tk) || !tk.length, e = brain.peek(Brain.flip(tk), ask && tk.length).slice(0, 3).filter(x => x.p > 0.02);
  box.textContent = e.length ? 'It expects next: ' : tk.length ? 'It has no idea what comes next.' : '';
  e.forEach(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${x.word} ${Math.round(x.p * 100)}%`; b.onclick = () => { $('msg').value = (v.trim() + ' ' + x.word).trim() + ' '; guess(); $('msg').focus(); }; box.append(b); });
}
$('msg').oninput = guess;
$('speed').onclick = () => { speed = speed === 1 ? 6 : speed === 6 ? 0.15 : 1; $('speed').textContent = { 1: 'Normal speed', 6: 'Fast speed', 0.15: 'Slow motion' }[speed]; };
function nap(n, dream, then) {
  let k = 0; add(() => brain.sleep(n, { gap: 0, dream, onReplay: t => { if (k++ % 3 === 0) sayBox(esc(t), true); }, onDream: t => { sayBox(esc(t) + '…'); dreams.push(t); } }), { speed: 1, done(r) { sayBox(''); const li = entry('It slept.'); li.querySelector('.a').textContent = dreams.length ? 'dreamt: ' + dreams.join('; ') : ''; li.querySelector('.w').textContent = r ? `${r} memories replayed into cortex.` : 'With no hippocampus there was nothing to replay.'; dreams = []; after(); then && then(); } });
}
let dreams = [];
$('sleep').onclick = () => { if (!ready || flat) return; const s = speed; speed = Math.max(speed, 8); nap(110, 3, () => { speed = s; }); };

/* ---------- damage ---------- */
$('regs').innerHTML = order.map(n => { const r = brain.R[n]; return `<div><b style="color:rgb(${REG[n][3]})">${REG[n][0]}</b><input id="d-${n}" type="range" min="0" max="100" step="10" value="0" aria-label="Damage to ${REG[n][0]}"><output id="t-${n}">Healthy</output><p>${esc(REG[n][2])} <span style="color:var(--soft)">${esc(REG[n][1][0].toUpperCase() + REG[n][1].slice(1))}, ${(r.n + r.ni).toLocaleString('en')} cells.</span></p></div>`; }).join('');
function hurt(n, v) { brain.R[n].loss = v / 100; $('d-' + n).value = v; $('t-' + n).textContent = v ? v === 100 ? 'Silenced' : v + '% lost' : 'Healthy'; keep(); }
order.forEach(n => $('d-' + n).oninput = e => hurt(n, +e.target.value));
$('heal').onclick = () => order.forEach(n => hurt(n, 0));
$('cv').onclick = e => {
  const b = $('cv').getBoundingClientRect(), x = (e.clientX - b.left) / b.width * GW | 0, y = (e.clientY - b.top) / b.height * GH | 0, o = map.owner[y * GW + x]; if (o < 0 || !ready) { $('tip').hidden = true; return; }
  const n = names[o], off = brain.R[n].loss === 1; $('tip').hidden = false; $('tip').innerHTML = `<b>${REG[n][0]}</b>${esc(REG[n][1])}, ${brain.R[n].n.toLocaleString('en')} cells<p>${esc(REG[n][2])}</p><div class="row"><button>${off ? 'Bring it back' : 'Silence it'}</button><button>Close</button></div>`;
  const [a, c] = $('tip').querySelectorAll('button'); a.onclick = () => { hurt(n, off ? 0 : 100); $('tip').hidden = true; }; c.onclick = () => $('tip').hidden = true;
};
const steps = [['Teach it something new', ''], ['Silence the hippocampus and ask', ''], ['Give it back, then let it sleep', ''], ['Silence the hippocampus and ask again', '']];
const plan = i => $('exp').querySelector('ol').innerHTML = steps.map((s, k) => `<li class="${k === i ? 'now' : ''}">${s[0]}<b>${esc(s[1])}</b></li>`).join(''); plan(-1);
const NEW = [['the dragon', 'eats', 'rocks', 'what does the dragon eat?'], ['the pirate', 'steals', 'ships', 'what does the pirate steal?'], ['the troll', 'guards', 'bridges', 'what does the troll guard?'], ['the giant', 'breaks', 'towers', 'what does the giant break?']]; let turn = 0;
$('amn').onclick = () => {
  if (!ready || flat || job) return; let f = NEW[turn++ % 4]; for (let k = 0; k < 4 && brain.id.has(f[0].slice(4)); k++) f = NEW[turn++ % 4];
  const fact = f.slice(0, 3).join(' '); steps.forEach(s => s[1] = ''); $('amn').disabled = true; order.forEach(n => hurt(n, 0)); const s0 = speed; speed = 4;
  steps[0][1] = '“' + fact + '”'; plan(0);
  send(fact, () => { hurt('hip', 100); plan(1); send(f[3], r => { steps[1][1] = r.text || '(silence)'; hurt('hip', 0); plan(2); speed = 8;
    nap(110, 0, () => { steps[2][1] = 'Memories replayed into cortex'; hurt('hip', 100); plan(3); speed = 4; send(f[3], q => { steps[3][1] = q.text || '(silence)'; hurt('hip', 0); plan(-1); speed = s0; $('amn').disabled = false; }); }); }); });
};

/* ---------- looking inside a word ---------- */
function look(w) {
  const id = brain.id.get(w), box = $('word'); blink = [];
  if (!(id > 2)) { box.innerHTML = `<p>It has never met “${esc(w)}”. Tell it a sentence with that word and look again.</p>`; return; }
  for (const n of ['wer', 'con', 'bro']) for (let i = 0; i < 3; i++) blink.push(brain.R[n].base + id * 3 + i);
  for (let i = 0; i < 3; i++) for (let k = 0; k < brain.mean.n[id * 3 + i]; k++) if (brain.mean.w[id * 3 + i][k] > 0.25) blink.push(brain.R.hub.base + brain.mean.to[id * 3 + i][k]);
  const kin = job ? [] : Brain.finish(brain.resembles(id, [], 7)); if (!job) brain.settle2();
  clearTimeout(look.t); look.t = setTimeout(() => blink = [], 9000);
  const near = new Map(), T = brain.assoc, i = id * 3; for (let k = 0; k < T.n[i]; k++) { const x = T.to[i][k] / 3 | 0; near.set(x, Math.max(near.get(x) || 0, T.w[i][k] * brain.gainOf(x))); }
  const top = [...near].sort((a, b) => b[1] - a[1]).slice(0, 7), B = brain.bi, nx = []; for (let k = 0; k < B.n[i]; k++) if (B.to[i][k] % 3 === 0) nx.push([B.to[i][k] / 3, B.w[i][k]]); nx.sort((a, b) => b[1] - a[1]);
  const bars = l => { const m = l.length ? l[0][1] : 1; return '<ul>' + l.map(([x, v]) => `<li class="bar"><button data-w="${esc(brain.words[x])}">${x === 1 ? '(stops)' : esc(brain.words[x])}</button><i style="width:${Math.max(3, v / m * 100)}%"></i></li>`).join('') + '</ul>'; };
  const mem = brain.memoriesOf(id); let j = 0; for (let k = 0; k < brain.feel.n[i]; k++) j += brain.feel.w[i][k] * (brain.feel.to[i][k] < 30 ? 1 : -1);
  box.innerHTML = `<div><h3>Most like</h3>${kin.length ? bars(kin) : 'Nothing yet.'}</div><div><h3>Goes with</h3>${top.length ? bars(top) : 'Nothing yet.'}</div><div><h3>Usually followed by</h3>${nx.length ? bars(nx.slice(0, 7)) : 'Nothing yet.'}</div><div><h3>${mem.length} ${mem.length === 1 ? 'memory' : 'memories'}</h3><ul>${mem.slice(0, 9).map(m => `<li>${esc(m)}</li>`).join('')}</ul>${mem.length > 9 ? `<p>and ${mem.length - 9} more</p>` : ''}<p style="margin-top:10px">${j > 0.6 ? 'It likes this word.' : j < -0.6 ? 'This word scares it.' : 'No strong feelings about it.'} Heard ${Math.round(brain.heard[id])} times.</p></div>`;
  box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { if (b.dataset.w !== '.') { $('wq').value = b.dataset.w; look(b.dataset.w); } });
}
$('find').onsubmit = e => { e.preventDefault(); const t = Brain.tokens($('wq').value)[0]; if (ready && t) look(t); };

/* ---------- school ---------- */
let shipped = null, mine = null;
const bars = l => $('curve').innerHTML = Array.from({ length: shipped ? shipped.curve.length - 1 : 10 }, (_, i) => { const v = l && l[i] !== undefined ? l[i] : null; return `<div class="${v === null ? 'old' : ''}"><b>${v === null ? '' : Math.round(v)}</b><i style="height:${(v === null ? (shipped ? shipped.curve[i] : 0) : v) * 0.72}%"></i>${i + 1}</div>`; }).join('');
const lock = (on, text) => { flat = on; ['raise', 'quiz', 'orig', 'read', 'sleep', 'send', 'amn'].forEach(i => $(i).disabled = on); $('prog').hidden = !on; if (on) $('prog').firstElementChild.style.width = 0; $('msg').placeholder = on ? text : 'Ask it or teach it'; };
/* two taps, since both of these erase what it has been taught */
const sure = (id, ask, go) => { const b = $(id), was = b.textContent; let t; b.onclick = () => { if (!ready || flat || job) return; if (b.textContent === ask) { clearTimeout(t); b.textContent = was; go(); } else { b.textContent = ask; t = setTimeout(() => b.textContent = was, 4000); } }; };
const raise = () => {
  order.forEach(n => hurt(n, 0)); lock(true, 'It is in school'); $('log').innerHTML = ''; sayBox(''); $('res').textContent = 'It knows nothing yet, not one word.';
  brain = new Brain(Math.random() * 1e6 | 0); mine = []; moves([]); bars(mine); const t0 = performance.now(); let day = 0;
  add(() => School.raise(brain, { on(e) {
    $('prog').firstElementChild.style.width = e.p * 100 + '%';
    if (e.kind === 'day' || e.kind === 'quiz' || e.kind === 'night') { day = e.d; $('res').textContent = `Day ${e.d + 1}: ${e.kind === 'day' ? 'listening' : e.kind === 'quiz' ? 'being quizzed' : 'asleep, puzzling over what it got wrong'}. ${brain.words.length - 3} words, ${brain.synapses().toLocaleString('en')} synapses.`; }
    if (e.kind === 'move' || e.kind === 'forgot') moves(brain.moves.filter(Boolean));
    if (e.kind === 'score') { mine[e.d] = e.score * 100; bars(mine); }
  } }), { fast: true, label: 'Growing up', done(s) { lock(false); brain.settle(); $('res').textContent = `Raised in ${Math.round((performance.now() - t0) / 1000)} seconds. It scores ${Math.round(s * 100)}% on questions held back from its drills. This is the brain you're talking to now.`; after(); look('moon'); guess(); moves(brain.moves.filter(Boolean)); } });
};
sure('raise', 'Tap again to erase it', raise);
$('quiz').onclick = () => {
  if (!ready || flat || job) return; lock(true, 'It is taking a test'); const real = brain, miss = [], { hold } = School.split(), puzzles = [...Curriculum.hopTest, ...Curriculum.likeTest, ...Curriculum.oddTest], all = hold.length + puzzles.length; let n = 0, extra = 0;
  brain = Brain.load(real.save()); for (const r of real.list) brain.R[r.name].loss = r.loss;
  const mark = (q, a, r, ok) => { n++; $('prog').firstElementChild.style.width = n / all * 100 + '%'; if (n % 4 === 0) sayBox(esc(q + '?'), true); if (!ok) miss.push([q, r.act === 'dunno' ? "i don't know" : (r.act === 'tell' ? '' : r.act + ', ') + r.words.join(' ')]); };
  add(function* () { const s = yield* School.exam(brain, hold, mark); miss.length = Math.min(miss.length, 4); extra = yield* School.exam(brain, puzzles, mark); return s; }, { fast: true, label: 'Sitting a test', done(s) { brain = real; lock(false); sayBox(''); $('res').innerHTML = `<b>${Math.round(s * 100)}% right</b> on ${hold.length} recall questions, and <b>${Math.round(extra * 100)}%</b> on ${puzzles.length} puzzles that take some thinking. It was drilled on none of them.${miss.length ? ' Some it missed:<ul>' + miss.slice(0, 7).map(m => `<li>${esc(m[0])}? “${esc(m[1])}”</li>`).join('') + '</ul>' : ''}`; } });
};
sure('orig', 'Tap again to replace it', async () => { if (!shipped) return; brain = Brain.load(await unzip(shipped.gz)); order.forEach(n => hurt(n, 0)); mine = null; bars(shipped.curve); $('res').textContent = 'The original is back. Anything you taught it is gone.'; $('log').innerHTML = ''; after(); look('moon'); guess(); moves(brain.moves.filter(Boolean)); });
$('read').onclick = () => {
  if (!ready || flat) return; const l = ($('txt').value.match(/[^.!?\n]+[?]?/g) || []).map(s => s.trim()).filter(s => /[a-z]/i.test(s) && !/\?$/.test(s)).slice(0, 200); if (!l.length) return;
  lock(true, 'It is listening to your text'); let i = 0, made = 0; const s0 = speed;
  add(function* () { for (const s of l) { const t = Brain.flip(Brain.tokens(s)).slice(0, 22); if (!t.length) continue; hearing(t, -1); const ids = yield* brain.hear(t, { eta: 0.08, bond: 0.1, strict: true }); const k = ids.filter(x => x > 2), m = yield* brain.recall(ids); if (m && m.words.join() === k.join()) { for (const c of m.index) brain.tag[c] = 1; } else if (yield* brain.encode(k, { tag: 1.3 })) made++; $('prog').firstElementChild.style.width = ++i / l.length * 70 + '%'; } yield* brain.sleep(60 + l.length * 6); }, { fast: l.length > 12, label: 'Listening to your text', done() { speed = s0; lock(false); sayBox(''); $('res').textContent = ''; const li = entry('You read to it.'); li.querySelector('.a').textContent = `${made} new ${made === 1 ? 'memory' : 'memories'}`; li.querySelector('.w').textContent = 'Go on, ask it about them.'; after(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); } }); if (l.length <= 12) speed = 6;
};

/* ---------- compare ---------- */
const CMP = [['Cells', '45,867', 'None; billions of weights', 'About 86 billion'], ['Cells that quiet others', '20%', 'Not applicable', 'About 20% in cortex'], ['Firing', '0.2 times a second each, while answering', 'Everything computes for every word', 'About 0.16 a second in cortex, by one energy-based estimate'], ['Wires per cell', 'About 60', 'Not applicable', 'Thousands'], ['Learns by', 'Local spikes and dopamine', 'Backpropagation over a huge text set', 'Local spikes and chemistry'], ['A new fact', 'Heard once, kept', 'Needs retraining, or fits in the prompt', 'Often once, if it matters'], ['When idle', 'Rests, sleeps, replays, dreams', 'Nothing runs', 'Rests, sleeps, replays, dreams'], ['Knows', '491 words, short facts', 'Much of the written web', 'A lifetime']];
$('cmp').innerHTML = CMP.map(r => `<tr><td>${r[0]}</td><td data-l="This brain">${r[1]}</td><td data-l="Model">${r[2]}</td><td data-l="You">${r[3]}</td></tr>`).join('');
const UP = [['Joins two facts', 'Told Rex is a dog. What does Rex eat?', [15, 100, 95], '%'], ['Follows a chain of six facts', 'The longest chain it ever practised was three', [0, 100, 92], '%'], ['Guesses by likeness', 'Told a few things about a wug. What is it?', [0, 90, 60], '%'], ['Knows when to say no', 'Told Rex is a dog. Is Rex a cat?', [83, 100, 83], '%'], ['Recall quiz', 'Facts it was taught, questions it was not drilled on', [92, 96, 94], '%'], ['Odd wordings', 'What do cows eat? Is snow truly cold?', [57, 61, 61], '%'], ['Signals sent per answer', 'Fewer is better', [92022, 22087, 42578], '']];
$('up').innerHTML = UP.map(([t, s, v, u]) => { const m = u ? 100 : Math.max(...v), f = x => u ? x + u : x.toLocaleString('en'); return `<div><h3>${t}</h3><p>${s}</p>${['No thinking', 'Hand-built', 'Its own'].map((n, i) => `<div class="b${i === 2 ? ' now' : ''}"><span>${n}</span><i style="width:${Math.max(1, v[i] / m * 100)}%"></i><b>${f(v[i])}</b></div>`).join('')}</div>`; }).join('');
/* the moves it worked out for itself */
const FROM = ['the word the memory is about', 'the word the memory leaves unexplained', 'the strangest word', 'the rarest word', 'the last word'], WITH = ['something new from that memory', 'words it resembles', 'words spelled like it', 'what it usually goes with'];
const saying = m => m.edit === 1 ? `Drop ${FROM[m.from]}` : m.edit === 0 ? `Swap ${FROM[m.from]} for ${WITH[m.to]}` : `Keep ${FROM[m.from]}, and add ${WITH[m.to]}`;
const born = m => `<li><b>${saying(m)}</b><span>Day ${m.day + 1}, puzzling over “${esc(m.when)}?”</span></li>`;
function moves(list) { $('moves').innerHTML = list.length ? list.slice().sort((p, q) => p.day - q.day).map(born).join('') : '<li><b>None yet</b><span>It starts with no idea how to think a problem through.</span></li>'; }
$('nf').textContent = (Curriculum.facts.length + Curriculum.talk.length + 2).toLocaleString('en');

/* ---------- saving (this browser only) and waking up ---------- */
const store = (mode, f) => new Promise((ok, no) => { const q = indexedDB.open('lofi-brain', 1); q.onupgradeneeded = () => q.result.createObjectStore('b'); q.onerror = no; q.onsuccess = () => { const t = q.result.transaction('b', mode), r = f(t.objectStore('b')); t.oncomplete = () => { ok(r.result); q.result.close(); }; t.onerror = no; }; });
let kt; function keep() { clearTimeout(kt); kt = setTimeout(async () => { if (!ready || flat || job) { if (ready) keep(); return; } try { await store('readwrite', s => s.put({ v: 3, bytes: brain.save(), mine }, 'me')); } catch {} }, 1500); }
async function unzip(b64) { const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
bars(null); requestAnimationFrame(frame);
(async () => {
  let saved = null; try { saved = await Promise.race([store('readonly', s => s.get('me')), new Promise(r => setTimeout(r, 2500))]); } catch {}
  try { shipped = (await (await fetch('lobe.json')).json())[0]; } catch {}
  let came = false;
  if (saved && saved.v === 3) try { brain = Brain.load(saved.bytes); mine = saved.mine; came = true; } catch {}
  if (!came && shipped) try { brain = Brain.load(await unzip(shipped.gz)); came = true; } catch {}
  let carried = [];
  if (came && saved && saved.v < 3) try {       // a brain from the first version: teach this one whatever it had been told
    await store('readwrite', s => s.put(saved, 'me-v' + saved.v));
    const have = new Set([...Curriculum.facts, ...Curriculum.stock, ...Curriculum.talk.map(t => t[1]), 'i am happy today', 'i am a bit sad', 'i am tired and slow']);
    carried = [...new Set(oldFacts(saved.bytes))].filter(s => !have.has(s)).slice(-150);
    for (const s of carried) { const ids = Brain.finish(brain.hear(s.split(' '), { eta: 0.08, bond: 0.1, strict: true })); Brain.finish(brain.encode(ids.filter(x => x > 2), { tag: 1.3 })); }
    if (carried.length) Brain.finish(brain.sleep(40 + carried.length * 4)); brain.settle();
  } catch {}
  ready = true; if (carried.length) { const li = entry('This brain was upgraded.'); li.querySelector('.a').textContent = `kept ${carried.length} ${carried.length === 1 ? 'fact' : 'facts'} you taught it`; li.querySelector('.w').textContent = carried.slice(-3).map(s => '“' + s + '”').join(', '); keep(); }
  bars(mine || (shipped && shipped.curve)); moves(brain.moves.filter(Boolean));
  if (!came) { raise(); return; }       // could not unpack it: raise one here instead
  sayBox('hello'); look($('wq').value); blink = []; guess();
})();
if (location.hash === '#test') window.lofi = { get brain() { return brain; }, get busy() { return !!job || jobs.length > 0; } };
}
