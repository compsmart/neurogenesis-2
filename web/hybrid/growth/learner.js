'use strict';
// Shared by the offline lab, the simulator and the evaluation harness.
const NGGrowth=(()=>{
const E=typeof module!=='undefined'?require('../english/mind.js'):NGEnglish;
const id=(...parts)=>JSON.stringify(parts);
function list(map,k){
  if(!map.has(k))map.set(k,[]);
  return map.get(k);
}

// Use only the polarity that the original binding cells can actually retrieve.
function factsOf(mind){
  const channels=new Map();
  for(const row of mind.bank.rows)channels.set(id(row.ctx,row.obj),row.w.findIndex(w=>w>=1));
  const facts=[];
  for(const f of mind.facts.values()){
    const channel=channels.get(id(f.ctx,f.b));
    if(channel===0||channel===1)facts.push({...f,positive:!!channel});
  }
  return facts;
}
class Evidence {
  constructor(facts){
    this.edges=new Map();
    this.direct=new Map();
    this.ends=new Map();
    for(const f of facts)this.direct.set(id(f.a,f.rel,f.b),f);
    for(const f of this.direct.values()){
      list(this.edges,f.a).push(f);
      list(this.ends,id(f.a,f.b)).push(f);
    }
  }
  // Closed triangles supply votes. An open path supplies a possible question.
  *paths(){
    let budget=100000;
    for(const x of this.direct.values()){
      if(!x.positive||x.a===x.b)continue;
      for(const y of this.edges.get(x.b)||[]){
        if(--budget<0)throw new RangeError('Too many paths. Use a smaller lesson.');
        if(!y.positive||y.b===x.a||y.b===x.b)continue;
        yield [x,y];
      }
    }
  }
  consolidate(){
    const groups=new Map();
    let budget=100000;
    for(const [x,y] of this.paths()){
      for(const z of this.ends.get(id(x.a,y.b))||[]){
        if(--budget<0)throw new RangeError('Too many conclusions. Use a smaller lesson.');
        const k=id(x.rel,y.rel,z.rel);
        if(!groups.has(k))groups.set(k,{left:x.rel,right:y.rel,out:z.rel,votes:new Map()});
        const {votes}=groups.get(k), v=z.positive?1:-1;
        // One vote per starting subject, even with many intermediate paths.
        votes.set(x.a,!votes.has(x.a)||votes.get(x.a)===v?v:0);
      }
    }
    const rules=[];
    for(const {left,right,out,votes} of groups.values()){
      let yes=0,no=0;
      for(const v of votes.values()){yes+=Number(v>0);no+=Number(v<0)}
      const n=yes+no,weight=(Math.max(yes,no)+1)/(n+2);
      rules.push({left,right,out,yes,no,n,weight,positive:yes>no,active:n>=6&&weight>=.8});
    }
    return rules;
  }
  // An unanswered question is never a vote. Only a separate teacher can answer it.
  questions(rules){
    const pairs=new Map(), offered=new Set(), result=[];
    for(const r of rules)if(!r.active)list(pairs,id(r.left,r.right)).push(r);
    let budget=100000;
    for(const [x,y] of this.paths()){
      for(const rule of pairs.get(id(x.rel,y.rel))||[]){
        if(--budget<0)throw new RangeError('Too many questions. Use a smaller lesson.');
        const k=id(x.a,rule.out,y.b);
        if(this.direct.has(k)||offered.has(k))continue;
        offered.add(k);
        result.push({a:x.a,s:x.s,b:y.b,o:y.o,rel:rule.out,rule,source:[x.source,y.source]});
      }
    }
    return result;
  }
  infer(a,rules){
    const pairs=new Map();
    for(const r of rules)if(r.active)list(pairs,id(r.left,r.right)).push(r);
    const found=new Map(),out=[];
    let frontier=[],budget=8192;
    for(const f of this.edges.get(a)||[]){
      const h={rel:f.rel,o:f.o,b:f.b,positive:f.positive,trail:[f.source]};
      found.set(id(h.rel,h.b),h);
      out.push(h);
      if(f.positive)frontier.push({...h,path:[a,h.b]});
    }
    // Breadth first. Prefer direct evidence, then shorter proofs. Suppress ties
    // with opposite signs at the same depth, including their descendants.
    for(let depth=2;depth<=6&&frontier.length;depth++){
      const layer=new Map();
      for(const h of frontier){
        for(const y of this.edges.get(h.b)||[]){
          if(--budget<0)return {candidates:out,truncated:true,spikes:0};
          if(!y.positive||h.path.includes(y.b))continue;
          for(const r of pairs.get(id(h.rel,y.rel))||[]){
            if(--budget<0)return {candidates:out,truncated:true,spikes:0};
            const k=id(r.out,y.b);
            if(found.has(k))continue;
            if(layer.has(k)){
              if(layer.get(k)?.positive!==r.positive)layer.set(k,null);
              continue;
            }
            const summary=describe(r)+' ('+r.yes+' yes, '+r.no+' no)';
            layer.set(k,{rel:r.out,o:y.o,b:y.b,positive:r.positive,path:h.path.concat(y.b),
              trail:h.trail.concat(y.source,summary)});
          }
        }
      }
      frontier=[];
      for(const [k,h] of layer){
        found.set(k,h);
        if(h){out.push(h);if(h.positive)frontier.push(h)}
      }
    }
    return {candidates:out,truncated:false,spikes:0};
  }
}
const label=r=>r.replace(/^cmp:(.*)$/,'$1 than').replace(/^v:/,'');
function describe(r){
  return label(r.left)+' + '+label(r.right)+' → '+(r.positive?'':'no ')+label(r.out);
}
function choose(questions){
  // Spend the next label on a promising but unfinished rule.
  return questions.reduce((best,q)=>!best||q.rule.weight>best.rule.weight?q:best,null);
}
class Student extends E.Mind {
  constructor(){
    super();
    this.snapshot=null;
  }
  learn(...args){this.snapshot=null;return super.learn(...args)}
  drop(k){this.snapshot=null;super.drop(k)}
  rule(line){
    // No special composition gate or supplied if-then rules in this experiment.
    if(line.length>230)return false;
    const match=line.match(/^example:\s*(.+?),\s*(.+?),\s*so\s+(.+)$/i);
    if(!match)return false;
    const lines=match.slice(1).map(t=>t.replace(/[.!]$/,'')+'.');
    const frames=lines.map(t=>E.parse(t,this.terms,this.words));
    if(frames.some(f=>f?.act!=='say')||this.facts.size+3>4096)return false;
    if(frames.some(f=>/^(i|he|she|it|you|we|they)$/i.test(f.s)||
      f.rel==='type'&&E.key(f.s)===E.key(f.o)))return false;
    return frames.every((f,i)=>this.learn(f,lines[i]));
  }
  consolidate(){
    if(!this.snapshot){
      const graph=new Evidence(factsOf(this));
      this.snapshot={graph,rules:graph.consolidate()};
    }
    return this.snapshot;
  }
  outgoing(a){
    const {graph,rules}=this.consolidate();
    return graph.infer(a,rules);
  }
  nextQuestion(){
    const {graph,rules}=this.consolidate();
    const q=choose(graph.questions(rules));
    if(!q)return null;
    const text=E.render(q.s,q.rel,q.o,true,false).text;
    return {...q,text:'Is this true? “'+text+'.”'};
  }
  verify(q,positive){
    if(!q||typeof positive!=='boolean')return false;
    const {graph,rules}=this.consolidate();
    const open=graph.questions(rules).find(x=>x.a===q.a&&x.rel===q.rel&&x.b===q.b);
    if(!open)return false;
    const {s,rel,o}=open;
    const source=E.render(s,rel,o,positive,false).text+'.';
    return this.learn({s,rel,o,positive},source);
  }
  static load(json){
    const base=E.Mind.load(json);
    if(base.rules.size)throw Error('This experiment accepts fact-only memories.');
    return Object.assign(new Student(),base);
  }
}
return {Student,Evidence,factsOf,choose,describe};
})();
if(typeof module!=='undefined')module.exports=NGGrowth;
