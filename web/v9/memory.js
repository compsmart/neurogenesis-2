(function(root){
'use strict';
const B=typeof module==='object'?require('../bio8'):root.Bio;
const L=typeof module==='object'?require('./language'):root.V9Language;
const article=w=>(/^[aeiou]/.test(w)?'an ':'a ')+w;
const cap=s=>s[0].toUpperCase()+s.slice(1);
const token=(kind,x,y)=>{
  if(kind==='class')return B.fact(x);
  if(kind==='alias')return B.code(x);
  return B.code(['v9',kind,x,...(['ability','possess','trait'].includes(kind)?[y]:[])].join(' '));
};
function phrase(kind,x,y,negative=false) {
  if(kind==='name')return 'my name is '+y;
  if(kind==='alias')return x+' means '+y;
  const predicate={trait:'is '+y,colour:'is '+y,class:'is '+article(y),ability:(negative?'cannot ':'can ')+y,
    home:'lives in '+article(y),possess:'has '+(y.endsWith('s')?y:article(y))}[kind];
  return article(x)+' '+predicate;
}
class Memory {
  constructor(lab){
    this.lab=lab;
    this.episodes=[];
    this.attributes={ability:new Set(),possess:new Set(),trait:new Set()};
    this.cues=new Map();
    this.conflicts=[];
    for(const w of lab.words.values())this.cues.set(B.fact(w),'class '+w);
  }
  lookup(kind,x,y) {
    if(this.objects?.names.includes(x)&&['class','colour'].includes(kind)){
      const f=kind==='class'?'shape':'colour';
      const v=this.objects.measure(x,f);
      if(!v || v==='unknown')return null;
      return {kind,x,y:v,percept:true,k:B.code('sensor '+x+' '+f)};
    }
    const k=token(kind,x,y);
    const {label,n}=this.lab.net.predict(k);
    if(label<0)return null;
    const binary=kind==='ability'||kind==='possess'||kind==='trait';
    const dest=binary?y:this.lab.words.get(label);
    if(!dest || (binary && label!==900 && label!==901))return null;
    return {kind,x,y:dest,negative:binary&&label===901,n,k};
  }
  chain(x) {
    const seen=new Set([x]),links=[];
    for(let depth=0;depth<12;depth++){
      const edge=this.lookup('class',x);
      if(!edge || seen.has(edge.y))break;
      seen.add(edge.y);links.push(edge);x=edge.y;
    }
    return links;
  }
  format(links){
    return links.map(e=>{
      const sentence=phrase(e.kind,e.x,e.y,e.negative);
      return cap(this.objects?.names.includes(e.x)?sentence.replace(/^an? /,''):sentence)+'.';
    }).join(' ');
  }
  // Inheritance stops at the nearest observation, including a negative exception.
  infer(kind,x,y) {
    const links=this.chain(x);
    if(kind==='class'){
      if(!y)return {answer:links.length?'known':'unknown',links};
      const j=links.findIndex(e=>e.y===y);
      return j===-1?{answer:'unknown',links}:{answer:'yes',links:links.slice(0,j+1)};
    }
    const path=[];
    for(const w of [x,...links.map(e=>e.y)]){
      const edge=this.lookup(kind,w,y);
      if(edge)return {answer:edge.negative?'no':y&&y!==edge.y?'unknown':y?'yes':'known',links:path.concat(edge)};
      if(path.length<links.length)path.push(links[path.length]);
    }
    return {answer:'unknown',links};
  }
  properties(x){
    const found=[];
    for(const kind of ['home','colour']){
      const r=this.infer(kind,x);
      if(r.answer==='known')found.push(r.links.at(-1));
    }
    for(const [kind,names] of Object.entries(this.attributes)){
      for(const name of names){
        const r=this.infer(kind,x,name);
        if(r.answer==='yes'||r.answer==='no')found.push(r.links.at(-1));
      }
    }
    return found;
  }
  concepts(x){
    const features=this.chain(x).concat(this.properties(x));
    return new Set(features.map(e=>{
      const label={class:'is '+article(e.y),ability:(e.negative?'cannot ':'can ')+e.y,
        possess:'has '+e.y,home:'lives in '+e.y,trait:'is '+e.y,colour:'is '+e.y};
      return label[e.kind];
    }));
  }
  compare(x,y){
    const a=this.concepts(x),b=this.concepts(y);
    const shared=[...a].filter(t=>b.has(t));
    const unique=(u,v)=>[...u].filter(t=>!v.has(t)).join(', ');
    return 'Shared properties and classes · '+(shared.join(', ')||'none known')+'. '+
      cap(x)+' · '+(unique(a,b)||'no other facts')+'. '+cap(y)+' · '+(unique(b,a)||'no other facts')+'.';
  }
  // Metadata can describe an earlier version but cannot supply a current
  // semantic answer. Current answers always require spiking recall.
  write(kind,x,y,origin,clock,turn){
    const {lab}=this;
    const negative=kind==='negative';
    if(negative)kind='ability';
    if(!['name','alias','trait','colour','class','ability','possess','home'].includes(kind)||
       !L.valid(x)||!L.valid(y)||L.ref(x)||L.ref(y)||['a','an','the'].includes(y)||
       lab.net.mode!=='both')return {error:'I need a clear subject and one word for the new fact.'};
    if(kind==='class'&&(x===y||this.chain(y).some(e=>e.y===x)))
      return {error:'That would make a circular definition. I kept the previous facts.'};
    if(kind==='class' && this.chain(y).length>=12)return {error:'That chain exceeds my twelve-link limit.'};
    const k=token(kind,x,y), binary=kind==='ability'||kind==='possess'||kind==='trait';
    const signature=kind+' '+x+(binary?' '+y:'');
    if(this.cues.has(k)&&this.cues.get(k)!==signature)return {error:'Two memories share an address. Please rename one.'};
    const old=this.lookup(kind,x,y);
    let label=binary?(negative?901:900):B.wordId(y);
    if(kind==='alias'){
      label=lab.net.read(B.code(y));
      if(label<0||label>202)return {error:'Teach an alias for a known place or action.'};
    }
    if(origin==='reading'&&old){
      if(old.y!==y||old.negative!==negative){
        this.conflicts.push({kind,x,y,negative,old:old.y,turn,clock});
        return {error:'A passage disagrees about '+x+'. I kept the existing lesson.'};
      }
      return {duplicate:true};
    }
    for(const w of [x,y]){
      const collision=lab.words.get(B.wordId(w));
      if(collision&&collision!==w)return {error:'Please try a different name.'};
    }
    const sentence=phrase(kind,x,y,negative);
    if(lab.echo(sentence)!==lab.Brain.tokens(sentence).join(' '))return {error:'I couldn’t replay those words accurately. Please teach me again.'};
    this.cues.set(k,signature);
    for(const w of [x,y])lab.words.set(B.wordId(w),w);
    if(kind==='class'){lab.vocabulary.add(x);lab.vocabulary.add(y);}
    if(binary)this.attributes[kind].add(y);
    lab.net.present(k,label,{correction:true});lab.inspect=k;
    const previous=old&&(old.y!==y||old.negative!==negative)?{y:old.y,negative:old.negative}:null;
    const event={kind,x,y,negative,k,origin,turn,clock,previous};
    this.episodes.push(event);
    return {event,sentence};
  }
}
const api={Memory,phrase,token,article,cap};
if(typeof module==='object')module.exports=api;else root.V9Memory=api;
})(globalThis);
