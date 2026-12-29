'use strict';
/* Talk to the brain in a terminal.  node scripts/chat.js [brain-file] */
const readline = require('readline'), { engine, trained, describe } = require('./load.js');
const { Brain } = engine('v3'), brain = Brain.load(trained('v3', process.argv[2])), go = Brain.finish;
const HELP = `Say anything, or:
  :good  :wrong            praise or scold the last answer
  :sleep                   replay the day into cortex, then dream
  :damage <region> <0-100> silence a share of a region (${brain.list.map(r => r.name).join(', ')})
  :moves                   the thinking moves it invented
  :memories <word>         what it remembers about a word
  :save <file>  :quit`;
console.log(`${brain.N.toLocaleString('en')} cells, ${brain.synapses().toLocaleString('en')} learned synapses, ${brain.words.length - 3} words. :help for commands.`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'you    ' });
rl.prompt();
rl.on('line', line => {
  const [cmd, ...arg] = line.trim().split(/\s+/);
  try {
    if (cmd === ':quit') return rl.close();
    else if (cmd === ':help') console.log(HELP);
    else if (cmd === ':good' || cmd === ':wrong') { go(brain.feedback(cmd === ':good' ? 1 : -1)); console.log('       (noted)'); }
    else if (cmd === ':sleep') { const dreams = [], n = go(brain.sleep(110, { dream: 3, onDream: d => dreams.push(d) })); console.log(`       (${n} memories replayed. dreamt: ${dreams.join('; ') || 'nothing'})`); }
    else if (cmd === ':damage') { const r = brain.R[arg[0]]; if (!r) console.log('       no such region'); else { r.loss = Math.min(100, Math.max(0, +arg[1] || 0)) / 100; console.log(`       (${arg[0]}: ${Math.round(r.loss * 100)}% silenced)`); } }
    else if (cmd === ':moves') brain.moves.filter(Boolean).forEach(m => console.log(`       day ${m.day + 1}: ${describe(m)}   (from "${m.when}?")`));
    else if (cmd === ':memories') { const id = brain.id.get((arg[0] || '').toLowerCase()); console.log(id > 2 ? brain.memoriesOf(id).map(m => '       ' + m).join('\n') || '       nothing' : '       never heard of it'); }
    else if (cmd === ':save') { require('fs').writeFileSync(arg[0], brain.save()); console.log('       (saved)'); }
    else if (line.trim()) console.log('brain  ' + (go(brain.turn(line)).text || '(silence)'));
  } catch (e) { console.log('       ' + e.message); }
  rl.prompt();
});
