// Blinded probes. Predictions receive one numeric channel, with no source info.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const B=require('../web/bio8'),{Associations,pack}=require('../web/senses/perception');
const data=JSON.parse(fs.readFileSync('out/senses/observations.json'));
const train=data.filter(x=>x.part==='train'),test=data.filter(x=>x.part==='test');
const samples=new Set(train.map(x=>x.file));
assert.equal(samples.size,112);
assert.equal(test.length,144);
assert.ok(test.every(x=>!samples.has(x.file)));
const seedExamples=train.map(t=>({word:t.label,signature:pack(t)}));
const catalog={examples:seedExamples,demos:test.filter(t=>t.preview).map(t=>({src:t.preview,credit:t.source}))};
const trials=[],summary=[];
for(const channel of ['visual','lens','sound']){
  for(const n of channel==='sound'?[18]:[1,5,20]){
    const net=new B.Population(100000000),bank=new Associations(net);
    const seen={};
    for(const x of train){
      if(!x[channel]||(seen[x.label]||0)>=n)continue;
      bank.train(x,x.label);seen[x.label]=(seen[x.label]||0)+1;
    }
    net.sleep();
    const scores={channel,n,learned:seen,correct:0,unknown:0,total:0,silenced:0};
    for(const t of test.filter(x=>x.file.endsWith(channel==='sound'?'.wav':'.jpg'))){
      const observation={[channel]:t[channel]};
      const r=bank.predict(observation,channel);
      const guess=r?.accepted?r.noun:null;
      scores.total++;
      scores.correct+=Number(guess===t.label);scores.unknown+=Number(!guess);
      net.mode='off';scores.silenced+=Number(!!bank.predict(observation,channel));net.mode='both';
      trials.push([channel,n,t.source,t.label,guess,r?+r.score.toFixed(6):null]);
    }
    assert.equal(scores.silenced,0);
    console.log(channel,n,scores.correct,'/',scores.total,'abstained',scores.unknown);
    summary.push(scores);
  }
}
const report={summary,training:train.map(t=>[t.file,t.source]),columns:['channel','examplesPerClass','source','actual','guess','similarity'],trials};
for(const [path,obj] of [['senses/results/media.json',report],['web/senses/course.json',catalog]]){
  if(process.argv.includes('--write'))fs.writeFileSync(path,JSON.stringify(obj)+'\n');
  else assert.deepEqual(obj,JSON.parse(fs.readFileSync(path)));
}
