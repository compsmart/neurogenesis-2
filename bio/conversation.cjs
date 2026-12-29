// Repeat a live exchange without sharing state between the two agents.
// No answer corrections, reranking or language model in the loop.
'use strict';
const fs=require('node:fs');
const {setTimeout:pause}=require('node:timers/promises');
const assert=require('node:assert/strict');
const {Lab}=require('../web/bio8');
const Brain=require('../web/brain');
const init=()=>Lab.open(require('../web/bio8.json'),Brain,require('../web/lobe.json')[0]);
const prompts=[
  'Hello. My name is Brad.', 'What is my name?',
  'A niff is a poodle.', 'What is a niff?', 'Is it an animal?', 'Is a niff an animal?', 'Why?',
  'You mentioned an owl. What has that got to do with a niff?',
  'A niff is a tulip.', 'Is a niff an animal?', 'Is a niff a plant?',
  'Do niffs grow in gardens?', 'What did I say a niff was before?',
  'A dax is a niff.', 'Is a dax a plant?',
  'Where are you?', 'Visit mill then garden.', 'Where are you now?',
  'Go back to the previous place.', 'Reach market after lake.', 'Find food.',
  'How did you do that?', 'What would you do if the door were locked?', 'What is a dax?',
  'Ask me', 'A tool.', 'Is an instrument a tool?', 'An instrument is a tool.',
  'Is a violin a tool?', 'Is a piano a tool?', 'What about a piano?',
  'Explain what a tool is in your own words.', 'What do you want to learn next?'
];
(async()=>{
  const g=await init(),n=await init();
  const state=()=>({guidedTick:g.brain.t,nativeTick:n.brain.t,stored:g.net.rows.size,
                    nativeMemories:n.brain.memories,room:g.state,lessons:g.journal.length});
  const messages=[];
  let idle;
  for (const q of prompts) {
    const guided=g.reply(q),native=Brain.finish(n.brain.turn(q));
    messages.push({turn:messages.length+1,prompt:q,guided,native:native.text,kind:native.kind,position:g.state});
    if(messages.length===7) {
      const before=state();
      await pause(10000);
      idle={afterTurn:7,seconds:10,before,after:state()};
      assert.deepEqual(idle.before,idle.after);
    }
  }
  const log={idle,messages};
  const path=__dirname+'/results/conversation.json';
  if (process.argv.includes('--write')) fs.writeFileSync(path,JSON.stringify(log,null,2)+'\n');
  else assert.deepEqual(log,JSON.parse(fs.readFileSync(path,'utf8')));
  console.log('Turns per mode',messages.length,'idle probe',idle);
})().catch(e=>{console.error(e);process.exitCode=1;});
