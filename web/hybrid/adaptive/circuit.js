'use strict';
// The shared local predictor uses float32 currents and eight soft-reset LIF ticks.
// Each candidate has its own population. The 225 parameters are tied across them.
function predict(weights,links,source){
  const n=links.length, row=links[source];
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const col=links.map((_,j)=>sum(links.map(line=>line[j])));
  const global=[sum(row),sum(col),sum(col.map(x=>Math.max(0,x-1)))].map(x=>x/n);
  const f=Math.fround;
  const dot=(w,x,b)=>w.reduce((s,a,i)=>f(s+f(a*f(x[i]))),b);
  const cells=[];
  const raw=col.map((d,i)=>{
    const x=[row[i],d,...global];
    const count=weights['pre.weight'].map((w,j)=>{
      const u=dot(w,x,weights['pre.bias'][j]);
      let voltage=0, spikes=0;
      for(let t=0;t<8;t++){
        voltage=f(f(f(.8)*voltage)+u);
        if(voltage>=1){spikes++;voltage=f(voltage-1);}
      }
      return spikes;
    });
    cells.push(count);
    const v=dot(weights['post.weight'][0],count.map(c=>c/8),weights['post.bias'][0]);
    return 1/(1+Math.exp(-v));
  });
  const probs=raw.map(x=>x/sum(raw));
  return {cells,probs,best:probs.indexOf(Math.max(...probs))};
}
function ring(delay,enabled){
  if(!enabled) return 1.14*.965**delay>.36;
  let v=[0,0,0], last=[1,0,0];
  for(let i=0;i<delay;i++){
    v=v.map((z,j)=>last[j]?0:.72*z+1.14*last[(j+2)%3]);
    last=v.map(z=>Number(z>=1));
    v=v.map((z,j)=>last[j]?0:z);
  }
  return last.includes(1);
}
class Bank{
  constructor(a,limit,seed=511){
    this.a=a;this.limit=limit;this.slots=Math.min(limit,2);this.rows=[];
    this.seed=seed;this.evicted=0;this.steps=0;this.wins=0;
  }
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  find(ctx,obj,pulse){
    return this.rows.find(r=>.58*Number(pulse&&ctx===r.ctx)+.58*Number(obj===r.obj)>=1);
  }
  train(ctx,obj,reward,pulse){
    if(!pulse) return null;
    this.steps++;
    let r=this.find(ctx,obj,true);
    if(!r){
      if(this.rows.length===this.slots) this.slots=Math.min(this.limit,this.slots*2);
      let order=Array.from({length:this.a},()=>this.random());
      if(this.rows.length===this.limit){
        const i=this.rows.indexOf(this.rows.reduce((a,b)=>a.age<b.age?a:b));
        order=this.rows[i].order;this.rows.splice(i,1);this.evicted++;
      }
      r={ctx,obj,order,w:Array(this.a).fill(0)};this.rows.push(r);
    }
    r.age=this.steps;
    let a=r.w.findIndex(x=>x>=1);
    if(a<0){
      const scores=r.order.map((p,j)=>p-(r.w[j]<0?100:0));
      a=scores.indexOf(Math.max(...scores));
    }
    const ok=reward(a);
    if(!ok&&r.w[a]>=1) r.w=r.w.map(x=>Math.max(0,x));
    r.w[a]=Math.min(1.12,Math.max(-.65,r.w[a]+(ok?1:-1)*2.1*.93**3));
    this.wins+=Number(ok);
    return {action:a,ok};
  }
  read(c,o,pulse){
    const row=this.find(c,o,pulse);
    return row?row.w.findIndex(v=>v>=1):-1;
  }
  replay(pulse){
    const links=Array.from({length:this.a},()=>Array(this.a).fill(0));
    for(let i=0;i<this.a;i++){
      const left=this.read(0,i,pulse),right=this.read(1,i,pulse);
      if(left>=0&&right>=0)links[left][right]++;
    }
    return links;
  }
}
if(typeof module!=='undefined')module.exports={predict,ring,Bank};
