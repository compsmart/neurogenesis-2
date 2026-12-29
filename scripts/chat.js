'use strict';
/* Talk to the brain in a terminal.  node scripts/chat.js [brain-file] */
const readline = require('readline'), { engine, trained, describe } = require('./load.js');
const { Brain } = engine('v5'), brain = Brain.load(trained('v5', process.argv[2])), go = Brain.finish;
const HELP = `Say anything, or:
  :good  :wrong            praise or scold the last answer
  :ask                     let it ask you something; answer in a word or two
  :think [n]               leave it alone for n idle moments (20) and see what it does
  :what <word>             the properties it knows a thing by
  :sleep                   replay the day into cortex, then dream
  :damage <region> <0-100> silence a share of a region (${brain.list.map(r => r.name).join(', ')})
  :moves                   the thinking moves it invented
  :memories <word>         what it remembers about a word
  :save <file>  :quit`;
console.log(`${brain.N.toLocaleString('en')} cells, ${brain.synapses().toLocaleString('en')} learned synapses, ${brain.words.length - 3} words. :help for commands.`);
const Life = require('../web/life.js'), W = l => l.map(w => brain.words[w]).join(' '); let asked = null;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'you    ' });
rl.prompt();
rl.on('line', line => {
  const [cmd, ...arg] = line.trim().split(/\s+/);
  try {
    if (cmd === ':quit') return rl.close();
    else if (cmd === ':help') console.log(HELP);
    else if (cmd === ':good' || cmd === ':wrong') { go(brain.feedback(cmd === ':good' ? 1 : -1)); console.log('       (noted)'); }
    else if (cmd === ':ask') { asked = null; for (let k = 0; k < 12 && !asked; k++) { const a = go(brain.wonderAbout(8)); if (a && /^(what|where|who|when|how)$/.test(brain.words[a.q[0]]) && brain.hunch(a.frame, a.about) > 0.4) asked = a; } console.log(asked ? `brain  ${W(asked.q)}?` : '       (nothing comes to mind)'); }
    else if (cmd === ':think') { for (let k = 0; k < Math.min(500, +arg[0] || 20); k++) { const m = brain.deep && go(brain.muse()); if (m && (m.text || m.q)) console.log(`       ${m.kind}: ${m.text || m.q + '?'}${m.steps ? '  because ' + m.steps.join(', ') : ''}`); } }
    else if (cmd === ':what') { const id = brain.id.get((arg[0] || '').toLowerCase()); console.log(id > 2 && brain.deep ? brain.facetsOf(id).map(f => `       ${f.tie} ${brain.words[f.value]}`).join('\n') || '       nothing' : '       never heard of it'); }
    else if (cmd === ':sleep') { const dreams = [], n = go(brain.sleep(110, { fresh: true, dream: 3, onDream: d => dreams.push(d) })); console.log(`       (${n} memories replayed. dreamt: ${dreams.join('; ') || 'nothing'})`); }
    else if (cmd === ':damage') { const r = brain.R[arg[0]]; if (!r) console.log('       no such region'); else { r.loss = Math.min(100, Math.max(0, +arg[1] || 0)) / 100; console.log(`       (${arg[0]}: ${Math.round(r.loss * 100)}% silenced)`); } }
    else if (cmd === ':moves') brain.moves.filter(Boolean).forEach(m => console.log(`       day ${m.day + 1}: ${describe(m)}   (from "${m.when}?")`));
    else if (cmd === ':memories') { const id = brain.id.get((arg[0] || '').toLowerCase()); console.log(id > 2 ? brain.memoriesOf(id).map(m => '       ' + m).join('\n') || '       nothing' : '       never heard of it'); }
    else if (cmd === ':save') { require('fs').writeFileSync(arg[0], brain.save()); console.log('       (saved)'); }
    else if (asked && line.trim() && !Brain.asks(line, Brain.tokens(line))) {
      const a = asked, t = Brain.flip(Brain.tokens(line)); asked = null; for (const w of t) if (!brain.id.has(w)) go(brain.hear([w], { strict: true }));
      const whole = t.includes(brain.words[a.about]) || t.length > 4 ? null : go(brain.phrase(a, t.map(w => brain.id.get(w)))), s = whole ? W(whole) : t.join(' ');
      go(Life.learn(brain, { s }, W(a.q))); brain.satisfied(a, true); console.log(`brain  ${s}`);
    } else if (line.trim()) console.log('brain  ' + (go(brain.deep ? brain.converse(line) : brain.turn(line)).text || '(silence)'));
  } catch (e) { console.log('       ' + e.message); }
  rl.prompt();
});
