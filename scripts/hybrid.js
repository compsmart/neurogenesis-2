'use strict';
const fs=require('node:fs'),path=require('node:path'),readline=require('node:readline');
const {study,load}=require('../experiment/checkpoint'),weights=require('../web/hybrid/readout.json');
const root=process.argv[2]||'out/session';
const data=path.join(root,'brain.bin'),index=path.join(root,'index.json');
const h=fs.existsSync(data)?load(fs.readFileSync(data),JSON.parse(fs.readFileSync(index)),weights):study(weights).h;
console.log(h.brain.N,'cells · :ask, :yes, :no, :sleep, :rules, :save, :quit');
let pending;
const rl=readline.createInterface({input:process.stdin,output:process.stdout});
rl.on('line',raw=>{
  const t=raw.trim();
  if(!t)return;
  if(t===':quit')return rl.close();
  if(t===':ask'){pending=h.question();return console.log(pending?.text||'No open rule questions.')}
  if(t===':yes'||t===':no')return console.log(h.verify(pending,t===':yes')?'Learned.':'Ask for an open question first.');
  if(t===':rules')return console.table(h.review().rules);
  if(t===':sleep')return console.log('Replays',h.sleep());
  if(t===':save'){
    fs.mkdirSync(root,{recursive:true});
    fs.writeFileSync(data,h.brain.save());
    fs.writeFileSync(index,JSON.stringify(h.index()));
    return console.log('Saved in',root);
  }
  const r=h.send(t);console.log(r.route,'·',r.text);
});
