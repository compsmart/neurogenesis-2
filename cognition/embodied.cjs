// Hold appearance constant, intervene on one hidden variable, and check
// which beliefs change before vs after a new measurement.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const B=require('../web/bio8'),{Objects}=require('../web/v9/objects');
const {rand}=require('../web/v9/island');
const gym=require('../web/v9/gym.json');
const rng=rand(879),trials=[];
for(let i=0;i<24;i++){
  const o=new Objects({net:new B.Population(100000000,719+i)},gym);
  const name='specimen'+String.fromCharCode(97+i);
  o.names.push(name);
  const mass=30+Math.floor(rng()*65),loaded=140+Math.floor(rng()*100);
  o.bench.items.set(name,[6,0,60,loaded]);
  o.sense('nova','look');o.sense('nova','dip');
  const before=o.predict(name,'float');
  o.sense(name,'look');
  const guess=o.predict(name,'float'),label=o.measure(name,'shape');
  const prior=o.read(name,'float');
  o.sense(name,'dip');o.sense(name,'lift');
  const original=o.read(name,'float'),weak=o.read(name,'lift');
  o.setCapacity(280);
  const pending=o.read(name,'lift');
  o.sense(name,'lift');
  const strong=o.read(name,'lift');
  o.changeMass(name,mass);
  const unseen=o.read(name,'float');
  o.sense(name,'dip');
  const after=o.read(name,'float');
  o.net.mode='off';
  trials.push({name,loaded,mass,label,before,guess,prior,original,weak,pending,strong,unseen,after,
    silenced:o.read(name,'float')});
}
const info={n:trials.length,unknownBefore:trials.filter(t=>t.before===null&&t.prior===null).length,
  wrongGuesses:trials.filter(t=>t.guess?.value===1&&t.original===0).length,
  sensorUpdates:trials.filter(t=>t.original===0&&t.unseen===0&&t.after===1).length,
  strengthChanges:trials.filter(t=>t.weak===0&&t.pending===null&&t.strong===1).length,
  silenced:trials.filter(t=>t.silenced===null).length};
const result={info,trials},file=__dirname+'/results/embodiment.json';
if(process.argv.includes('--write'))fs.writeFileSync(file,JSON.stringify(result,null,2)+'\n');
else assert.deepEqual(result,JSON.parse(fs.readFileSync(file,'utf8')));
console.log(info);
