'use strict';
{
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const REG = {
  vis: ['Sight', 'visual cortex', 'Reads your letters, two at a time.', [96, 196, 190]],
  wer: ['Words', "Wernicke's area", 'Recognises whole words. It grows as the vocabulary does.', [240, 176, 82]],
  con: ['Meaning', 'temporal cortex', 'One small cluster per word, wired to everything the word goes with.', [236, 122, 98]],
  hub: ['Likeness', 'temporal pole', 'Cells shared between words used alike. Lets it guess by resemblance.', [244, 148, 84]],
  pfc: ['Focus', 'prefrontal cortex', 'Keeps your sentence in mind while it searches.', [244, 214, 120]],
  hip: ['Memory', 'hippocampus', 'Stores each sentence in one go and replays it at night. Grows fresh cells before it fills up.', [112, 200, 150]],
  acc: ['Checking', 'cingulate cortex', 'Weighs how well a memory answers the question.', [250, 232, 205]],
  str: ['Choice', 'striatum', "Picks an answer or a way to keep thinking. Moves it invents get cells here.", [202, 140, 222]],
  seq: ['Order', 'parietal cortex', 'Fires for one word right after another. Sprouts new cells where it keeps being surprised.', [222, 140, 172]],
  cer: ['Rhythm', 'cerebellum', 'Fires for exact runs of three words, sharpening the next-word guess.', [166, 190, 116]],
  ang: ['Kinds', 'angular gyrus', 'Knows what is usually said about each kind of thing, so it can expect things nobody told it.', [150, 206, 214]],
  prp: ['Being', 'perirhinal cortex', 'One cell pair per property, such as “eats fish” or “is red”. A thing is known by the ones it lights up.', [126, 214, 176]],
  eye: ['Eyes', 'ventral stream', 'Outline and color of whatever it is looking at in its room.', [120, 220, 230]],
  mot: ['Hands', 'motor cortex', 'Walking, taking, pushing, kicking and letting go.', [255, 160, 90]],
  bro: ['Speech', "Broca's area", 'Word clusters race here; the first to fire gets said.', [244, 104, 134]],
  amy: ['Mood', 'amygdala', 'Links words to joy or fear, and colors how it feels.', [255, 84, 72]],
  mod: ['Drive', 'brainstem', 'Releases dopamine, noradrenaline and acetylcholine.', [168, 190, 226]],
};
const SPOT = { vis: [91.5, 42], wer: [81, 57], con: [60, 72], hub: [27, 73], pfc: [10, 36], hip: [55, 28], acc: [45, 42], seq: [54, 10], cer: [79, 80], bro: [18, 56], amy: [65, 48], mod: [60, 95], ang: [73, 21], prp: [44, 80] };
const PHASE = { rest: 'Resting', reading: 'Listening', storing: 'Storing it in the hippocampus', remembering: 'Searching its memory', deciding: 'Deciding how to answer', comparing: 'Asking itself what this resembles', speaking: 'Speaking', musing: 'Mulling things over', looking: 'Looking around its room', asleep: 'Asleep, replaying the day', dreaming: 'Dreaming' };

/* ---------- picture ---------- */
let brain = new Brain(5);
/* the full-grown sizes, so a young brain shows up as small patches that spread */
const ADULT = { wer: [5850, 1463], con: [5850, 1463], pfc: [3900, 975], bro: [5850, 1463], hip: [365100, 91275], seq: [30000, 7500], cer: [50000, 12500], hub: [9000, 2250], ang: [24000, 6000], prp: [14000, 3500], eye: [2400, 600], mot: [3200, 800], str: [2400, 600], acc: [2000, 500], vis: [2400, 600] };        // small regions are drawn a little larger than life
const map = Atlas.build(brain.list.map(r => ({ name: r.name, n: (ADULT[r.name] || [r.n])[0], ni: ADULT[r.name] ? ADULT[r.name][1] : r.ni }))), { GW, GH, owner } = map, cx = $('cv').getContext('2d'), rx = $('ras').getContext('2d');
const img = cx.createImageData(GW, GH), px = new Uint32Array(img.data.buffer), heat = new Float32Array(GW * GH), names = brain.list.map(r => r.name), mid = {};
let pos, used, seen, shape; map.info.forEach(i => { mid[i.name] = i; });
/* find a dot for every cell; done again whenever cells have grown */
function fit() { if (seen === brain && shape === brain.shape) return; seen = brain; shape = brain.shape; ({ pos, used } = map.place(brain.list)); blink = []; lit = []; }
const rgb = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0, BG = rgb(43, 20, 32), SH = names.map(n => { const c = REG[n][3], t = []; for (let i = 0; i < 64; i++) { const h = i / 63, k = 0.46 + 0.54 * Math.min(1, h * 1.8), w = Math.max(0, h - 0.5) * 1.7; t.push(rgb(...c.map((v, j) => { const base = [43, 20, 32][j] * (1 - k) + v * k; return Math.min(255, base + (255 - base) * w) | 0; }))); } return Uint32Array.from(t); }), DEAD = rgb(24, 10, 18);
let onscreen = true; const eye = new IntersectionObserver(e => { onscreen = e[0].isIntersecting; }); eye.observe($('cv'));
let packets = [], blink = [], lit = [];
function paint() {
  fit(); px.fill(BG);
  brain.list.forEach((r, i) => { const d = map.dots[i].px, sh = SH[i], gone = r.loss; for (let j = 0, m = used[i]; j < m; j++) { const k = d[j], h = heat[k]; px[k] = gone && ((Math.imul(j + 1, 2654435761) >>> 0) / 4294967296) < gone ? DEAD : sh[h * 63 | 0]; if (h > 0.004) heat[k] = h * (calm ? 0.93 : 0.86); else heat[k] = 0; } });
  for (const c of lit) { const p = pos[c], s = SH[owner[p]][30]; for (const d of [1, -1, GW, -GW]) if (px[p + d] !== BG) px[p + d] = s; } for (const c of lit) { const p = pos[c]; px[p] = SH[owner[p]][63]; }
  for (const w of brain.hold) for (let k = 0; k < 2; k++) { const p = pos[brain.R.pfc.base + w * 2 + k]; heat[p] = Math.max(heat[p], 0.75); }
  if (blink.length) { const on = calm || performance.now() % 700 < 420; for (const c of blink) { const p = pos[c]; if (on) { px[p] = 0xffffffff; for (const d of [1, -1, GW, -GW]) if (blink.length < 40) px[p + d] = 0xff8ae0ff; } } }
  packets = packets.filter(q => { const a = mid[q.a], b = mid[q.b], t = (q.t += 0.075), u = 1 - t, mx = (a.x + b.x) / 2 + q.o, my = (a.y + b.y) / 2 - 16 + q.o; const x = u * u * a.x + 2 * u * t * mx + t * t * b.x | 0, y = u * u * a.y + 2 * u * t * my + t * t * b.y | 0; if (x > 0 && y > 0 && x < GW - 1 && y < GH - 1) { const k = y * GW + x, c = SH[names.indexOf(q.a)][60]; px[k] = px[k + 1] = c; } return t < 1; });
  cx.putImageData(img, 0, 0);
}
function scroll(sp) {                             // spike raster: one row per region, newest at the right
  rx.drawImage($('ras'), -1, 0); rx.fillStyle = '#1f0d17'; rx.fillRect(GW - 1, 0, 1, 48);
  const n = {}; for (const c of sp) { const r = owner[pos[c]]; n[r] = (n[r] || 0) + 1; }
  order.forEach((name, row) => { const r = names.indexOf(name), k = n[r]; if (k) { rx.fillStyle = `rgba(${REG[name][3]},${Math.min(1, 0.35 + k / 12)})`; rx.fillRect(GW - 1, row * 2.8 + 0.5 | 0, 1, 2); } });
}
const order = Object.keys(REG);
for (const [n, [x, y]] of Object.entries(SPOT)) { const s = document.createElement('span'); s.textContent = n === 'acc' ? 'Choice' : REG[n][0]; s.style.left = x + '%'; s.style.top = y + '%'; $('map').append(s); }

/* ---------- running it ---------- */
const jobs = []; let job = null, flat = false, speed = 1, debt = 0, ready = false, spikesSeen = 0, shown = '';
function add(gen, o = {}) { jobs.push({ gen, ...o }); }
function frame() {
  requestAnimationFrame(frame);
  if (!ready) return paint();
  if (!job && !jobs.length) { if (due && !flat) { due = false; put(); } if (document.hidden) return; alone(); }
  if (job && job.idle && jobs.length) job.fast = true;                  // someone is talking to it: finish the thought
  if (!job && jobs.length) { job = jobs.shift(); job.g = job.gen(); }
  brain.rasterOn = true; brain.raster.length = 0; brain.flows.length = 0;
  if (job) {
    const t0 = performance.now(); let n = 0; debt += job.idle ? Math.max(4, speed) : speed;
    while (job) {
      if (job.fast ? performance.now() - t0 > 13 : debt < 1 || performance.now() - t0 > 20) break;
      if (!job.fast) debt--; else if (++n % 40 === 0) { if (brain.raster.length > 4000) brain.raster.length = 0; brain.flows.length = 0; }
      const r = job.g.next(); if (r.done) { const j = job; job = null; if (!j.idle) brain.settle2(); else brain.settle3(); j.done && j.done(r.value); }
    }
    if (debt > 30) debt = 0;
  } else if (!document.hidden) brain.idle();
  fit(); const sp = brain.raster; for (const c of sp) heat[pos[c]] = 1; lit = sp;
  if (!calm) for (let i = 0; i < brain.flows.length && packets.length < 70; i += 2) if (Math.random() < 0.3 && mid[brain.flows[i]] && mid[brain.flows[i + 1]]) packets.push({ a: brain.flows[i], b: brain.flows[i + 1], t: 0, o: Math.random() * 18 - 9 });
  paint(); scroll(sp); crackle(sp.length); drawRoom();
  const ph = job && job.label ? job.label : PHASE[brain.phase]; if (ph !== shown) { shown = ph; $('phase').textContent = ph === 'Resting' ? `Resting. ${brain.N.toLocaleString('en')} cells, ${brain.synapses().toLocaleString('en')} learned synapses` : ph; }
}
Brain.prototype.settle3 = function () { const p = this.phase; this.settle2(); this.phase = 'rest'; void p; };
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
const part = c => c.m.edit === 3 ? 'set that memory aside and looked again' : c.m.edit === 1 ? `dropped “${c.from}”` : c.m.to === 0 ? `went from ${c.from} to ${c.to}` : c.m.to === 1 ? `thought of ${c.to}, which is like ${c.from}` : c.m.to === 2 ? `read “${c.from}” as “${c.to}”` : `went from ${c.from} to ${c.to}, which go together`;
const via = r => r.chain && r.chain.length ? `No memory settled it, so it used its own moves: it ${r.chain.map(part).join(', then ')}. ` : '';
const KIND = {
  stored: r => r.stored ? `New memory: ${r.stored.cells} hippocampus cells, ${r.stored.synapses} new synapses.` : r.known ? 'It already knew that, so the memory got stronger.' : brain.R.mod.loss > 0.7 ? 'Nothing was stored: no acetylcholine from the brainstem.' : 'Nothing was stored: no working hippocampus.',
  reminded: r => (r.stored ? `New memory: ${r.stored.cells} cells. ` : r.known ? 'It already knew that. ' : '') + 'It reminded it of something else.',
  tell: r => via(r) || `Recalled in ${r.ms} ms of brain time.`, yes: r => via(r) || `Recalled “${r.memory}” in ${r.ms} ms, then chose to agree.`, no: r => via(r) || `Recalled “${r.memory}” in ${r.ms} ms, then chose to disagree.`,
  dunno: r => r.memory ? `The closest memory was “${r.memory}”, too poor a fit to use.` : 'Nothing in memory came close.', story: () => 'One memory set off the next.',
  know: r => r.steps ? 'It got there by going from one thing to the next, along links it trusts.' : `Read off its property cells.${r.from === 1 ? ' You told it.' : r.from === 2 ? ' It had worked that out by itself.' : ''}`, guess: r => `Nobody told it that. It guessed from what is like it, such as ${r.like}.`,
  alike: () => 'Properties both of them light up.', differ: () => 'A property where they part ways.', odd: () => 'The one that shares least with the others.', about: () => 'The properties that say most about it.',
  echo: () => 'Still ringing in its ear.', why: () => 'It looked back at how it got its last answer.', more: () => 'Something else it remembers about that.', topic: () => 'What is still active in prefrontal cortex.', see: () => 'It looked around its room.', did: () => 'It remembers what its body just did.',
  look: () => 'It looked, rather than remembered.', act: r => /not/.test(r.text) ? 'It could not.' : 'It worked out which thing you meant and moved its body.',
  cortex: () => 'No memory surfaced, so cortex guessed from word habits alone.', blind: () => 'The words never got through.', silence: () => '',
};
function entry(q) { const li = document.createElement('li'); li.innerHTML = `<div class="q">${esc(q)}</div><div class="a"></div><p class="w"></p>`; $('log').prepend(li); while ($('log').children.length > 30) $('log').lastChild.remove(); return li; }
/* ---------- it asks you ---------- */
let asking = null, lastAsk = 0;
const W = l => l.map(w => brain.words[w]).join(' '), wh = a => /^(what|where|who|when|how)$/.test(brain.words[a.q[0]]);
/* put its question to you; topic = the word it was just told about, or nothing to let it pick */
function wonders(topic, quiet) {
  add(function* () {
    if (!brain.grown) return null; let a = null;
    for (let k = 0; k < (topic > 0 ? 4 : 12) && !a; k++) { const x = yield* brain.wonderAbout(topic > 0 ? 1 : 8, topic || -1); if (!x) { if (topic > 0) break; continue; } if (wh(x) && brain.hunch(x.frame, x.about) > 0.4 && (topic > 0 ? x.worth > 0.03 : x.sim > 0.4)) a = x; }
    if (!a) return null; const said = []; brain.phase = 'speaking';
    for (const w of a.q) { brain.burst('bro', brain.group('bro', w)); brain.burst('con', brain.group('con', w)); yield* brain.run(9); said.push(brain.words[w]); pluck(brain.words[w]); sayBox(esc(said.join(' '))); }
    return a;
  }, { label: 'Wondering', done(a) {
    if (!a) { if (!quiet) { const li = entry('You let it ask.'); li.querySelector('.a').textContent = 'nothing comes to mind'; li.querySelector('.w').textContent = brain.grown ? 'Tell it about something new first.' : 'It is still too young to ask. Let it live a day.'; } return; }
    pose(a, true);
  } });
}
function pose(a, spoken) {
    const text = W(a.q) + '?', li = entry('It wonders:'); if (!spoken) add(function* () { yield* brain.utter(a.q.map(w => brain.words[w]), { onSay: pluck }); }, { idle: true, label: 'Speaking up' }); li.className = 'own'; li.querySelector('.a').textContent = text; li.querySelector('.w').textContent = `It worked this out from what it knows about ${brain.words[a.like]}. A word or two is enough.`; sayBox(esc(text));
    const row = document.createElement('div'); row.className = 'row'; row.innerHTML = '<button>Nobody knows</button>'; row.firstChild.onclick = () => { row.remove(); asking = null; hint(); brain.satisfied(a, false); li.querySelector('.w').textContent = 'You said nobody knows. It will ask less of that kind.'; keep(); }; li.append(row);
    asking = { a, li, n: brain }; if (brain.mind) brain.mind.asks = null; hint();
}
const hint = () => { if (!flat) $('msg').placeholder = asking ? 'Answer: ' + W(asking.a.q) + '?' : 'Ask it or teach it'; };
/* you answered: turn a word or two into a sentence, the way it is said of the thing it was thinking of */
function answered(text) {
  const { a } = asking, q = W(a.q), tk = Brain.flip(Brain.tokens(text)); asking = null; hint(); if (!tk.length) return;
  if (/^(i do not know|no idea|nobody knows|dunno|idk|not sure|no one knows)/.test(tk.join(' '))) { brain.satisfied(a, false); const li = entry(text); li.querySelector('.a').textContent = 'ok'; li.querySelector('.w').textContent = 'It will ask less of that kind.'; return; }
  const li = entry(text); hearing(tk, 0); document.querySelectorAll('#log .row').forEach(e => e.remove());
  add(function* () {
    const name = brain.words[a.about]; let s = tk;
    if (!tk.includes(name)) { const ids = []; for (const t of tk) { let i = brain.id.get(t); if (i === undefined) { yield* brain.hear([t], { strict: true }); i = brain.id.get(t); } if (i > 2) ids.push(i); } const whole = tk.length < 5 && (yield* brain.phrase(a, ids)); if (whole) s = whole.map(w => brain.words[w]); }
    yield* Life.learn(brain, { s: s.join(' ') }, q); brain.satisfied(a, true); return s.join(' ');
  }, { label: 'Learning the answer', done(x) { sayBox(esc(x)); li.querySelector('.a').textContent = x; li.querySelector('.w').textContent = 'So that is how it is. New memory, tied to its own question.'; after(); } });
}
$('curious').onclick = () => { if (!ready || flat || job) return; wonders(0); };

function send(text, then) {
  const li = entry(text); let heard = 0; const tk = Brain.tokens(text); words = [];
  add(() => { hearing(tk, 0); packets.length = 0; document.querySelectorAll('#log .row').forEach(e => e.remove()); return (brain.deep ? brain.converse : brain.turn).call(brain, text, { gap: 6, pace: 30, onHear: () => hearing(tk, ++heard), onSay: w => { if (w === '|') words.push('. '); else if (w === ',') words.push(','); else { words.push(w); pluck(w); } sayBox(esc(words.join(' ').replace(/ \. /g, '. ').replace(/ ,/g, ','))); } }); }, {
    done(r) {
      const t = r.text || '(silence)'; sayBox(esc(t)); li.querySelector('.a').textContent = t; li.querySelector('.w').textContent = (r.filled ? `It took ${r.filled.replace(' = ', ' to mean “')}${r.filled.includes(' = ') ? '”' : ''}. ` : '') + (KIND[r.kind] || (() => ''))(r) + (r.newWords.length && r.kind !== 'dunno' ? ` New ${r.newWords.length > 1 ? 'words' : 'word'}: ${r.newWords.join(', ')}.` : '');
      if (brain.trial && r.text) { const row = document.createElement('div'); row.className = 'row'; row.innerHTML = '<button>Good answer</button><button>Wrong</button>'; [1, -1].forEach((v, i) => row.children[i].onclick = () => { row.remove(); add(() => brain.feedback(v), { done: () => { li.querySelector('.w').textContent += v > 0 ? ' Praised: dopamine strengthened what it just did.' : ' Scolded: that link is weaker now. Tell it the right answer, or ask again.'; after(); } }); }); li.append(row); }
      after(); then && then(r);
      // told about something it had never met: it often wants to know more
      if (!then && r.stored && r.newWords.length && brain.grown && !jobs.length && Math.random() < 0.7) { const x = r.newWords.map(w => brain.id.get(w)).filter(i => i > 2 && brain.cue.n[i * 3])[0]; if (x) wonders(x, true); }
    } });
}
function after() { const s = brain.sleepy; $('tired').textContent = s > 0.75 ? 'It is worn out.' : s > 0.3 ? 'Getting tired.' : ''; keep(); }
$('ask').onsubmit = e => { e.preventDefault(); const v = $('msg').value.trim(); if (!v || !ready || flat) return; $('msg').value = ''; guess(); if (asking && asking.n !== brain) asking = null; if (asking && !Brain.asks(v, Brain.tokens(v)) && !/[.!?]\s+\S/.test(v)) { answered(v); return; } asking = null; hint(); v.match(/[^.!?\n]+[.!?]*/g).slice(0, 6).forEach(s => /[a-z0-9]/i.test(s) && send(s.trim())); $('tip').hidden = true; };
const TRY = ['my dog is called pixel', 'pixel likes cheese', 'what does my dog like?', 'why?', 'push the red ball', 'where is the star?', 'what did you do?', 'how is a shark like a whale?', 'what is the difference between a cat and a dog?', 'which is different, a cow, a horse or a rose?', 'tell me about the otter', 'what does it eat?', 'marcus is a judge', 'where does marcus work?', 'what are we talking about?', 'how are you?'];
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
  let k = 0; add(() => brain.sleep(n, { fresh: true, gap: 0, dream, onReplay: t => { if (k++ % 3 === 0) sayBox(esc(t), true); }, onDream: t => { sayBox(esc(t) + '…'); dreams.push(t); } }), { speed: 1, done(r) { sayBox(''); const li = entry('It slept.'); li.querySelector('.a').textContent = dreams.length ? 'dreamt: ' + dreams.join('; ') : ''; li.querySelector('.w').textContent = r ? `${r} memories replayed into cortex.` : 'With no hippocampus there was nothing to replay.'; dreams = []; after(); then && then(); } });
}
let dreams = [];
$('sleep').onclick = () => { if (!ready || flat) return; const s = speed; speed = Math.max(speed, 8); nap(110, 3, () => { speed = s; }); };

/* ---------- nobody is talking to it, so it gets on with its own life ---------- */
let since = 0, wait = 3500; const thought = $('thought'), think = t => { thought.textContent = t; };
const stir = () => { since = performance.now(); }; addEventListener('keydown', stir, true); addEventListener('pointerdown', stir, true);
function alone() {
  if (!brain.deep || flat || performance.now() - since < wait) return; since = performance.now(); wait = 2500 + Math.random() * 4000; const M = brain.wake();
  if (brain.sleepy > 0.8) { think('Falls asleep.'); let n = 0; const seen = []; add(() => brain.nightfall({ replays: 90, dream: 2, onReplay: t => { if (n++ % 4 === 0) think('Replays: ' + t); }, onDream: t => seen.push(t) }), { idle: true, label: 'Asleep, by itself', done() { think(seen.length ? 'Woke up. It dreamt: ' + seen.join('; ') : 'Woke up.'); after(); } }); return; }
  add(() => brain.muse({ pace: 34 }), { idle: true, done(t) {
    if (!t) return; if (t.kind === 'insight') { think(`Worked out: ${t.text}, because ${t.steps.join(' and ')}.`); note(t); quietly(); }
    else if (t.kind === 'play') { think(t.learned ? `${cap(t.text)}. Found out: ${t.learned}.` : cap(t.text) + '.'); if (t.learned) { note(t); quietly(); } }
    else if (t.kind === 'wonder') { if (asking || performance.now() - lastAsk < 45000) { M.asks = null; think('Wonders: ' + t.q + '?'); } else { lastAsk = performance.now(); think(''); pose({ ...t.a, q: t.a.q }); } }
    else if (t.kind === 'memory') think('Thinks of: ' + t.text); } });
}
const cap = s => s[0].toUpperCase() + s.slice(1);
let notes = []; function note(t) { notes.unshift(t.learned || t.text); notes.length = Math.min(notes.length, 8); $('found').innerHTML = notes.map(n => `<li>${esc(n)}</li>`).join(''); $('foundbox').hidden = false; }

/* ---------- its room ---------- */
const rc = $('room').getContext('2d'), R = Brain.Room, ME = ['..####..', '.######.', '##.##.##', '########', '########', '.######.', '.#.##.#.', '........'];
$('room').width = R.W * 10; $('room').height = R.H * 10; let drawn = '';
const rgb8 = c => `rgb(${c.map(v => v * 255 | 0)})`, stamp = (rows, x, y, color) => { rc.fillStyle = color; rows.forEach((r, j) => { for (let i = 0; i < 8; i++) if (r[i] === '#') rc.fillRect(x + i, y + j, 1, 1); }); };
function drawRoom() {
  const B = brain.body; if (!B || !B.things) { if (drawn !== 'none') { drawn = 'none'; $('roombox').hidden = true; } return; } const key = B.at.join() + '|' + B.things.map(t => t.x + ',' + t.y + t.color + t.shape).join(';') + (B.hand ? 'h' : ''); if (key === drawn) return; drawn = key; $('roombox').hidden = false;
  rc.fillStyle = '#1f0d17'; rc.fillRect(0, 0, 120, 40); rc.fillStyle = '#2f1825'; for (let y = 0; y < R.H; y++) for (let x = 0; x < R.W; x++) if ((x + y) % 2) rc.fillRect(x * 10, y * 10, 10, 10);
  for (const t of B.things) if (t.x >= 0) stamp(R.SPRITES[t.shape], t.x * 10 + 1, t.y * 10 + 1, rgb8(R.PAINT[t.color]));
  stamp(ME, B.at[0] * 10 + 1, B.at[1] * 10 + 1, '#f29c8b'); if (B.hand) { const s = R.SPRITES[B.hand.shape], x = B.at[0] * 10 + 5, y = B.at[1] * 10 - 2; rc.fillStyle = rgb8(R.PAINT[B.hand.color]); for (let j = 0; j < 8; j += 2) for (let i = 0; i < 8; i += 2) if (s[j][i] === '#' || s[j][i + 1] === '#') rc.fillRect(x + i / 2, Math.max(0, y) + j / 2, 1, 1); }
}
$('mix').onclick = () => { if (!ready || !brain.birthRoom) return; const S = Object.keys(R.SPRITES), C = Object.keys(R.PAINT), l = []; while (l.length < 6) { const s = S[Math.random() * S.length | 0], c = C[Math.random() * C.length | 0]; if (!l.some(x => x[0] === s && x[1] === c)) l.push([s, c]); } brain.birthRoom(l); keep(); };

/* ---------- damage ---------- */
$('regs').innerHTML = order.map(n => { const r = brain.R[n]; return `<div><b style="color:rgb(${REG[n][3]})">${REG[n][0]}</b><input id="d-${n}" type="range" min="0" max="100" step="10" value="0" aria-label="Damage to ${REG[n][0]}"><output id="t-${n}">Healthy</output><p>${esc(REG[n][2])} <span style="color:var(--soft)">${esc(REG[n][1][0].toUpperCase() + REG[n][1].slice(1))}, <span data-size="${n}">${(r.n + r.ni).toLocaleString('en')}</span> cells.</span></p></div>`; }).join('');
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
  const F = brain.facets ? brain.facetsOf(id).sort((p, q) => q.w - p.w).slice(0, 9) : [], sight = brain.body && brain.see.n[id * 3] ? brain.sight(id) : null, sees = sight && sight.kind;
  const what = brain.facets ? `<div><h3>What it is</h3>${sees ? '<canvas id="pictured" width="8" height="8" aria-label="What this word makes it expect to see"></canvas>' : ''}${F.length ? '<ul>' + F.map(f => `<li>${esc(f.tie.replace('_', '…'))} <b>${esc(brain.words[f.value])}</b></li>`).join('') + '</ul>' : sees ? '' : 'Nothing yet.'}</div>` : '';
  box.innerHTML = what + `<div><h3>Most like</h3>${kin.length ? bars(kin) : 'Nothing yet.'}</div><div><h3>Goes with</h3>${top.length ? bars(top) : 'Nothing yet.'}</div><div><h3>Usually followed by</h3>${nx.length ? bars(nx.slice(0, 7)) : 'Nothing yet.'}</div><div><h3>${mem.length} ${mem.length === 1 ? 'memory' : 'memories'}</h3><ul>${mem.slice(0, 9).map(m => `<li>${esc(m)}</li>`).join('')}</ul>${mem.length > 9 ? `<p>and ${mem.length - 9} more</p>` : ''}<p style="margin-top:10px">${j > 0.6 ? 'It likes this word.' : j < -0.6 ? 'This word scares it.' : 'No strong feelings about it.'} Heard ${Math.round(brain.heard[id])} times.</p></div>`;
  if (sees) { const c = $('pictured').getContext('2d'), hue = sight.v.subarray(64, 76), T = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1], [0.2, 0.2, 0.2], [1, 0.5, 0], [1, 0.6, 0.8], [0.5, 0.5, 0.5], [0.3, 0.8, 0.3]]; let col = [0.99, 0.94, 0.9]; if (sees === 'hue') { const s = hue.reduce((x, y) => x + y ** 3, 0) || 1; col = [0, 1, 2].map(k => T.reduce((x, t, i) => x + t[k] * hue[i] ** 3, 0) / s); } for (let i = 0; i < 64; i++) { c.fillStyle = `rgba(${col.map(v => v * 255 | 0)},${sees === 'hue' ? 1 : Math.min(1, Math.max(0, sight.v[i]))})`; c.fillRect(i % 8, i / 8 | 0, 1, 1); } }
  box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { if (b.dataset.w !== '.') { $('wq').value = b.dataset.w; look(b.dataset.w); } });
}
$('find').onsubmit = e => { e.preventDefault(); const t = Brain.tokens($('wq').value)[0]; if (ready && t) look(t); };

/* ---------- school ---------- */
let shipped = null, mine = null, life = null;
const bars = l => $('curve').innerHTML = Array.from({ length: shipped ? shipped.curve.length - 1 : 10 }, (_, i) => { const v = l && l[i] !== undefined ? l[i] : null; return `<div class="${v === null ? 'old' : ''}"><b>${v === null ? '' : Math.round(v)}</b><i style="height:${(v === null ? (shipped ? shipped.curve[i] : 0) : v) * 0.72}%"></i>${i + 1}</div>`; }).join('');
const lock = (on, text) => { flat = on; ['raise', 'quiz', 'orig', 'read', 'sleep', 'send', 'amn', 'curious', 'day', 'mix'].forEach(i => $(i).disabled = on); $('prog').hidden = !on; if (on) $('prog').firstElementChild.style.width = 0; if (on) { asking = null; $('msg').placeholder = text; } else hint(); };
/* two taps, since both of these erase what it has been taught */
const sure = (id, ask, go) => { const b = $(id), was = b.textContent; let t; b.onclick = () => { if (!ready || flat || job) return; if (b.textContent === ask) { clearTimeout(t); b.textContent = was; go(); } else { b.textContent = ask; t = setTimeout(() => b.textContent = was, 4000); } }; };
const raise = () => {
  order.forEach(n => hurt(n, 0)); lock(true, 'It is in school'); $('log').innerHTML = ''; sayBox(''); $('res').textContent = 'It knows nothing yet, not one word.';
  brain = new Brain(Math.random() * 1e6 | 0); life = null; dayText(); mine = []; notes = []; $('foundbox').hidden = true; think(''); links(); moves([]); bars(mine); const t0 = performance.now(); let day = 0;
  add(() => School.raise(brain, { on(e) {
    $('prog').firstElementChild.style.width = e.p * 100 + '%';
    if (e.kind === 'day' || e.kind === 'quiz' || e.kind === 'night') { day = e.d; $('res').textContent = `Day ${e.d + 1}: ${e.kind === 'day' ? 'listening' : e.kind === 'quiz' ? 'being quizzed' : 'asleep, puzzling over what it got wrong'}. ${brain.words.length - 3} words, ${brain.synapses().toLocaleString('en')} synapses.`; }
    if (e.kind === 'move' || e.kind === 'forgot') moves(brain.moves.filter(Boolean));
    if (e.kind === 'score') { mine[e.d] = e.score * 100; bars(mine); }
  } }), { fast: true, label: 'Growing up', done(s) { lock(false); brain.settle(); $('res').textContent = `Raised in ${Math.round((performance.now() - t0) / 1000)} seconds. It scores ${Math.round(s * 100)}% on questions held back from its drills. This is the brain you're talking to now.`; after(); look('moon'); guess(); moves(brain.moves.filter(Boolean)); } });
};
sure('raise', 'Tap again to erase it', raise);
/* one more day in the bigger world: it is told things, asks its own questions, goes to school and sleeps on it */
const dayText = () => { document.querySelectorAll('[data-size]').forEach(e => { const r = brain.R[e.dataset.size]; e.textContent = (r.n + r.ni).toLocaleString('en'); }); $('age').textContent = life ? `It is ${life.day} days old and has been told ${(life.told.length + 455).toLocaleString('en')} different things.` : ''; };
$('day').onclick = () => {
  if (!ready || flat || job) return; order.forEach(n => hurt(n, 0)); lock(true, 'It is busy living'); const box = $('dayres'); box.innerHTML = '';
  life = life || { day: 10, at: 0, seed: 1 + Math.random() * 1e6 | 0, told: [] }; const c0 = brain.N, s0 = brain.synapses(), asked = []; const show = (h, l) => { const p = document.createElement('p'); p.innerHTML = `<b>${h}</b> ${l}`; box.append(p); return p; }; let q = null, mull = null, young = !brain.deep; const ideas = [];
  if (young) show('First', 'its late-maturing parts come on line, which takes a while.');
  add(() => Life.live(brain, { days: 1, deep: true, start: life.day, at: life.at, seed: life.seed, told: life.told.map(i => World.facts[i]), on(e) {
    if (e.kind === 'heard') sayBox(esc(e.s), true);
    if (e.kind === 'listened') show('It was told', e.n ? `${e.n} things, such as “${esc(e.like)}”.` : 'nothing new. It has heard everything this little world has to say, so now it only asks and practises.');
    if (e.kind === 'asked') { asked.push(e.r); if (!q) q = show('It asked', ''); q.innerHTML = '<b>It asked</b> ' + asked.slice(-9).map(r => `${esc(r.q)}? <i>${r.fact ? esc(r.fact.a) : 'nobody knows'}</i>`).join(' · '); sayBox(esc(e.r.q + '?')); }
    if (e.kind === 'school') show('At school', 'it is practising, and tonight it will sleep on what it got wrong.');
    if (e.kind === 'thought') { ideas.push(e.t.learned || e.t.text); if (!mull) mull = show('On its own', ''); mull.innerHTML = '<b>On its own</b> it worked out: ' + ideas.slice(-5).map(esc).join(' · '); sayBox(esc(e.t.text)); }
    if (e.kind === 'move') show('It invented', esc(saying(e.m).toLowerCase()) + '.');
    if (e.kind === 'day') show('By morning', `it had ${(e.cells - c0).toLocaleString('en')} new cells and ${(e.synapses - s0).toLocaleString('en')} more synapses. Of the new things it was quizzed on, it got ${Math.round(e.first * 100)}% right first time.`);
  } }), { fast: true, label: 'Living another day', done(r) { life = { ...life, day: life.day + 1, at: r.at, told: r.told.map(f => at.get(f.s)) }; lock(false); brain.settle(); sayBox(''); dayText(); links(); after(); guess(); moves(brain.moves.filter(Boolean)); } });
};
const at = new Map(World.facts.map((f, i) => [f.s, i]));
$('quiz').onclick = () => {
  if (!ready || flat || job) return; lock(true, 'It is taking a test'); const real = brain, miss = [], { hold } = School.split(), puzzles = [...Curriculum.hopTest, ...Curriculum.likeTest, ...Curriculum.oddTest], all = hold.length + puzzles.length; let n = 0, extra = 0;
  brain = Brain.load(real.save()); for (const r of real.list) brain.R[r.name].loss = r.loss;
  const mark = (q, a, r, ok) => { n++; $('prog').firstElementChild.style.width = n / all * 100 + '%'; if (n % 4 === 0) sayBox(esc(q + '?'), true); if (!ok) miss.push([q, r.act === 'dunno' ? "i don't know" : (r.act === 'tell' ? '' : r.act + ', ') + r.words.join(' ')]); };
  add(function* () { const s = yield* School.exam(brain, hold, mark); miss.length = Math.min(miss.length, 4); extra = yield* School.exam(brain, puzzles, mark); return s; }, { fast: true, label: 'Sitting a test', done(s) { brain = real; lock(false); sayBox(''); $('res').innerHTML = `<b>${Math.round(s * 100)}% right</b> on ${hold.length} recall questions, and <b>${Math.round(extra * 100)}%</b> on ${puzzles.length} puzzles that take some thinking. It was drilled on none of them.${miss.length ? ' Some it missed:<ul>' + miss.slice(0, 7).map(m => `<li>${esc(m[0])}? “${esc(m[1])}”</li>`).join('') + '</ul>' : ''}`; } });
};
sure('orig', 'Tap again to replace it', async () => { if (!shipped) return; brain = Brain.load(await unzip(shipped.gz)); life = shipped.life; dayText(); order.forEach(n => hurt(n, 0)); mine = null; bars(shipped.curve); $('res').textContent = 'The original is back. Anything you taught it is gone.'; $('log').innerHTML = ''; links(); after(); look('otter'); guess(); moves(brain.moves.filter(Boolean)); });
$('read').onclick = () => {
  if (!ready || flat) return; const l = ($('txt').value.match(/[^.!?\n]+[?]?/g) || []).map(s => s.trim()).filter(s => /[a-z]/i.test(s) && !/\?$/.test(s)).slice(0, 200); if (!l.length) return;
  lock(true, 'It is listening to your text'); let i = 0, made = 0; const s0 = speed;
  add(function* () { for (const s of l) { const t = Brain.flip(Brain.tokens(s)).slice(0, 22); if (!t.length) continue; hearing(t, -1); const ids = yield* brain.hear(t, { eta: 0.08, bond: 0.1, strict: true }); const k = ids.filter(x => x > 2), m = yield* brain.recall(ids); if (m && m.words.join() === k.join()) { for (const c of m.index) brain.tag[c] = 1; } else if (yield* brain.encode(k, { tag: 1.3, from: 1 })) made++; $('prog').firstElementChild.style.width = ++i / l.length * 70 + '%'; } yield* brain.sleep(60 + l.length * 6, { fresh: true }); }, { fast: l.length > 12, label: 'Listening to your text', done() { speed = s0; lock(false); sayBox(''); $('res').textContent = ''; const li = entry('You read to it.'); li.querySelector('.a').textContent = `${made} new ${made === 1 ? 'memory' : 'memories'}`; li.querySelector('.w').textContent = 'Go on, ask it about them.'; after(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); } }); if (l.length <= 12) speed = 6;
};

/* ---------- fifty days, with and without ---------- */
const DAYS = [10, 20, 30, 40, 50], GROW = [
  ['How much of its world it knows', 'Percent of questions answered, including ones nobody has told it about', 'This design', [1, 17, 34, 47, 60], 'Not allowed to grow', [1, 1, 1, 0, 2]],
  ['What it works out for itself', 'Told Marta is a nurse, and that nurses work in hospitals. Where does Marta work?', 'This design', [0, 1, 8, 18, 29], 'Not allowed to grow', [0, 0, 0, 0, 0]],
  ['What sinks into cortex', 'With the hippocampus silenced, percent of sentences it can still finish', 'This design', [null, 95, 93, 92, 93], 'Cannot be surprised', [null, 64, 54, 48, 40]],
];
$('grow').innerHTML = GROW.map(([t, s, n1, a, n2, b], g) => {
  const X = i => 34 + i * 58, Y = v => 150 - v * 1.35, line = v => v.map((y, i) => y === null ? '' : `${i && v[i - 1] !== null ? 'L' : 'M'}${X(i)} ${Y(y)}`).join(''), dot = (v, c, q) => v.map((y, i) => y === null ? '' : `<circle cx="${X(i)}" cy="${Y(y)}" r="${q}" fill="${c}" stroke="#2b1420" stroke-width="2"/>`).join('');
  return `<div><h3>${t}</h3><p>${s}</p><div class="c" data-g="${g}"><svg viewBox="0 0 320 176" role="img" aria-label="${t}. ${n1} reaches ${a[4]} percent by day 50. ${n2}: ${b[4]} percent. All values are in the table below.">${[0, 50, 100].map(v => `<path d="M34 ${Y(v)}H266" stroke="#5a3547"/><text x="28" y="${Y(v) + 5}" text-anchor="end">${v}</text>`).join('')}${DAYS.map((d, i) => `<text x="${X(i)}" y="172" text-anchor="middle">${i ? d : 'day ' + d}</text>`).join('')}<path class="x" stroke="#d9b3b0" d=""/><path d="${line(b)}" fill="none" stroke="#c77f9b" stroke-width="2.5"/><path d="${line(a)}" fill="none" stroke="#ffe08a" stroke-width="2.5"/>${dot(b, '#c77f9b', 4)}${dot(a, '#ffe08a', 4.5)}<text class="hi" x="276" y="${Y(a[4]) + 5}">${a[4]}%</text><text x="276" y="${Y(b[4]) + 5}">${b[4]}%</text></svg><div class="t" hidden></div></div><p><span style="color:#ffe08a">\u25cf</span> ${n1} &nbsp; <span style="color:#c77f9b">\u25cf</span> ${n2}</p></div>`; }).join('');
document.querySelectorAll('#grow .c').forEach(c => {
  const [, , n1, a, n2, b] = GROW[c.dataset.g], tip = c.querySelector('.t'), x = c.querySelector('.x');
  const at = e => { const r = c.getBoundingClientRect(), i = Math.max(0, Math.min(4, Math.round(((e.clientX - r.left) / r.width * 320 - 34) / 58))); x.setAttribute('d', `M${34 + i * 58} 12V150`); tip.hidden = false; tip.innerHTML = `Day ${DAYS[i]}<br>${a[i] === null ? 'not tested yet' : `<b>${a[i]}%</b> ${n1.toLowerCase()}<br><b>${b[i]}%</b> ${n2.toLowerCase()}`}`; const px = (34 + i * 58) / 320 * r.width; tip.style.left = Math.max(0, Math.min(r.width - tip.offsetWidth, px + (i > 2 ? -tip.offsetWidth - 8 : 8))) + 'px'; };
  c.onpointermove = c.onpointerdown = at; c.onpointerleave = () => { tip.hidden = true; x.setAttribute('d', ''); };
});
$('nums').querySelector('div').innerHTML = `<table><thead><tr><th></th>${DAYS.map(d => `<th>Day ${d}</th>`).join('')}</tr></thead><tbody>${GROW.map(([t, , n1, a, n2, b]) => [[t + ': ' + n1.toLowerCase(), a], [n2, b]].map(([n, v]) => `<tr><th>${n}</th>${v.map(x => `<td>${x === null ? '–' : x + '%'}</td>`).join('')}</tr>`).join('')).join('')}</tbody></table>`;

/* ---------- which links carry something over ---------- */
function links() {
  const box = $('ties'); if (!brain.deep) { box.innerHTML = '<p>It is still too young for this.</p>'; return; } const W = l => l.split('_').map(x => brain.words[+x] || '').join(' ').trim(), verbs = /^(live|work|say|use|eat|speak|color|grow|climb|fly|hunt|jump|have|like|used)$/, NICE = { live: 'where it lives', work: 'where it works', say: 'what it says', use: 'what it uses', eat: 'what it eats', speak: 'what it speaks', color: 'what color it is', grow: 'where it grows', climb: 'whether it climbs', fly: 'whether it flies', hunt: 'whether it hunts', jump: 'whether it jumps', have: 'what it has', like: 'what it likes', used: 'what it is used for' };
  const by = (lo, hi) => { const m = new Map(); for (const [k, v] of brain.ties) { if (!k.includes('|') || k[0] === '<' || v < lo || v > hi) continue; const [t, a] = k.split('|'), tie = W(t), asked = brain.words[+a] || ''; if (!tie || !verbs.test(asked) || /^(is|on|in|can|has|and|flows|not|like|⊢)$/.test(tie)) continue; m.set(tie, (m.get(tie) || new Set()).add(NICE[asked] || asked)); } return [...m].sort((p, q) => q[1].size - p[1].size).slice(0, 6); };
  const row = ([t, a]) => `<li><b>${esc(t)}</b>: ${[...a].slice(0, 7).map(esc).join(', ')}</li>`, yes = by(0.7, 1), no = by(0, 0.34);
  box.innerHTML = `<div><h3>Carries these over</h3><ul>${yes.map(row).join('') || '<li>Nothing yet</li>'}</ul></div><div><h3>Says nothing about these</h3><ul>${no.map(row).join('') || '<li>Nothing yet</li>'}</ul></div>`;
}

/* ---------- compare ---------- */
const CMP = [['Cells', '613,551, and growing', 'None; billions of weights', 'About 86 billion'], ['Learns by', 'Local spikes, surprise and dopamine', 'Backpropagation over a huge text set', 'Local spikes and chemistry'], ['A new fact', 'Heard once, kept', 'Needs retraining, or fits in the prompt', 'Often once, if it matters'], ['What a noun means', 'A bundle of properties; for a few, also a look and a feel', 'Patterns across text, and images in some', 'A lifetime of seeing, touching and using it'], ['Why it said that', 'It can point to the memories it used', 'It can only offer an account of itself', 'Often a good story after the fact'], ['Left alone', 'Mulls things over, plays, sleeps, dreams', 'Nothing runs', 'Never stops'], ['Wires per cell', 'About 9 learned ones', 'Not applicable', 'Thousands'], ['Language and reasoning', 'Short sentences, short chains', 'Far better than this', 'Far better than this'], ['Knows', '1,864 words, 4,399 short memories', 'Much of the written web', 'A lifetime']];
$('cmp').innerHTML = CMP.map(r => `<tr><td>${r[0]}</td><td data-l="This brain">${r[1]}</td><td data-l="Model">${r[2]}</td><td data-l="You">${r[3]}</td></tr>`).join('');
const UP = [['Holds a conversation', 'Remembers who “he” is, says why, picks up where you left off', [29, 86], '%'], ['Says how things are alike or different', 'What do a dak and a mib have in common?', [17, 90], '%'], ['Carries out orders it never practised', 'Push the red cup, when no lesson had a red cup or pushed a cup. Before, it had no body', [0, 75], '%'], ['Solves new kinds of puzzle', 'A is older than B, B is older than C. Is C older than A?', [20, 70], '%'], ['Admits it does not know', 'What does the glorp eat?', [60, 100], '%'], ['Knows when to say no', 'Told Rex is a dog. Is Rex a cat?', [75, 100], '%'], ['Recall quiz', 'Facts from childhood', [94, 100], '%'], ['Guesses by likeness', 'Told a few things about a wug. What is it?', [60, 70], '%'], ['Odd wordings', 'Is snow truly cold? Name the color of the frog', [64, 64], '%'], ['Signals sent per answer', 'Fewer is better', [84490, 95344], '']];
$('up').innerHTML = UP.map(([t, s, v, u]) => { const m = u ? 100 : Math.max(...v), f = x => u ? x + u : x.toLocaleString('en'); return `<div><h3>${t}</h3><p>${s}</p>${['Before', 'Now'].map((n, i) => `<div class="b${i ? ' now' : ''}"><span>${n}</span><i style="width:${Math.max(1, v[i] / m * 100)}%"></i><b>${f(v[i])}</b></div>`).join('')}</div>`; }).join('');
/* the moves it worked out for itself */
const FROM = ['the word the memory is about', 'the word the memory leaves unexplained', 'the strangest word', 'the rarest word', 'the last word'], WITH = ['something new from that memory', 'words it resembles', 'words spelled like it', 'what it usually goes with'];
const saying = m => m.edit === 3 ? 'Set that memory aside and look again' : m.edit === 1 ? `Drop ${FROM[m.from]}` : m.edit === 0 ? `Swap ${FROM[m.from]} for ${WITH[m.to]}` : `Keep ${FROM[m.from]}, and add ${WITH[m.to]}`;
const born = m => `<li><b>${saying(m)}</b><span>Day ${m.day + 1}, puzzling over “${esc(m.when)}?”</span></li>`;
function moves(list) { $('moves').innerHTML = list.length ? list.slice().sort((p, q) => p.day - q.day).map(born).join('') : '<li><b>None yet</b><span>It starts with no idea how to think a problem through.</span></li>'; }
$('nf').textContent = (Curriculum.facts.length + Curriculum.talk.length + 2).toLocaleString('en');

/* ---------- saving (this browser only) and waking up ---------- */
const store = (mode, f) => new Promise((ok, no) => { const q = indexedDB.open('lofi-brain', 1); q.onupgradeneeded = () => q.result.createObjectStore('b'); q.onerror = no; q.onsuccess = () => { const t = q.result.transaction('b', mode), r = f(t.objectStore('b')); t.oncomplete = () => { ok(r.result); q.result.close(); }; t.onerror = no; }; });
var due = false; let kt, dirty = false, last = 0; const quietly = () => { dirty = true; if (performance.now() - last > 90000) { last = performance.now(); keep(); } };      // its own thoughts are saved now and then
const put = async () => { dirty = false; last = performance.now(); try { await store('readwrite', s => s.put({ v: 5, bytes: brain.save(), mine, life, at: Date.now() }, 'me')); } catch {} };
function keep() { dirty = true; clearTimeout(kt); kt = setTimeout(() => { due = true; }, 4000); }      // written out at the next quiet moment
document.addEventListener('visibilitychange', () => { if (!document.hidden || !dirty || !ready || flat || (job && !job.idle)) return; if (job) { while (!job.g.next().done); job = null; brain.settle3(); } due = false; put(); });
async function unzip(b64) { const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
const SIZE = 8e6;                                   // roughly how big the brain file is
bars(null); requestAnimationFrame(frame);
(async () => {
  let saved = null; try { saved = await Promise.race([store('readonly', s => s.get('me')), new Promise(r => setTimeout(r, 2500))]); } catch {}
  try {
    const f = await fetch('lobe.json'), all = SIZE, rd = f.body.getReader(), got = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; got.push(value); n += value.length; $('phase').textContent = `Waking up… ${Math.min(99, n / all * 100 | 0)}%`; }
    shipped = JSON.parse(await new Blob(got).text())[0];
  } catch {}
  let came = false;
  if (saved && saved.v === 5) try { brain = Brain.load(saved.bytes); mine = saved.mine; life = saved.life; came = true; } catch {}
  if (!came && shipped) try { brain = Brain.load(await unzip(shipped.gz)); life = shipped.life; came = true; } catch {}
  let carried = [];
  if (came && saved && saved.v < 5) try {       // a brain from an earlier version: teach this one whatever it had been told
    await store('readwrite', s => s.put(saved, 'me-v' + saved.v));
    const have = new Set([...Curriculum.facts, ...Curriculum.stock, ...Curriculum.talk.map(t => t[1]), 'i am happy today', 'i am a bit sad', 'i am tired and slow']);
    const old = saved.v === 4 ? (() => { const b = Brain.load(saved.bytes), seen = new Set(), l = []; for (let c = 0; c < b.H; c++) { if (!(b.tag[c] > 0) || seen.has(c)) continue; const m = b.engram(c); m.index.forEach(i => seen.add(i)); if (m.ids.length > 1) l.push(m.ids.map(w => b.words[w]).join(' ')); } return l; })() : oldFacts(saved.bytes); for (const f of World.facts) have.add(f.s);
    carried = [...new Set(old)].filter(s => !have.has(s)).slice(-300);
    for (const s of carried) { const ids = Brain.finish(brain.hear(s.split(' '), { eta: 0.08, bond: 0.1, strict: true })); Brain.finish(brain.encode(ids.filter(x => x > 2), { tag: 1.3, from: 1 })); }
    if (carried.length) Brain.finish(brain.sleep(40 + carried.length * 4)); brain.settle();
  } catch {}
  ready = true; if (carried.length) { const li = entry('This brain was upgraded.'); li.querySelector('.a').textContent = `kept ${carried.length} ${carried.length === 1 ? 'fact' : 'facts'} you taught it`; li.querySelector('.w').textContent = carried.slice(-3).map(s => '“' + s + '”').join(', '); keep(); }
  dayText(); bars(mine || (shipped && shipped.curve)); moves(brain.moves.filter(Boolean));
  if (!came) { raise(); return; }       // could not unpack it: raise one here instead
  sayBox('hello'); look($('wq').value); blink = []; guess(); links(); if (brain.deep && !(brain.body && brain.body.things)) brain.birthRoom(); if (brain.mind) brain.mind.asks = null; since = performance.now();
  // you were gone for a while. Its life went on
  const gone = saved && saved.v === 5 && saved.at ? (Date.now() - saved.at) / 36e5 : 0; if (brain.deep && gone > 0.5) { const found = [], n = Math.min(90, 15 + gone * 12 | 0); let slept = 0; lock(true, 'It is waking up'); add(function* () { for (let i = 0; i < n; i++) { const t = yield* brain.muse(); if (t.kind === 'insight' || t.learned) found.push(t.learned || t.text); if (t.kind === 'wonder') brain.mind.asks = null; if (t.kind === 'sleepy') { yield* brain.nightfall({ replays: 120 }); slept++; } } if (!slept && gone > 6) { yield* brain.nightfall({ replays: 160 }); slept++; } }, { fast: true, label: 'Waking up', done() { lock(false); const li = entry('While you were away'); li.querySelector('.a').textContent = `${slept ? 'it slept, ' : ''}and ${found.length ? 'worked out ' + found.length + (found.length === 1 ? ' thing' : ' things') : 'mulled things over'}`; li.querySelector('.w').textContent = found.slice(0, 3).join(', '); after(); } }); }
})();
if (location.hash === '#test') window.lofi = { get brain() { return brain; }, get busy() { return !!job || jobs.length > 0; } };
}
