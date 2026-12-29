'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {engine,trained}=require('../scripts/load');
const {Brain}=engine(),{Hybrid}=require('../web/hybrid/model');
const course=require('../web/hybrid/course');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
function study(weights){
  const h=new Hybrid(Brain.load(trained()),weights);
  const progress=[...course.train(h)];
  const data=h.brain.save(), index=h.index();
  return {h,data,index,meta:{sha256:digest(data),cells:h.brain.N,words:h.brain.words.length-3,
    memories:h.brain.memories,synapses:h.brain.synapses(),episodes:h.episode,
    replays:progress.filter(x=>x.replays).map(x=>x.replays)}};
}
function load(data,index,weights,mode){
  return new Hybrid(Brain.load(data),weights,mode).restore(index);
}
if(require.main===module){
  const target=process.argv[2]||'out';
  fs.mkdirSync(target,{recursive:true});
  const {data,index,meta}=study(require('../web/hybrid/readout.json'));
  fs.writeFileSync(path.join(target,'brain.bin'),data);
  fs.writeFileSync(path.join(target,'index.json'),JSON.stringify(index));
  console.log(meta);
}
module.exports={study,load,digest};
