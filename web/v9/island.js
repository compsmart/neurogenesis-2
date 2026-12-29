// Island dynamics are visible only to the executor. Planning receives a
// freshly recalled transition graph, never the environment or its seed.
(function(root){
'use strict';
const B=typeof module==='object'?require('../bio8'):root.Bio;
const cue=(s,a)=>200000+s*6+a;
const rand=seed=>{
  const next=()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
  };
  next.state=()=>seed;
  return next;
};
function island(seed){
  const r=rand(seed), shuffle=a=>{
    for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[j],a[i]]=[a[i],a[j]];}
    return a;
  };
  const ring=shuffle([0,1,2,3,4,5,6,7]), doors=[];
  ring.forEach((s,i)=>{doors[s]=shuffle([ring[(i+7)%8],ring[(i+1)%8],ring[(i+3)%8]]);});
  return {doors,key:ring[2],gate:ring[6]};
}
const reach=(s,d)=>d===35?s===35:s!==35&&s%9===d;
function routes(graph,start,target){
  if(reach(start,target))return [{path:[],support:0,score:0}];
  const choices=[];
  // Roll out one breadth-first prediction for each plausible first action.
  for(const e of graph.get(start)||[]){
    if(e.to===start)continue;
    const q=[{s:e.to,path:[e.a],weakest:e.n}], seen=new Set([start,e.to]);
    for(const {s,path,weakest} of q){
      if(reach(s,target)){
        choices.push({path,support:weakest,score:path.length+.5*(16-weakest)/16});
        break;
      }
      for(const edge of graph.get(s)||[]){
        if(seen.has(edge.to))continue;
        seen.add(edge.to);
        q.push({s:edge.to,path:path.concat(edge.a),weakest:Math.min(weakest,edge.n)});
      }
    }
  }
  return choices.sort((a,b)=>a.score-b.score);
}
function curious(graph,s,visited,rng){
  const q=[{s,path:[]}],seen=new Set([s]);
  for(const node of q){
    if(node.s===35)continue;
    const missing=[0,1,2,3,4,5].filter(a=>!visited.has(node.s*6+a));
    if(missing.length)return node.path[0]??missing[Math.floor(missing.length*rng())];
    for(const e of graph.get(node.s)||[]){
      if(seen.has(e.to))continue;
      seen.add(e.to);q.push({s:e.to,path:node.path.concat(e.a)});
    }
  }
}
class Voyager {
  constructor(lab,seed=281){
    this.lab=lab;this.rng=rand(seed);this.visited=new Set();this.hunger=0;
    this.meals=0;this.steps=0;this.surprises=0;this.choices=[];this.tour=[];this.last=[];
    this.trail=[0];this.task=null;
  }
  relocate(seed,forget=false){
    this.seed=seed;this.lab.env=island(seed);this.lab.state=0;
    this.trail=[0];this.last=[];this.visited.clear();this.choices=[];
    if(forget)this.lab.known.clear();
  }
  graph(){
    const g=new Map();
    for(const id of this.lab.known){
      const {label,n}=this.lab.net.predict(200000+id);
      if(label<0||label>35)continue;
      const s=Math.floor(id/6);
      if(!g.has(s))g.set(s,[]);
      g.get(s).push({a:id%6,to:label,n});
    }
    return g;
  }
  execute(a,learn=true){
    const lab=this.lab, from=lab.state;
    const k=cue(from,a),expected=lab.net.read(k),to=B.step(lab.env,from,a);
    const wrong=expected>=0 && to!==expected;
    if(wrong){
      this.surprises++;
      if(this.visited.size>=lab.known.size)this.visited.clear();
    }
    if(learn && lab.net.mode==='both'){
      if(expected!==to) lab.net.present(k,to,{correction:true});
      lab.known.add(k-200000);
    }
    this.visited.add(k-200000);
    lab.state=to;lab.inspect=k;this.steps++;this.hunger++;
    if(to===35){this.meals++;this.hunger=0;}
    if(from%9!==to%9){this.trail.push(to%9);this.trail=this.trail.slice(-100);}
    return {from,a,to,expected,wrong};
  }
  resetIfFed(){
    if(this.lab.state===35){this.lab.state=0;this.trail.push(0);this.trail=this.trail.slice(-100);}
  }
  // Execute one physical step at a time during autonomous exploration.
  advance(random=false){
    this.resetIfFed();
    const s=this.lab.state, g=random?new Map():this.graph();
    this.choices=random?[]:routes(g,s,35);
    const eat=this.choices[0]?.path[0];
    let a;
    if(!random) a=this.hunger>=40&&eat!==undefined?eat:curious(g,s,this.visited,this.rng)??eat;
    const step=this.execute(a??Math.floor(this.rng()*6));
    this.last=[step];
    return step;
  }
  // Explicit commands replan after a prediction failure and cannot spin forever.
  visit(goals,action){
    this.resetIfFed();
    this.last=[];this.tour=[];this.choices=[];
    if(action!==undefined){this.last.push(this.execute(action));return true;}
    for(const goal of goals){
      let retries=0;
      while(!reach(this.lab.state,goal)){
        const options=routes(this.graph(),this.lab.state,goal);
        if(!this.last.length)this.choices=options;
        if(!options.length||retries++>5)return false;
        for(const a of options[0].path){
          const e=this.execute(a);this.last.push(e);if(e.wrong)break;
        }
      }
      this.tour.push(goal);
    }
    return true;
  }
}
const api={Voyager,routes,island,rand};
if(typeof module==='object')module.exports=api;else root.V9Island=api;
})(globalThis);
