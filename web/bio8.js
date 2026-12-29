// Sparse browser implementation of bio/cortex.py. Unwritten cells rest at zero.
(function (root) {
'use strict';
const places = ['harbour','orchard','mill','garden','station','quarry','lake','market','vault'];
const actions = ['red','blue','green','take','unlock','eat'];
function mix(x) {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}
function code(word) {
  let h = 2166136261;
  for (const c of word.toLowerCase()) h = Math.imul(h ^ c.charCodeAt(0),16777619) >>> 0;
  return 1000000 + h % 90000000;
}
async function decode(s,format) {
  if (typeof window === 'undefined') {
    const z = require('node:zlib');
    return Uint8Array.from((format === 'gzip' ? z.gunzipSync : z.inflateSync)(Buffer.from(s,'base64')));
  }
  const stream = new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))]).stream();
  return new Uint8Array(await new Response(stream.pipeThrough(new DecompressionStream(format))).arrayBuffer());
}
class Population {
  static async restore(data) {
    const bytes = await decode(data.rows,'deflate');
    if (data.version !== 1 || data.cells % 16 || bytes.length % 16) throw Error('Invalid population');
    const net = new Population(data.cells,data.seed);
    const v = new DataView(bytes.buffer);
    for (let i=0;i<bytes.length;i+=16) {
      net.rows.set(v.getUint32(i,true), {y:v.getInt32(i+4,true), s:v.getInt32(i+8,true),
        w:v.getUint16(i+12,true)/10000, h:v.getUint16(i+14,true)/10000});
    }
    return net;
  }
  constructor(size,seed=73) {
    this.size=size;
    this.seed=seed;
    this.rows=new Map();
    this.mode='both';
    this.replay=new Set();
  }
  pulses(cue) {
    const width=this.size/16;
    const cells=Array.from({length:16},(_,j)=>{
      const id = j*width + mix(cue ^ (Math.imul(j+1,0x9e3779b1)+this.seed))%width;
      const cell=this.rows.get(id) || {y:-1,s:-1,w:0,h:0};
      const drive=.55+(id%11)*.012, first=drive+(j%4===0?.46:0), threshold=.98+cell.h;
      return {id,cell,drive,first,threshold,early:first>=threshold};
    });
    return cells.filter((p,j)=>p.early || .68*p.first+p.drive+.15*cells[(j+15)%16].early>=p.threshold);
  }
  predict(cue) {
    const fired=this.pulses(cue);
    let n=0, label=-1;
    for (const path of ['fast','slow']) {
      if (this.mode!=='both' && this.mode!==path) continue;
      const counts=new Map();
      for (const {cell} of fired) {
        const y=path==='fast' ? (cell.w>=.35?cell.y:-1) : cell.s;
        if (y>=0) counts.set(y,(counts.get(y)||0)+1);
      }
      for (const [id,v] of counts) if (v>n) {n=v;label=id;}
    }
    return {label:n>=3?label:-1,n,fired};
  }
  read(cue) { return this.predict(cue).label; }
  present(cue,outcome,{reward=1,delay=1,replay=false,correction=false}={}) {
    if (this.mode!=='both') throw Error('Restore both pathways to teach.');
    for (const {id,cell:c,early} of this.pulses(cue)) {
      const d=reward*Math.sign(delay)*Math.exp(-Math.abs(delay)/4)*(early?.8:1);
      if (c.y!==outcome && d>=.35) {
        c.y=outcome; c.w=d;
        if (correction) c.s=-1;
      } else if (c.y===outcome) c.w+=d;
      c.w=Math.min(1,Math.max(0,c.w));
      if (c.w<.15) c.y=-1;
      c.h=c.h*.60+.038;
      if (replay && c.w>=.85 && c.y>=0 && d>0) c.s=c.y;
      this.rows.set(id,c);
    }
    if (!replay) this.replay.add(cue);
  }
  sleep() {
    // Freeze all predictions first, then replay one cue per volley.
    const items=[...this.replay].map(k=>[k,this.predict(k)]).filter(([,p])=>p.n>=8);
    for (const [k,p] of items) this.present(k,p.label,{replay:true});
    this.replay.clear();
    return items.length;
  }
}
function plan(net,start,goal,known) {
  const queue=[[start,[]]], seen=new Set([start]);
  for (const [s,route] of queue) {
    if (goal(s)) return route;
    for (let a=0;a<6;a++) {
      const slot=s*6+a;
      if (!known.has(slot)) continue;
      const next=net.read(200000+slot);
      if (next>=0 && next<=35 && !seen.has(next)) {
        seen.add(next);
        queue.push([next,[...route,a]]);
      }
    }
  }
  return null;
}
function step(env,s,a) {
  const room=s%9,progress=Math.floor(s/9);
  if (s===35) return s;
  if (progress===2) return a===5?35:a<3?9+env.gate:s;
  if (a<3) return progress*9+env.doors[room][a];
  if (a===3 && !progress && room===env.key) return room+9;
  if (a===4 && progress===1 && room===env.gate) return 26;
  return s;
}
function interpret(net,s) {
  const d=(s.toLowerCase().match(/[a-z]+/g)||[]).map(x=>net.read(code(x)));
  if (d.length===1 && d[0]>=100 && d[0]<106) return {action:d[0]-100};
  if (d[0]!==202 || !(d[1]>=0 && d[1]<9)) return null;
  if (d.length===2) return {goals:[d[1]]};
  if (d.length!==4 || ![200,201].includes(d[2]) || d[3]<0 || d[3]>=9) return null;
  return {goals:d[2]===200?[d[1],d[3]]:[d[3],d[1]]};
}
const fact=s=>code('class '+s), wordId=s=>code('word '+s);
const article=w=>(/^[aeiou]/.test(w)?'an ':'a ')+w;
class Lab {
  static async open(data,Brain,lobe) {
    const lab=new Lab();
    lab.net=await Population.restore(data);
    lab.env=data.island;
    lab.known=new Set(data.cues);
    lab.words=new Map(Object.entries(data.names).map(([k,v])=>[+k,v]));
    lab.brain=Brain.load(await decode(lobe.gz,'gzip'));
    lab.Brain=Brain;
    lab.state=0;
    lab.trace=[];
    lab.journal=[];
    lab.inspect=fact('poodle');
    lab.vocabulary=new Set([...lab.words.values(),'dolphin','puffin','panda','oak','cello']);
    return lab;
  }
  chain(subject) {
    this.inspect=fact(subject);
    this.vocabulary.add(subject);
    const path=[subject];
    for (let i=0;i<6;i++) {
      const name=this.words.get(this.net.read(fact(path.at(-1))));
      if (!name || path.includes(name)) break;
      path.push(name);
    }
    return path;
  }
  ask() {
    const choices=[...this.vocabulary].map(w=>[w,this.net.predict(fact(w)).n]).sort((a,b)=>a[1]-b[1]);
    const [name,n]=choices[0];
    this.inspect=fact(name);
    return n>=3 ? 'I have a link for each subject. Teach me a new one.' : 'What is '+article(name)+'?';
  }
  // A teaching signal must survive storage and pattern completion in Lofi.
  echo(s) {
    const b=this.brain, go=this.Brain.finish, t=this.Brain.tokens(s);
    try {
      const ids=go(b.hear(t,{eta:.08,bond:.1,strict:true}));
      const stored=go(b.encode(ids,{tag:1.8}));
      if (!stored || !stored.index) return '';
      const heard=go(b.ripple(go(b.complete(stored.index)))).map(i=>b.words[i]).join(' ');
      return heard===t.join(' ')?heard:'';
    } finally { b.settle(); }
  }
  teach(s) {
    if (this.net.mode!=='both') return 'Restore both pathways before teaching.';
    const pattern=/^(?:an? )?([a-z]{1,16}) (is an?|means) ([a-z]{1,16})$/;
    const input=pattern.exec(s);
    if (!input || input[1]===input[3]) return 'Try “A dax is a poodle” or “dock means harbour”.';
    const heard=pattern.exec(this.echo(s));
    if (!heard) return 'Lofi could not replay that sentence accurately. No association was added.';
    const [,a,verb,b]=heard;
    let k,y;
    if (verb==='means') {
      k=code(a); y=this.net.read(code(b));
      if (y<0) return 'I need a known place, action or instruction word to copy.';
    } else {
      for (const word of [a,b]) {
        const old=this.words.get(wordId(word));
        if (old && old!==word) return 'Two words share an address. Try another word.';
      }
      for (const word of [a,b]) { this.words.set(wordId(word),word); this.vocabulary.add(word); }
      k=fact(a); y=wordId(b);
    }
    const old=this.net.read(k);
    this.inspect=k;
    this.net.present(k,y,{correction:true});
    this.journal.push(s);
    return (old<0?'Learned':old===y?'Rehearsed':'Updated')+' “'+heard[0]+'”.';
  }
  sleep() {
    if (this.net.mode!=='both') return 'Restore both pathways before replay.';
    const n=this.net.sleep();
    const count=this.Brain.finish(this.brain.sleep(60,{fresh:true}));
    this.brain.settle();
    this.journal.push('sleep');
    return 'Replayed '+n+' new associations and '+count+' Lofi memories.';
  }
  move(goals,action) {
    if (this.state===35) this.state=0;
    this.trace=[];
    const reached=[];
    for (const target of goals || [null]) {
      const goal=s=>target===35?s===35:s!==35 && s%9===target;
      const route=target===null?[action]:plan(this.net,this.state,goal,this.known);
      if (route===null) return {reached,error:'I can’t recall a route from here.'};
      for (const a of route) {
        this.inspect=200000+this.state*6+a;
        const from=this.state;
        this.state=step(this.env,from,a);
        this.trace.push({from,a,to:this.state});
      }
      if (target!==null && !goal(this.state)) return {reached,error:'My prediction was wrong. I stopped at the '+places[this.state%9]+'.'};
      reached.push(this.state===35?35:this.state%9);
    }
    return {reached};
  }
  reply(raw) {
    const s=raw.trim().toLowerCase().replace(/[.?]+$/,'').replace(/\s+/g,' ');
    if (s==='sleep') return this.sleep();
    if (s==='ask me') return this.ask();
    const q=/^what is (?:an? )?([a-z]+)$/.exec(s);
    const yn=/^is (?:an? )?([a-z]+) an? ([a-z]+)$/.exec(s);
    if (q || yn) {
      const chain=this.chain((q||yn)[1]);
      if (chain.length===1) return 'I don’t know yet. What is '+article(chain[0])+'?';
      const i=yn?chain.indexOf(yn[2],1):-1;
      const prefix=yn ? (i>0?'Yes. ':'I can’t establish that. ') : '';
      const proof=i>0?chain.slice(0,i+1):chain;
      return prefix+proof.slice(1).map((b,j)=>{
        const a=article(proof[j]);
        return a[0].toUpperCase()+a.slice(1)+' is '+article(b)+'.';
      }).join(' ');
    }
    if (/ (is|means) /.test(s)) return this.teach(s);
    const cmd=s==='find food'?{goals:[35]}:interpret(this.net,s);
    if (!cmd) return 'I can follow simple commands and class links. Try a sample below.';
    const result=this.move(cmd.goals,cmd.action);
    if (result.error) return result.error;
    if (this.state===35) return 'I found the key, opened the vault and ate the food.';
    return (cmd.goals?'Visited '+result.reached.map(i=>places[i]).join(' then '):'I’m at the '+places[this.state%9])+'.';
  }
}
const api={Population,Lab,decode,code,fact,wordId,places,actions,step,plan,interpret};
if (typeof module!=='undefined' && module.exports) module.exports=api;
else root.Bio=api;
})(globalThis);
