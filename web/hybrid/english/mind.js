'use strict';
// Web and Node use the same code. Browser assets are inlined by build.py.
const NGEnglish=(()=>{
const isNode=typeof module!=='undefined' && module.exports;
const {Bank:BindingBank,ring:hold}=isNode?require('../adaptive/circuit.js'):{Bank,ring};
const weights=isNode?require('./weights.json'):EnglishWeights;
const course=isNode?require('./course.json'):EnglishCourse;

function floats(encoded){
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  return new Float32Array(bytes.buffer);
}
class Population{
  constructor(model){
    this.m=model;
    this.f=new Map(model.features.map((name,i)=>[name,i]));
    this.w=model.weights.map(floats);
  }
  run(features){
    const {width,labels}=this.m,[pre,bias,post,offset]=this.w;
    const ids=[...new Set(features.map(x=>this.f.get(x)).filter(x=>x!=null))];
    const scores=offset.slice();
    const f=Math.fround;
    let spikes=0;
    for(let i=0;i<width;i++){
      let u=bias[i],v=0,count=0;
      for(const j of ids)u=f(u+pre[i*this.f.size+j]);
      for(let t=0;t<8;t++){
        v=f(f(.8*v)+u);
        if(v>=1){count++;v=f(v-1);}
      }
      spikes+=count;
      if(count)for(let k=0;k<scores.length;k++)scores[k]+=post[k*width+i]*count/8;
    }
    const best=Math.max(...scores);
    return {token:labels[scores.indexOf(best)],spikes,
            confidence:1/Array.from(scores,x=>Math.exp(x-best)).reduce((a,b)=>a+b,0)};
  }
}
const narrator=new Population(weights.decoder), reasoner=new Population(weights.path);
function route(path){
  const x=['start:'+path[0],'end:'+path.at(-1),...path.slice(1,-1).map(k=>'via:'+k)];
  return reasoner.run(x);
}
function decode(form,person,positive,S,O,base,fin){
  const slots={S,O,V:base,Vs:fin};
  const words=[];
  let prev='BOS',spikes=0;
  for(let i=0;i<9;i++){
    const r=narrator.run(['form:'+form,'person:'+person,'pol:'+(positive?'yes':'no'),'last:'+prev,'at:'+i]);
    spikes+=r.spikes;
    if(r.token==='EOS')return {words,spikes};
    words.push(Object.hasOwn(slots,r.token)?slots[r.token]:r.token);
    prev=r.token;
  }
  throw Error('Decoder exceeded nine steps');
}
const cap=s=>s[0].toUpperCase()+s.slice(1);
const small=s=>s.toLowerCase();
const colours=new Set('red green blue yellow black white pink purple orange brown grey gray gold silver cyan violet beige turquoise indigo'.split(' '));
const fixed=new Set('glass grass news bus class species fish sheep clothes physics gas scissors maths tennis chess citrus water food fruit music milk rice bread oxygen cheese gold honey sugar tea coffee ice money weather rain air English'.toLowerCase().split(' '));
const irregular={people:'person',men:'man',women:'woman',children:'child',mice:'mouse',geese:'goose',teeth:'tooth',feet:'foot',leaves:'leaf',wolves:'wolf',knives:'knife'};
function singular(v){
  if(Object.hasOwn(irregular,v))return irregular[v];
  if(fixed.has(v)||/(us|ss|is|ous|ness|ics)$/.test(v)||v.length<4)return v;
  if(/[^aeiou]ies$/.test(v))return v.slice(0,-3)+'y';
  if(/(ches|shes|xes|sses|zzes)$/.test(v))return v.slice(0,-2);
  return v.replace(/s$/,'');
}
function plural(v){
  const entry=Object.entries(irregular).find(([_,s])=>s===v);
  if(entry)return entry[0];
  if(/[^aeiou]y$/.test(v))return v.slice(0,-1)+'ies';
  return v+(/(ch|sh|x|s|z)$/.test(v)?'es':'s');
}
function norm(s){
  return s.trim().replace(/[“”"]/g,'').replace(/[’]/g,"'").replace(/\s+/g,' ')
    .replace(/\b(what|where|who|how)'s\b/gi,'$1 is').replace(/\bI'm\b/gi,'I am')
    .replace(/\b(he|she|it|that)'s\b/gi,'$1 is').replace(/\b(they|we|you)'re\b/gi,'$1 are')
    .replace(/\bcan't\b/gi,'cannot').replace(/\b(is|are|do|does|did|was|were)n't\b/gi,'$1 not')
    .replace(/^(?:please |can you tell me |could you tell me )/i,'').replace(/[.!?;]+$/,'').trim();
}
function key(s){
  const raw=small(s).replace(/^(?:all |each |every |a |an |the )/,'');
  if(raw==='i'||raw==='me')return '@reader';
  if(raw==='you')return '@lab';
  const w=raw.split(' ');
  // Preserve most names ending in s. Plural classes still share a lexical key.
  if(!/^(?:james|chris|charles|louis|wales|paris|leeds|brussels|athens|texas|mars|thomas|lucas|alice|tess)$/.test(raw))
    w[w.length-1]=singular(w.at(-1));
  return w.join(' ');
}
const personWords=/^(he|she|it|they|this|that)$/i;
const isPlural=s=>/^(they|we)$/i.test(s)||(!/^(the |a |an |every |my |your )/i.test(s)&&singular(s.toLowerCase().split(' ').at(-1))!==s.toLowerCase().split(' ').at(-1)&&key(s)!==s.toLowerCase());
const viewpoint=s=>/^(i|me)$/i.test(s)?'you':/^you$/i.test(s)?'I':s.replace(/^my /i,'your ');
const localPlaces=['place','home','on','under','behind','near','next to'];
const ages=/^(?:[0-9]{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)$/i;
const regular=v=>/[^aeiou]y$/.test(v)?v.slice(0,-1)+'ies':v+(/(ch|sh|ss|x|o|z)$/.test(v)?'es':'s');
const initial=s=>s.replace(/^(The|A|An|My|Your|All|Every) /,m=>small(m));
const infinitives=new Map();
for(const [v,fin] of Object.entries(course.verbs)){
  infinitives.set(v,v);infinitives.set(fin,v);
}
const verbs=[...infinitives.keys()].sort((a,b)=>b.length-a.length).join('|');
const parser=course.patterns.map(([act,rel,p,yes])=>{
  const bits=p.split(' '),slots=bits.filter(t=>/^[SOV]$/.test(t));
  const expr=bits.map(t=>t==='V'?'('+verbs+')':t==='S'||t==='O'?'(.+?)':t).join(' ');
  return {act,rel,p,yes:!!yes,slots,regex:new RegExp('^'+expr+'$','i'),
          rank:bits.filter(t=>!slots.includes(t)).length*5+(slots.includes('V')?3:0)};
}).sort((a,b)=>b.rank-a.rank);
const badSlot=/\b(?:and|but|or|if|unless|sometimes|usually|some|no|never|not|does|did|don't|is|are|was|were|am|can|could|cannot|maybe|think|believe|might|should|probably|will|would|must|may|seems|said|only|neither|either|often|always|without|which|who|how|why|when|where|what|that|because|then|also)\b/i;
function good(s){
  return !s||(/^[\p{L}\p{N}][\p{L}\p{N} '’\-]*$/u.test(s)&&s.split(' ').length<=7&&
       !badSlot.test(s)&&! /^(a|an|the|all|to|of|in|at|on|as|from|inside|very|about|for|by|with|under|here|there)$/i.test(s));
}
function parse(raw,seen=new Set(),words=null){
  let line=norm(raw);
  if(line.length<2||line.length>230)return null;
  const question=/\?\s*$/.test(raw)||/^(?:who|what|where|which|how|tell me|is |are |can |do |does |describe |did |am )/i.test(line);
  if(!question)line=line.replace(/^(?:in fact|actually|correction|no|now)[,:]?\s+/i,'');
  if(/^(?:when|why|could|will|would|should|please|ignore|forget|if|perhaps|maybe|i think|some |few |most )\b/i.test(line))return null;
  for(const d of parser){
    if(question===(d.act==='say'))continue;
    const match=line.match(d.regex);
    if(!match)continue;
    const slots=Object.fromEntries(d.slots.map((k,i)=>[k,match[i+1]]));
    let {S:s='',O:o='',V:v=''}=slots,rel=d.rel,act=d.act;
    if(d.p.match(/^(is|are|am|was|were) S O$/)){
      const rest=(s+' '+o).split(' ');
      let best=-1;
      for(let i=1;i<rest.length;i++){
        const a=rest.slice(0,i).join(' '),b=rest.slice(i).join(' ');
        if(!good(a)||!good(b)||/^(?:the|an?|my|your|every|all)$/i.test(a))continue;
        const score=10*Number(seen.has(key(a)))+5*Number(/^(?:an?|the) /i.test(b))+3*Number(colours.has(small(b)))+Number(i===1);
        if(score>best){s=a;o=b;best=score;}
      }
    }
    if(!good(s)||!good(o))continue;
    if(/^who (?:is|are) (a |an |the )/i.test(line)&&rel==='about'){act='reverse';o=s;s='';rel='be';}
    if(rel==='verb'){
      rel='v:'+infinitives.get(small(v));
      if(rel==='v:call'&&/\bcalled\b/i.test(line))continue;
    }
    if(rel==='be'&&o){
      if(/^(in|at|inside) /i.test(o)){rel='place';o=o.replace(/^(in|at|inside) /i,'');}
      else if(/^(?:an?|a type of|a kind of) /i.test(o)||(/\bare\b/i.test(line)&&isPlural(o)&&!colours.has(small(o))))rel='type';
      else if(/^\d{1,3}$/.test(o)&&/^(i|he|she|you|they)$/i.test(s))rel='age';
      else if(/^(on|from|under|over|by|near|with|behind|next to) /i.test(o))return null;
    }
    if(rel==='be'&&o){
      const cmp=o.match(/^((?:more |less )?[a-z]+) than (.+)$/i);
      if(cmp){rel='cmp:'+small(cmp[1]);o=cmp[2];}
    }
    if(rel==='age'&&o&&!ages.test(o))return null;
    if(rel==='type'&&o)o=o.replace(/^(?:an?|the) /i,'');
    if(s&&/^(?:in|on|at|to|from|of|a|an|the|my|your)$/i.test(s))continue;
    if(o&&/^(?:is|and|to|not|in|at|of|under|the|a|an)$/i.test(o))continue;
    if(act==='say'&&/^(?:has|have|had|needs?|likes?|loves?|eats?|lives?|wants?|gets?|does|can|what|tell|explain)\b/i.test(s))continue;
    if(act==='say'&&/\b(?:likes?|eats?|owns?|knows?|wants?|needs?|lives?|has|have|think|says?|thinks?)\b/i.test(s))continue;
    if(act==='say'&&/^there$/i.test(s))continue;
    if(/^(?:where|what|who) (?:does|do|is|are) .+ (?:from|born)$/i.test(line)&&rel==='where')continue;
    if(act==='say'&&/^(?:not|at|in|of|the|is|are|has|hasn't|no|some)$/i.test(o))continue;
    if(!s&&act!=='reverse'||!o&&(act==='say'||act==='check'||act==='reverse'))continue;
    return {act,rel,s:initial(s),o,positive:d.yes};
  }
  // Read a new regular verb from a narrow, unambiguous third-person pattern.
  // Further questions can use either its learned base or its inflected form.
  if(words){
    const tokens=line.split(' ');
    for(let i=0;i<tokens.length;i++){
      const v=small(tokens[i]);
      const learned=words.get(v);
      if(learned){
        const copy=tokens.slice();copy[i]='admire';
        const frame=parse(copy.join(' ')+(question?'?':''),seen);
        if(frame?.rel==='v:admire')return {...frame,rel:'v:'+learned};
      }
    }
    const parts=line.match(/^((?:[Tt]he |[Aa]n? )?[A-Z][a-z]+|(?:[Tt]he |[Aa]n? )[a-z]+) ([a-z]{3,}s) (.+)$/);
    if(parts&&!question&&good(parts[1])&&good(parts[3])&&!badSlot.test(parts[2])&&
       !/^(?:has|was|does|lives|this|looks|perhaps|sometimes|thinks|says|seems|exists|means|always|his|its|hers|these|those|goes|belongs|comes|works|uses|wants|tries|needs|gets|makes|has|tells|knows)$/.test(parts[2])){
      const base=singular(parts[2]);
      if(regular(base)===parts[2]&&!infinitives.has(base)&&!infinitives.has(parts[2])&&!isPlural(parts[1]))
        return {act:'say',s:initial(parts[1]),rel:'v:'+base,o:parts[3],positive:true};
    }
  }
  return null;
}
function role(r){
  if(r==='be')return 'trait';
  if(r.startsWith('v:'))return 'action';
  return ['place','type','home','can'].includes(r)?r:'specific';
}
function form(r){
  if(r==='type'||r.startsWith('cmp:'))return 'be';
  if(r.startsWith('v:'))return 'action';
  return r;
}
function render(s,r,o,positive,many=false){
  const a=viewpoint(many&&s!=='I'&&!/^my /i.test(s)?initial(s).replace(/^[A-Z]/,x=>small(x)):s);
  const person=/^I$/.test(a)?'self':many||/^(you|they|we)$/i.test(a)?'many':'one';
  if(r==='type'){
    if(person==='many'&&a!=='you'){
      if(singular(small(o))===small(o))o=plural(o);
    }else{
      const k=singular(small(o));
      if(k!==small(o))o=k;
      o=(/^[aeiou]/i.test(o)?'an ':'a ')+o;
    }
  }
  if(r.startsWith('cmp:'))o=r.slice(4)+' than '+viewpoint(o);
  if(r==='age'&&o==='1')o='one';
  const v=r.slice(2);
  const result=decode(form(r),person,positive,a,viewpoint(o),v,course.verbs[v]||regular(v));
  return {text:result.words.join(' ').replace('one years old','one year old'),spikes:result.spikes};
}
const simple=(text,extra={})=>({text,sources:[],spikes:0,accepted:[],skipped:[],...extra});
const MAX=4096;
class Mind{
  constructor(){
    this.bank=new BindingBank(2,MAX);
    this.facts=new Map();this.rules=new Map();this.skills=new BindingBank(2,256);
    this.terms=new Map();this.words=new Map();
    this.index=new Map();
    this.focus='';this.previous=null;
  }
  rule(line,origin=''){
    // A worked comparison provides supervision for a shared composition gate.
    // No entity, ordering or adjective-specific answer is built into that gate.
    if(/^example:/i.test(line)&&line.length<=230){
      const m=norm(line).match(/^example:\s*(.+?),\s*(.+?),\s*so\s+(.+)$/i);
      if(!m)return false;
      const [x,y,z]=m.slice(1).map(item=>parse(item,this.terms,this.words));
      if(![x,y,z].every(f=>f?.act==='say'&&f.rel.startsWith('cmp:')&&f.rel===x.rel)||
         !x.positive||!y.positive||key(x.o)!==key(y.s)||key(x.s)!==key(z.s)||
         key(y.o)!==key(z.o)||new Set([key(x.s),key(y.s),key(y.o)]).size!==3)return false;
      const id='skill:'+x.rel;
      if(!this.rules.has(id)&&this.rules.size>=256)return false;
      for(let i=0;i<2;i++)if(this.skills.train('join',x.rel,a=>a===Number(z.positive),true).ok)break;
      this.rules.set(id,{id,skill:x.rel,line,origin});
      return true;
    }
    const parts=norm(line).match(/^if (?:someone|somebody|a person|something|an object) (.+?), (?:then )?(?:they|it|he|she) (.+)$/i);
    if(!parts||line.length>230)return false;
    const [cond,result]=parts.slice(1).map(phrase=>parse('Alex '+phrase,this.terms,this.words));
    if(![cond,result].every(f=>f?.act==='say'&&f.s==='Alex'&&f.positive))return false;
    const id=JSON.stringify([cond.rel,key(cond.o),result.rel,key(result.o)]);
    if(!this.rules.has(id)&&this.rules.size>=256)return false;
    this.rules.set(id,{id,cond,result,line,origin});
    return true;
  }
  learn(frame,source,correct=false,protect=false){
    const {s,o,rel,positive}=frame;
    const a=key(s), b=key(o);
    if(!a||!b||personWords.test(s)||a===b&&rel==='type')return false;
    const ctx=JSON.stringify([a,rel]),id=JSON.stringify([a,rel,b]);
    const one=['place','home','named','age','born','from','on','under'].includes(rel)||
      rel==='be'&&/^(my |your |the capital of )/i.test(s);
    if(rel.startsWith('v:')&&!Object.hasOwn(course.verbs,rel.slice(2))){
      const v=rel.slice(2);this.words.set(v,v);this.words.set(regular(v),v);
    }
    // Retire superseded facts. A correction can replace previous multi-valued facts too.
    const removed=[];
    for(const f of this.index.get(a)||[]){
      if(f.rel!==rel||f.b===b)continue;
      if(positive&&(correct||one||rel==='be'&&colours.has(small(o))&&colours.has(small(f.o))))removed.push(f);
    }
    if(protect&&this.facts.has(id)){
      if(this.bank.read(ctx,b,true)!==Number(positive))return false;
      return true;
    }
    if(protect&&removed.length)return false;
    if(!this.facts.has(id)&&this.facts.size>=MAX&&!removed.length)return false;
    for(const f of removed)this.drop(f.id);
    // Reuse Lab 02 binding and delayed feedback for positive/negative evidence.
    // No answer is available during replay unless the learned channel fires.
    for(let i=0;i<2;i++){
      const trial=this.bank.train(ctx,b,x=>x===Number(positive),hold(40,true));
      if(trial.ok)break;
    }
    const previous=this.facts.get(id);
    const record={id,a,b,s,o,rel,ctx,source,plural:isPlural(s)};
    if(!this.index.has(a))this.index.set(a,new Set());
    if(previous)this.index.get(a).delete(previous);
    this.facts.set(id,record);this.index.get(a).add(record);
    this.terms.set(a,s);if(!this.terms.has(b))this.terms.set(b,o);
    return true;
  }
  drop(id){
    const f=this.facts.get(id);
    if(!f)return;
    this.index.get(f.a).delete(f);
    this.facts.delete(id);
    this.bank.rows=this.bank.rows.filter(row=>row.ctx!==f.ctx||row.obj!==f.b);
    if(!this.index.get(f.a).size)this.index.delete(f.a);
    for(const k of [f.a,f.b]){
      if(!this.index.has(k)&&![...this.facts.values()].some(t=>t.b===k))this.terms.delete(k);
    }
    this.previous=null;
  }
  read(text,continuation=false){
    const accepted=[],skipped=[];
    if(text.length>100000)return simple('Please give me at most 100,000 characters at a time.',{skipped:['Text too long']});
    let last=continuation?this.focus:'';
    const statements=text.replace(/\r/g,'').split(/(?<=[.!?;])\s+|\n/);
    for(let line of statements){
      line=line.trim();if(!line){last='';continue;}
      if(/^(?:if |example:)/i.test(line)){
        if(this.rule(line))accepted.push(line);else skipped.push(line);
        last='';continue;
      }
      if(/ and /i.test(line)&&line.length<230&&!line.includes('?')){
        const parts=norm(line).split(/ and /i);
        const first=parse(parts[0],this.terms,this.words);
        if(first?.act==='say'&&personWords.test(first.s)&&last&&!/^(i|you)$/i.test(last)){
          parts[0]=last+parts[0].slice(first.s.length);first.s=last;
        }
        if(first?.act==='say'&&parts.length<=5&&!personWords.test(first.s)){
          const expanded=[parts[0]];
          for(const rest of parts.slice(1)){
            const byItself=parse(rest,this.terms,this.words);
            const sameSubject=parse(first.s+' '+rest,this.terms,this.words);
            if(byItself?.act==='say')expanded.push(rest);
            else if(sameSubject?.act==='say')expanded.push(first.s+' '+rest);
            else if(first.rel.startsWith('v:')&&good(rest)&&!badSlot.test(rest))
              expanded.push(parts[0].slice(0,parts[0].length-first.o.length)+rest);
            else break;
          }
          if(expanded.length===parts.length){
            const result=this.read(expanded.join('. ')+'.');
            accepted.push(...result.accepted);skipped.push(...result.skipped);last=this.focus;
            continue;
          }
        }
      }
      const frame=parse(line,this.terms,this.words);
      if(!frame||frame.act!=='say'){skipped.push(line);last='';continue;}
      if(personWords.test(frame.s)){
        if(!last||/^(i|you)$/i.test(last)){skipped.push(line);continue;}
        line=last+' '+norm(line).split(' ').slice(1).join(' ')+'.';
        frame.s=last;
      }
      if(!this.learn(frame,line,/^(actually|correction|no)[,: ]/i.test(line))){skipped.push(line);continue;}
      last=frame.s;accepted.push(line);
    }
    this.focus=last;this.previous=null;
    const status=accepted.length?'I read '+accepted.length+' sentence'+(accepted.length===1?'':'s')+'.':'I couldn’t learn a fact from that.';
    if(accepted.length===1&&!skipped.length){
      if(/^(?:if |example:)/i.test(accepted[0]))return simple('I learned a new rule.',{accepted,skipped});
      const f=parse(accepted[0],this.terms,this.words);
      const ack=render(last,f.rel,f.o,f.positive,isPlural(last));
      return simple('I learned that '+ack.text+'.',{accepted,skipped,spikes:ack.spikes});
    }
    return simple(status+(skipped.length?' I skipped '+skipped.length+'. Try one simple fact per sentence.':''),{accepted,skipped});
  }
  outgoing(a,active=true){
    const candidates=[],queue=[{a,trail:[],kinds:[],seen:[a]}];
    let spikes=0,steps=0;
    while(queue.length&&steps++<256){
      const state=queue.shift();
      for(const f of this.index.get(state.a)||[]){
        const value=this.bank.read(f.ctx,f.b,active);
        if(value<0)continue;
        const kinds=[...state.kinds,role(f.rel)];
        const trail=[...state.trail,f.source];
        let r=f.rel;
        if(kinds.length>1&&f.rel.startsWith('cmp:')){
          // An unseen adjective has no permission to propagate. A negative
          // demonstration blocks composition, without asserting the opposite.
          const rule=this.rules.get('skill:'+f.rel);
          if(!rule||state.comparison!==f.rel||!value||state.seen.includes(f.b)||
              this.skills.read('join',f.rel,true)!==1)continue;
          if(kinds.length===2)trail.push((rule.origin?rule.origin+' · ':'')+rule.line);
        }else if(kinds.length>1){
          const result=route(kinds);spikes+=result.spikes;
          if(result.token==='reject'||result.confidence<.60)continue;
          if(result.token==='locate')r=kinds[0];
        }
        const old=candidates.find(h=>h.rel===r&&h.b===f.b);
        if(!old)candidates.push({rel:r,o:f.o,b:f.b,positive:!!value,trail});
        if(old&&!old.positive)continue;
        if(value&&trail.length<6&&!state.seen.includes(f.b)&&this.index.has(f.b)&&queue.length<256){
          queue.push({a:f.b,trail,kinds,comparison:f.rel.startsWith('cmp:')?f.rel:null,seen:state.seen.concat(f.b)});
        }
      }
    }
    // Bounded forward chaining of rules explicitly supplied in the text.
    // The nearest directly retrieved evidence has priority over a derived link.
    for(let i=0;i<candidates.length&&i<512;i++){
      const h=candidates[i];
      if(!h.positive||h.trail.length>=8)continue;
      for(const rule of this.rules.values()){
        if(rule.skill)continue;
        const {cond,result}=rule;
        if(h.rel!==cond.rel||h.b!==key(cond.o))continue;
        const b=key(result.o);
        if(candidates.some(x=>x.b===b&&x.rel===result.rel))continue;
        candidates.push({rel:result.rel,o:result.o,b,positive:true,
           trail:h.trail.concat((rule.origin?rule.origin+' · ':'')+rule.line)});
      }
    }
    return {candidates,spikes};
  }
  answer(frame){
    let {s,o,rel,act}=frame;
    if(personWords.test(s))s=this.focus;
    const a=key(s),b=key(o);
    const any=r=>rel===r||rel==='all'||rel==='about'||rel==='where'&&localPlaces.includes(r)||
       rel==='number'&&r==='v:have'||rel==='color'&&r==='be'||rel==='place'&&r==='home'||rel==='be'&&r==='type';
    let responses=[],spikes=0;
    if(act==='reverse'){
      for(const k of this.index.keys()){
        const info=this.outgoing(k);spikes+=info.spikes;
        const h=info.candidates.find(h=>h.b===b&&any(h.rel)&&h.positive&&h.trail.length===1);
        if(h)responses.push({...h,s:this.terms.get(k)});
        if(responses.length===5)break;
      }
    }else{
      if(!s)return simple('Which person or thing do you mean?');
      const info=this.outgoing(a);spikes+=info.spikes;
      const name=this.terms.get(a);
      if(name&&small(name)===small(s))s=name;
      if(/^i$/i.test(s)&&this.terms.has('my name')&&rel==='about') {
        const nameInfo=this.outgoing('my name');
        for(const h of nameInfo.candidates)if(h.positive&&h.rel==='be')info.candidates.unshift({...h,rel:'named'});
      }
      this.focus=s;
      responses=info.candidates.filter(h=>any(h.rel)&&(rel!=='color'||colours.has(small(h.o)))&&
                 (rel!=='number'||h.b.endsWith(' '+b))&&(act!=='check'||h.b===b)).map(h=>({...h,s}));
      if(rel==='about')responses.sort((x,y)=>Number(y.rel==='type')-Number(x.rel==='type'));
      if(rel==='color'&&responses.some(h=>h.positive))responses=responses.filter(h=>h.positive);
    }
    if(!responses.length){
      this.previous=null;
      return simple('I don’t know yet. Can you teach me?',{unknown:true,spikes});
    }
    const use=responses.slice(0,act==='check'?1:rel==='about'?2:5);
    const sources=[...new Set(use.flatMap(r=>r.trail))];
    const clauses=use.map(h=>{
      const v=render(h.s,h.rel,h.o,h.positive,isPlural(h.s));spikes+=v.spikes;
      return (act==='check'?(h.positive?'Yes, ':'No, ')+v.text:cap(v.text))+'.';
    });
    this.previous={sources,answer:clauses.join(' ')};
    return simple(clauses.join(' '),{sources,spikes,inferred:use.some(h=>h.trail.length>1),unknown:false});
  }
  send(raw){
    const text=raw.trim();
    if(!text)return simple('What would you like to teach me?');
    if(text.length>100000)return simple('Please give me a shorter passage.');
    const line=norm(text),l=small(line);
    if(/^(hello|hi|hey|good morning|good afternoon|good evening)( there)?$/.test(l)){
      const name=this.outgoing('my name').candidates.find(h=>h.positive&&h.rel==='be');
      return simple('Hello'+(name?', '+name.o:'')+'! What are we learning today?');
    }
    if(/^(thanks|thank you|thanks a lot)$/.test(l))return simple('You’re welcome!');
    if(/^(bye|goodbye|see you)$/.test(l))return simple('Goodbye!');
    if(/^(who are you|what are you|what is your name)$/.test(l))return simple('I’m NeuroGenesis. I learn simple facts from what you write.');
    if(/^(help|what can you do|how are you)$/.test(l))return simple('I can read short facts and answer questions. Try “A fox is an animal. Foxes eat berries.” Then ask “What do foxes eat?”');
    if(/^(why|how do you know|explain|why is that)$/.test(l)){
      return this.previous?simple('I used these sentences. '+this.previous.sources.join(' '),{sources:this.previous.sources}):simple('Ask me a question first, then ask why.');
    }
    if(/^how can /i.test(line)){
      const goal=parse(line.slice(4)+'?',this.terms,this.words);
      if(goal?.act==='check'&&goal.rel==='can'){
        const known=this.outgoing(key(goal.s)).candidates;
        const match=known.find(c=>c.rel==='can'&&c.b===key(goal.o));
        if(match)return this.answer(goal);
        const queue=[{rel:goal.rel,b:key(goal.o),trace:[]}],seen=new Set();
        while(queue.length&&seen.size<128){
          const need=queue.shift(),id=JSON.stringify([need.rel,need.b]);
          if(seen.has(id)||need.trace.length>=8)continue;
          seen.add(id);
          for(const rule of this.rules.values()){
            if(rule.skill||rule.result.rel!==need.rel||key(rule.result.o)!==need.b)continue;
            const premise=rule.cond, trace=[(rule.origin?rule.origin+' · ':'')+rule.line,...need.trace];
            const next={rel:premise.rel,b:key(premise.o),trace};
            if([...this.rules.values()].some(t=>!t.skill&&t.result.rel===next.rel&&key(t.result.o)===next.b)){
              queue.push(next);continue;
            }
            const c=render(goal.s,premise.rel,premise.o,true,isPlural(goal.s));
            return simple('One possible starting condition is that '+c.text+'.',{sources:trace,spikes:c.spikes});
          }
        }
      }
      return simple('I don’t know a way to do that yet.',{unknown:true});
    }
    const parts=text.split(/(?<=[.!?;])\s+|\n/).filter(s=>s.trim());
    if(parts.length>1){
      const tail=parse(parts.at(-1),this.terms,this.words);
      if(tail&&tail.act!=='say'){
        const report=this.read(parts.slice(0,-1).join(' '),true);
        return {...this.answer(tail),accepted:report.accepted,skipped:report.skipped};
      }
      return this.read(text,true);
    }
    const f=parse(text,this.terms,this.words);
    if(f&&f.act!=='say')return this.answer(f);
    if(/\?$/.test(text))return simple('I didn’t understand that question. Try “What does Max need?” or “Where is Max?”',{unknown:true});
    return this.read(text,true);
  }
  save(){
    return JSON.stringify({format:'ng-english-1',rules:[...this.rules.values()].map(({line,origin})=>({line,origin})),facts:[...this.facts.values()].map(f=>({
      s:f.s,o:f.o,rel:f.rel,positive:this.bank.read(f.ctx,f.b,true)===1,source:f.source
    }))});
  }
  static load(json){
    if(typeof json!=='string'||json.length>4000000)throw Error('Size');
    const data=JSON.parse(json);
    if(data?.format!=='ng-english-1'||!Array.isArray(data.facts)||data.facts.length>MAX)throw Error('Format');
    const next=new Mind();
    for(const f of data.facts){
      if(!f||typeof f.positive!=='boolean'||typeof f.source!=='string'||f.source.length>500||
        ![f.s,f.o].every(x=>typeof x==='string'&&x.length>0&&x.length<=230&&good(x))||
        typeof f.rel!=='string'||!(['be',...localPlaces,'type','named','age','can','from','born'].includes(f.rel)||
         /^cmp:(?:more |less )?[a-z]+$/.test(f.rel)||f.rel.startsWith('v:')&&(Object.hasOwn(course.verbs,f.rel.slice(2))||/^v:[a-z]{3,220}$/.test(f.rel))))throw Error('Invalid memory');
      if(!next.learn(f,f.source))throw Error('Invalid statement');
    }
    if(!Array.isArray(data.rules)||data.rules.length>256)throw Error('Invalid rules');
    for(const rule of data.rules){
      if(typeof rule.line!=='string'||typeof rule.origin!=='string'||rule.origin.length>100||
        !next.rule(rule.line,rule.origin))throw Error('Invalid rule');
    }
    if(next.facts.size!==data.facts.length)throw Error('Duplicate or contradictory data');
    return next;
  }
}
function scan(text){
  const local=new Mind();
  const report=local.read(text);
  return {memory:JSON.parse(local.save()),skipped:report.skipped,accepted:report.accepted.length};
}
function merge(mind,pages){
  const skipped=[],conflicts=[];
  let count=0;
  for(const {name,result} of pages){
    const origin=String(name).slice(0,100);
    const label=origin?origin+' · ':'';
    for(const line of result.skipped)skipped.push(label+line);
    for(const f of result.memory.facts){
      const citation=label+f.source;
      if(!mind.learn(f,citation,false,true))conflicts.push(citation);
      else count++;
    }
    for(const r of result.memory.rules){
      if(mind.rule(r.line,origin))count++;else conflicts.push(label+r.line);
    }
  }
  mind.previous=null;mind.focus='';
  return {count,skipped,conflicts};
}
return {Mind,route,decode,parse,key,render,scan,merge,version:3};
})();
if(typeof module!=='undefined')module.exports=NGEnglish;
