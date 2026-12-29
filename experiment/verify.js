'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {digest}=require('./checkpoint');
const {trained}=require('../scripts/load');
const recorded=require('./results/evaluation.json'),training=require('./results/training.json');
const log=fs.readFileSync(path.join(__dirname,'results/vast.txt'),'utf8');
for(const [name,file] of Object.entries({readout:'../web/hybrid/readout.json',training:'results/training.json',evaluation:'results/evaluation.json'})){
  const data=fs.readFileSync(path.join(__dirname,file));
  assert.ok(log.includes('NGSHA '+name+' '+digest(data)));
  if(name==='readout')assert.equal(digest(data),recorded.readout);
}
assert.equal(digest(trained()),recorded.base);
assert.equal(training.device,'cuda');
assert.deepEqual(training.runs.map(s=>s.seed),[31,71,151]);
for(const run of training.runs)for(const row of run.results){
  for(const m of [row.learned,row.fixed])assert.equal(m.flat().reduce((a,b)=>a+b,0),12288);
  assert.deepEqual(...[row.learned,row.fixed].map(m=>m.map(r=>r[0]+r[1]+r[2])));
}
for(const [label,condition] of Object.entries(recorded.conditions)){
  for(const group of Object.values(condition))for(const row of Object.values(group))
    assert.equal(row.correct+row.wrong+row.abstain,12);
  console.log(label,Object.values(condition.first).reduce((sum,r)=>sum+r.correct,0),'/ 84');
}
if(process.argv[2]){
  const local=JSON.parse(fs.readFileSync(process.argv[2]));
  assert.deepEqual({...local,node:recorded.node},recorded);
  console.log('Matched all counts, hashes, snapshots and outcomes across',recorded.node,local.node);
}
if(process.argv[3])assert.equal(digest(fs.readFileSync(process.argv[3])),recorded.meta.sha256);
console.log('Verified recorded data and hashes');
