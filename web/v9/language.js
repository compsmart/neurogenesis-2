// Few-shot construction learner. Examples are utterances paired with
// semantic roles. New subjects never need an entry in a dictionary.
(function (root) {
'use strict';
const Bio=typeof module==='object'?require('../bio8.js'):root.Bio;
const intents=['define','check','class','ability','can','skill','home','where','located',
  'history','alias','compare','follow','negative','lacks','possess','has','parts'];
const roles={
  define:['what is x','tell me about x','explain x','what kind of thing is x','describe x','what is x in your own words'],
  check:['is x y','would you classify x as y','does x belong to y','is x kind of y',
    'would you call x y','could x be y','is x type of y','does x count as y','can you classify x as y'],
  class:['x is y','x is kind of y','x is type of y','x belongs to y','x is classified as y'],
  ability:['x can y','x knows how to y'], can:['can x y','does x know how to y','is x able to y'],
  skill:['what can x do','what can x do here'],
  home:['x lives in y','x lives at y'], where:['where does x live','where is x'],
  located:['does x live in y','does x live at y'],
  history:['what was x before','what did i say x was before','what did x used to be','what was x originally'],
  alias:['x means y','x is another word for y'],
  compare:['compare x and y','tell me about x and y','what about x and y','what are x and y'],
  follow:['what about x','how about x'],
  negative:['x cannot y','x can not y','x is unable to y'],lacks:['x is not y'],
  possess:['x has y'],has:['does x have y','has x got y'],parts:['what does x have']
};
const word=/^[a-z]{1,16}$/;
const stop=new Set(('is was has have can do did does are will would could should not no never neither nor or '+
 'and but as to for in at i me you my your we our their his her its they them us who whom what where why when how if '+
 'all some every most any also maybe perhaps always sometimes usually only very actually then yes ok okay thanks thank please').split(' '));
const valid=x=>word.test(x)&&!stop.has(x);
function clean(raw) {
  return raw.toLowerCase().replace(/’/g,"'").replace(/\b(what|it|that|where|who)'s\b/g,'$1 is')
    .replace(/\bcan't\b/g,'cannot').replace(/[.?!,]+$/,'').replace(/,/g,' ').trim().replace(/\s+/g,' ');
}
function tokens(text) {
  return clean(text).split(' ').filter(w=>!['a','an','the','please'].includes(w));
}
const key=pat=>Bio.code('v9 construction '+pat);
const ref=w=>['it','this','that','one','he','she'].includes(w);
class Language {
  constructor(net,train=true) {
    this.net=net;
    this.patterns=new Map();
    this.extra=[];
    if (train) {
      for(const [meaning,frames] of Object.entries(roles)){
        for(const frame of frames) {
          const sample=frame.split(' ').map(t=>t==='x'?'merlo':t==='y'?'savik':t).join(' ');
          this.demonstrate(sample,meaning,'merlo',frame.split(' ').includes('y')?'savik':null,false);
        }
      }
    }
  }
  demonstrate(sentence,intent,subject,object,keep=true) {
    const terms=tokens(sentence);
    const index=intents.indexOf(intent);
    if(index<0 || !valid(subject) || (object && !valid(object)) || subject===object ||
       terms.length>12 || terms.length<2 || terms.some(w=>!word.test(w)) ||
       terms.filter(w=>w===subject).length!==1 || (object && terms.filter(w=>w===object).length!==1) ||
       !!object!==roles[intent][0].split(' ').includes('y')) return false;
    const shape=terms.map(w=>w===subject?'$1':w===object?'$2':w);
    if (shape.every(w=>w.startsWith('$'))) return false;
    const pattern=shape.join(' ');
    if(keep && this.patterns.has(pattern))return false;
    const cue=key(pattern);
    if([...this.patterns.values()].some(p=>p.cue===cue))return false;
    this.patterns.set(pattern,{cue,shape});
    this.net.present(cue,500+index,{correction:true});
    if (keep) this.extra.push([sentence,intent,subject,object||null]);
    return true;
  }
  parse(text) {
    const words=tokens(text);
    if (words.length>14 || words.some(w=>!word.test(w)))return null;
    const options=[];
    for(const {cue,shape} of this.patterns.values()){
      // Only read questions tolerate a missing auxiliary or an extra one.
      // A teaching construction always needs an exact match.
      if(Math.abs(shape.length-words.length)>1) continue;
      const variants=[[words,shape,0]];
      const aux=new Set(['you','can','could','would','do','does','kind','type','really','also','actually','still','now','then','exactly']);
      if(shape.length!==words.length) {
        const longer=words.length>shape.length?words:shape;
        for(let p=0;p<longer.length;p++) if(aux.has(longer[p])) {
          const shorter=longer.filter((_,i)=>i!==p);
          variants.push(longer===words?[shorter,shape,1]:[words,shorter,1]);
        }
      }
      for(const [input,model,cost] of variants) {
        if(input.length!==model.length) continue;
        const args=[];
        let ok=true;
        for (let i=0;i<input.length;i++){
          const w=input[i], t=model[i];
          if (t==='$1' || t==='$2'){
            if (!valid(w) || (t==='$2' && ref(w))) {ok=false;break;}
            args[t==='$1'?0:1]=w;
          } else if(w!==t){ok=false;break;}
        }
        if(!ok)continue;
        const {label,n}=this.net.predict(cue), intent=intents[label-500];
        if(!intent || (cost && !['define','check','can','where','located','has','skill','parts'].includes(intent)))continue;
        // Do not reinterpret a complete statement as an approximate question.
        if (cost && !/^(what|why|who|where|can|could|does|would|is|do|classify|has)\b/.test(input.join(' ')))continue;
        options.push({intent,x:args[0],y:args[1],cost,support:n,cue,frame:shape.join(' ')});
      }
    }
    options.sort((a,b)=>a.cost-b.cost || b.support-a.support);
    const best=options[0];
    if (!best || options.some(b=>b.cost===best.cost && (b.intent!==best.intent||b.x!==best.x||b.y!==best.y)))return null;
    return best;
  }
}

// Eight short-lived cell assemblies sustain a discourse referent.
// A spike propagates around a ring. Eligibility expires on unrelated turns.
// Labels decode active assemblies. Disabling recurrence stops maintenance.
class Focus {
  constructor() {
    this.slots=[];this.size=12;this.events=0;this.recurrent=true;
  }
  bind(names){
    this.slots=[...new Set(names)].slice(0,8).map(name=>({
      name,voltage:Array.from({length:this.size},(_,i)=>i%4===0?1.1:0),life:6
    }));
  }
  age(){this.slots=this.slots.filter(c=>--c.life>0);}
  pulse(){
    let spikes=0;
    for(const item of this.slots) {
      const v=item.voltage, f=v.map(x=>Number(x>=1));
      spikes+=f.reduce((x,y)=>x+y,0);
      item.voltage=v.map((x,i)=>.68*x*(1-f[i])+(this.recurrent?1.04*f[(i+v.length-1)%v.length]:0));
    }
    this.events+=spikes;
    return spikes;
  }
  read(){return this.slots.filter(item=>item.voltage.some(v=>v>=1)).map(item=>item.name);}
}
const api={Language,Focus,clean,valid,ref,tokens};
if(typeof module==='object')module.exports=api;else root.V9Language=api;
})(globalThis);
