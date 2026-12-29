// Parallel-free repeatable assessment of the interactive code.
'use strict';
const open=require('./open.cjs'),fs=require('node:fs'),assert=require('node:assert/strict');
const B=require('../web/bio8'),{Voyager,island,routes}=require('../web/v9/island');
const State=require('../web/v9/state');
const path=__dirname+'/results/';
const write=(name,obj)=>{
  const text=JSON.stringify(obj,null,2)+'\n';
  if(process.argv.includes('--write'))fs.writeFileSync(path+name+'.json',text);
  else assert.deepEqual(obj,JSON.parse(fs.readFileSync(path+name+'.json','utf8')));
};
async function old(){
  const a=await open(), conversation=[];
  for(const t of require('../bio/results/conversation.json').messages)
    conversation.push({prompt:t.prompt,v8:t.guided,v9:a.reply(t.prompt)});
  write('conversation',conversation);
  const b=await open(), counts={learned:0,explicit:0,pronoun:0,paraphrase:0,falseAffirmation:0};
  for (const {noun,rows} of require('../bio/results/paraphrase.json').trials){
    const [lesson,pronoun,explicit,paraphrase,foil]=rows.map(([q])=>b.reply(q));
    counts.learned+=Number(lesson.startsWith('Learned'));
    for(const [kind,ans] of Object.entries({pronoun,explicit,paraphrase})){
      const truth=rows[2][1];
      counts[kind]+=Number(ans===truth&&ans.includes(noun)&&ans.startsWith('Yes.'));
    }
    counts.falseAffirmation+=Number(foil.startsWith('Yes.'));
  }
  return counts;
}
async function dialogue(working){
  const a=await open({working});
  const items='zorel kufin tepra silvon kelbra firdal iffen worpa glavon kivan marden pelwin'.split(' ');
  const types=[['robin','animal'],['triangle','shape'],['oak','plant'],['salmon','animal']];
  const counts={n:items.length,taught:0,interrupted:0,nearestNoun:0,auxiliary:0,clarified:0,resolved:0,wrongWrite:0};
  const rows=[];
  for(const [i,x] of items.entries()){
    const [parent,root]=types[i%4],other=types[(i+1)%4][0];
    const lesson=a.reply('A '+x+' is a '+parent+'.');
    counts.taught+=Number(lesson.startsWith('Learned'));
    // Distraction deliberately has a different referent from the subject.
    a.reply('Visit lake');
    for(let i=0;i<6;i++)a.tick();
    const check=s=>s.startsWith('Yes.')&&s.includes(x+' is ')&&s.endsWith(root+'.');
    const interrupted=a.reply('Is it an '+root+'?');
    counts.interrupted+=Number(check(interrupted));
    const baseline=a.memory.infer('class','lake',root);
    counts.nearestNoun+=Number(baseline.answer==='yes'&&baseline.links[0]?.x===x);
    const auxiliary=a.reply('Would you really classify a '+x+' as a '+root+'?');
    counts.auxiliary+=Number(check(auxiliary));
    a.reply('Compare '+x+' and '+other);
    const clarify=a.reply('Is it a '+root+'?');
    counts.clarified+=Number(clarify.startsWith('Which do you mean'));
    const resolved=a.reply(x);
    counts.resolved+=Number(check(resolved));
    const before=a.memory.episodes.length;
    a.reply('A '+x+' is a flower?');
    counts.wrongWrite+=a.memory.episodes.length-before;
    rows.push({x,interrupted,auxiliary,clarify,resolved});
  }
  return {counts,rows};
}
function worlds(){
  const all=[];
  for(let seed=24719;seed<24727;seed++){
    for(const policy of ['curious','random','silent']){
      const lab={state:0,env:island(seed),known:new Set(),net:new B.Population(100000000)};
      if(policy==='silent')lab.net.mode='off';
      const a=new Voyager(lab,seed+2);
      const assess=()=>{
        const result={ok:0,unknown:0,wrong:0};
        const frozen=a.graph();
        for(let start=0;start<8;start++){
          const p=routes(frozen,start,35)[0];
          if(!p){result.unknown++;continue;}
          const end=p.path.reduce((s,k)=>B.step(lab.env,s,k),start);
          result[end===35?'ok':'wrong']++;
        }
        return result;
      };
      const train=()=>{for(let t=0;t<256;t++)a.advance(policy==='random');};
      train();
      const before=assess();
      a.relocate(seed+10000);
      const changed=assess();
      train();
      all.push({seed,policy,before,changed,retrained:assess(),meals:a.meals,surprises:a.surprises});
    }
  }
  return all;
}
async function idle(){
  const a=await open();
  a.objects.auto=false;
  const question=a.reply('Can a vorla fly?');
  a.enqueue('A piano is an instrument. A bird can fly. A vorla is a robin.');
  const trace=()=>({clock:a.clock,lofi:a.lab.brain.t,episodes:a.memory.episodes.length,solved:a.stats.solved,queue:a.shelf.length});
  const initial=trace();a.paused=true;
  for(let t=0;t<120;t++)a.tick();
  const paused=trace();a.paused=false;
  for(let t=0;t<120;t++)a.tick();
  const awake=trace();
  const result={initial,paused,awake,question,unsolicited:a.chat.slice(2),nativeReplay:a.stats.nativeReplay};
  const pending=a.pending.x;
  a.reply('a tool');
  result.shortBound=a.memory.lookup('class',pending)?.y==='tool';
  const saved=State.encode(a),b=await State.restore(saved,open);
  result.restored=b.reply('Can a vorla fly?');
  return result;
}
async function retention(){
  const result={};
  for(const replay of [true,false]){
    const a=await open({replay});a.objects.auto=false;
    const words='wespin podra cefrin quifa tarno jofen mevla nusin blixo prafta'.split(' ');
    for(const w of words)a.reply('A '+w+' is a robin.');
    for(let t=0;t<60;t++)a.tick();
    a.lab.net.mode='slow';
    result[replay?'replayed':'disabled']=words.filter(w=>a.memory.lookup('class',w)?.y==='robin').length;
  }
  return result;
}
(async()=>{
  const w=worlds();
  write('worlds',w);
  const summary={};
  for(const k of ['curious','random','silent'])summary[k]=['before','changed','retrained'].map(t=>w.filter(v=>v.policy===k).reduce((n,v)=>n+v[t].ok,0));
  console.log(summary);
  const regression=await old();console.log(regression);
  const active=await dialogue(true),disabled=await dialogue(false);
  console.log(active.counts,disabled.counts);
  write('references',{active,disabled});
  const sleep=await retention(),quiet=await idle();
  console.log(sleep,quiet);
  write('assessment',{regression,active:active.counts,disabled:disabled.counts,worlds:summary,sleep,quiet});
})().catch(e=>{console.error(e);process.exitCode=1;});
