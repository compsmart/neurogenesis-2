'use strict';
const NGWorld=(()=>{
function random(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}
function shuffle(xs,rng){
  const out=xs.slice();
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
function layout(seed,n=24){
  const rng=random(seed),rooms=shuffle(Array.from({length:n},(_,i)=>i),rng);
  const map=[];
  for(const [i,room] of rooms.entries()){
    const paths=[rooms[(i+n-1)%n],rooms[(i+1)%n]];
    const options=rooms.filter(x=>x!==room&&!paths.includes(x));
    paths.push(options[Math.floor(rng()*options.length)]);
    map[room]=shuffle(paths,rng);
  }
  return map;
}
// The learner is never passed a world, the generator or the targets during play.
class Explorer{
  constructor(seed){
    this.rows=new Map();this.rng=random(seed);
    this.coverage=0;this.steps=0;
  }
  observe(room,action,next){
    if(!this.rows.has(room))this.rows.set(room,Array(3).fill(null));
    const row=this.rows.get(room);
    if(row[action]===null)this.coverage++;
    row[action]=next;
    this.steps++;
  }
  search(start,match){
    const todo=[{room:start,path:[]}],seen=new Set([start]);
    for(const {room,path} of todo){
      if(match(room))return path;
      for(const [a,b] of (this.rows.get(room)||[]).entries()){
        if(b!==null&&!seen.has(b)){
          seen.add(b);
          todo.push({room:b,path:path.concat(a)});
        }
      }
    }
    return null;
  }
  plan(start,goal){return this.search(start,room=>room===goal)}
  select(room,directed=true){
    const pick=xs=>xs[Math.floor(this.rng()*xs.length)];
    if(directed){
      const missing=r=>[0,1,2].filter(a=>this.rows.get(r)?.[a]==null);
      const actions=missing(room);
      if(actions.length)return pick(actions);
      const path=this.search(room,r=>missing(r).length>0);
      if(path)return path[0];
    }
    return pick([0,1,2]);
  }
}
return {random,shuffle,layout,Explorer};
})();
if(typeof module!=='undefined')module.exports=NGWorld;
