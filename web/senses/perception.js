// A local vector index supplies candidate cues. Each candidate's noun must
// actually be recalled from the V9 population. No filename/alt-text fallback.
(function(root){
'use strict';
const node=typeof module==='object';
const B=node?require('../bio8'):root.Bio;
const audio=node?require('./sound'):root.V10Sound;
const dims={lens:512,visual:416,sound:280,timbre:28,motion:16,code:256};
const labelOK=x=>typeof x==='string'&&/^[a-z]{1,16}$/.test(x)&&!['this','that','the','an','it','a','is'].includes(x);
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return Math.max(-1,Math.min(1,s));};
function compact(a){
  return Int8Array.from(a,x=>Math.round(Math.min(1,Math.max(-1,x))*127));
}
function unpack(b,k){
  const v=Float32Array.from(b,x=>x/127);
  if(k==='sound')return v;
  const size=Math.sqrt(dotRaw(v,v))||1;
  return v.map(x=>x/size);
}
function dotRaw(a,b){let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s;}
const channels=o=>Object.keys(dims).filter(k=>o[k]?.length===dims[k]);
function pack(o){
  return Object.fromEntries(channels(o).map(k=>[k,btoa(String.fromCharCode(...new Uint8Array(compact(o[k]).buffer)))]));
}
function unpick(row){
  const out={};
  for(const [k,s] of Object.entries(row)){
    if(!Object.hasOwn(dims,k)||typeof s!=='string'||s.length>1024)throw Error('Unknown feature');
    const b=Int8Array.from(atob(s),c=>c.charCodeAt(0));
    if(b.length!==dims[k])throw Error('Feature length mismatch');
    out[k]=unpack(b,k);
  }
  if(!channels(out).length)throw Error('Empty example');
  return out;
}
function similarity(a,b,kind){
  if(kind==='sound')return audio.similarity(a.sound,b.sound);
  return dot(a[kind],b[kind]);
}
function usable(x,kind){return x[kind]&&dotRaw(x[kind],x[kind])>.001;}
class Associations {
  constructor(net){
    this.net=net;
    this.rows=[];
    this.lexicon=new Map();
    this.mode='lens';
  }
  label(row){
    const response=this.net.predict(row.cue);
    return this.lexicon.get(response.label);
  }
  train(input,noun){
    if(!labelOK(noun))throw Error('Use one English label with up to 16 letters.');
    if(this.net.mode!=='both')throw Error('Restore both pathways to teach.');
    const id=B.wordId(noun);
    if(this.lexicon.has(id)&&this.lexicon.get(id)!==noun)throw Error('Two words share an address.');
    const packed=pack(input);
    const x=unpick(packed);
    if(!channels(x).some(k=>usable(x,k)))throw Error('No measurable features.');
    // Correct the same frame even when the visual encoder was switched.
    const key=JSON.stringify(packed);
    let row=this.rows.find(r=>r.signature===key);
    if(!row&&packed.visual){
      row=this.rows.find(r=>r.visual===packed.visual&&(!r.x.lens||!x.lens));
      if(row?.x.lens&&!x.lens)packed.lens=JSON.parse(row.signature).lens;
    }
    const signature=JSON.stringify(packed);
    if(!row){
      if(this.rows.length>=1024)throw Error('This memory holds 1,024 sensory examples.');
      row={cue:92000000+this.rows.length,x,signature,visual:packed.visual};
      this.rows.push(row);
    }else if(row.signature!==signature){
      row.x=unpick(packed);row.signature=signature;
    }
    this.lexicon.set(id,noun);
    this.net.present(row.cue,id,{correction:true});
    return row.cue;
  }
  predict(input,kind=this.mode){
    if(!usable(input,kind))return null;
    const groups=new Map();
    for(const row of this.rows){
      if(!usable(row.x,kind))continue;
      const noun=this.label(row);
      if(!noun)continue;
      const sim=similarity(input,row.x,kind);
      if(!groups.has(noun))groups.set(noun,[]);
      groups.get(noun).push({sim,cue:row.cue});
    }
    const scores=[];
    for(const [noun,items] of groups){
      items.sort((a,b)=>b.sim-a.sim);
      // Always let an exact rehearsal beat approximate neighbours.
      const top=items.slice(0,3),best=top[0];
      const score=best.sim>.999?best.sim:.6*best.sim+.4*top.reduce((s,v)=>s+v.sim,0)/top.length;
      scores.push({noun,score,best:best.sim,cue:best.cue,n:items.length});
    }
    if(!scores.length)return null;
    scores.sort((a,b)=>b.score-a.score);
    const first=scores[0];
    const floor={lens:.22,visual:.38,sound:.04,timbre:.45,motion:.50,code:.20}[kind];
    return {kind,...first,accepted:first.score>=floor,scores,margin:scores.length>1?first.score-scores[1].score:null};
  }
  save(){
    return {mode:this.mode,lexicon:[...this.lexicon],rows:this.rows.map(r=>JSON.parse(r.signature))};
  }
  static restore(net,data){
    const bank=new Associations(net);
    if(!['lens','visual'].includes(data.mode)||!Array.isArray(data.rows)||data.rows.length>1024||
      !data.lexicon.every(([id,w])=>labelOK(w)&&B.wordId(w)===id))throw Error('Invalid perception memory');
    bank.mode=data.mode;bank.lexicon=new Map(data.lexicon);
    bank.rows=data.rows.map((row,i)=>({cue:92000000+i,signature:JSON.stringify(row),visual:row.visual,x:unpick(row)}));
    return bank;
  }
}
const api={Associations,channels,dims,dot,pack,unpick,labelOK};
if(node)module.exports=api;else root.V10Perception=api;
})(globalThis);
