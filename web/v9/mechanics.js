// Induce a relation from remembered trials. Training never reads the
// simulator's fluid density, displacement calculation or test targets.
(function(root){
'use strict';
const B=typeof module==='object'?require('../bio8'):root.Bio;
const I=typeof module==='object'?require('./island'):root.V9Island;
function fit(rows,powers=[0,1,2,3,4]){
  if(rows.length<6||new Set(rows.map(r=>r.float)).size<2)return null;
  let best;
  for(const p of powers){
    const z=rows.map(r=>({v:r.mass/r.size**p,y:r.float})).sort((a,b)=>a.v-b.v);
    for(let i=1;i<z.length;i++){
      if(z[i-1].v===z[i].v)continue;
      const t=(z[i-1].v+z[i].v)/2;
      for(const below of [true,false]){
        const correct=z.reduce((n,r)=>n+Number((r.v<t)===below===Boolean(r.y)),0);
        if(!best||correct>best.correct)best={p,t,below,correct,n:rows.length};
      }
    }
  }
  return best;
}
const predict=(rule,r)=>Number((r.mass/r.size**rule.p<rule.t)===rule.below);
function specimens(seed,count,extra=false){
  const rand=I.rand(seed);
  return Array.from({length:count},(_,i)=>{
    const edge=extra?(rand()<.5?20+Math.floor(rand()*14):76+Math.floor(rand()*20)):34+Math.floor(rand()*42);
    const mass=extra?5+Math.floor(rand()*495):5+Math.floor(rand()*295);
    return [i%2?6:7,Math.floor(rand()*6),edge,mass];
  });
}
class Mechanics{
  constructor(objects){
    this.o=objects;
    this.count=0;
    this.trial=0;
  }
  train(){
    const examples=specimens(9317,160);
    for(const [i,item] of examples.entries()){
      const x='specimen'+i;
      this.o.bench.items.set(x,item);
      const seen={};
      for(const action of ['look','lift','dip']){
        Object.assign(seen,this.o.bench.sample(x,action));
      }
      this.o.bench.items.delete(x);
      for(const f of ['size','mass','shape','float']){
        const k=B.code('physics '+i+' '+f);
        this.o.net.present(k,10000+seen[f],{correction:true});
      }
    }
    this.count=examples.length;
    return this.rules();
  }
  experiences(){
    const rows=[];
    for(let i=0;i<this.count;i++){
      const r={};
      for(const f of ['size','mass','shape','float']){
        r[f]=this.o.net.read(B.code('physics '+i+' '+f))-10000;
      }
      if([6,7].includes(r.shape)&&r.size>0&&r.mass>0&&[0,1].includes(r.float))rows.push(r);
    }
    return rows;
  }
  rules(){
    const data=this.experiences();
    return [6,7].map(shape=>fit(data.filter(r=>r.shape===shape)));
  }
  // Sample an unfamiliar object and predict from measurements first.
  tryOne(){
    const i=this.trial++;
    const item=specimens(85992+i*417,1)[0];
    item[0]=i%2?7:6;
    const x='probe'+i;
    this.o.bench.items.set(x,item);
    const seen={...this.o.bench.sample(x,'look'),...this.o.bench.sample(x,'lift')};
    const rule=this.rules()[seen.shape-6];
    const guess=rule?predict(rule,seen):null;
    const {float}=this.o.bench.sample(x,'dip');
    this.o.bench.items.delete(x);
    return {shape:this.o.decode(1,seen.shape),mass:seen.mass,size:seen.size,guess,float};
  }
}
const api={Mechanics,fit,predict,specimens};
if(typeof module==='object')module.exports=api;else root.V9Mechanics=api;
})(globalThis);
