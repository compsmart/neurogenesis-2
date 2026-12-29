'use strict';
// A shared CPU engine for the browser and the command line.
const NeuroHybrid=(()=>{
  const node=typeof module!=='undefined';
  const BrainClass=node?require('../brain.js'):Brain;
  const E=node?require('./english/mind.js'):NGEnglish;
  const G=node?require('./growth/learner.js'):NGGrowth;
  const W=node?require('./growth/world.js'):NGWorld;
  const gate=node?require('./gate.js'):HybridGate;
  const go=BrainClass.finish;
  const uid=f=>JSON.stringify([E.key(f.s),f.rel,E.key(f.o)]);
  const doors=['red','blue','gold'];
  const missing='I do not know yet.';
  class Reader extends G.Student{
    constructor(owner){
      super();
      this.owner=owner;
    }
    consolidate(){
      const h=this.owner;
      // The reader's records locate trace indices. Each edge must first be
      // reconstructed through the brain's completion and word sequence cells.
      if(!this.snapshot){
        const facts=G.factsOf(this).filter(f=>h.recover(f.id));
        const graph=new G.Evidence(facts);
        const rules=graph.consolidate().map(r=>h.mode==='fixed'?r:
          h.mode==='off'?{...r,active:false}:gate.apply(h.weights,r));
        this.snapshot={graph,rules};
      }
      return this.snapshot;
    }
  }

  class Hybrid{
    constructor(brain,weights,mode='learned'){
      this.brain=brain;
      this.weights=weights;
      this.mode=mode;
      this.reader=new Reader(this);
      this.traces=new Map();
      this.retired=0;
      this.previous=null;
      this.episode=0;
    }
    usable(t){
      const b=this.brain;
      return t&&t.cells.every((c,i)=>b.used[c]===t.stamps[i]&&b.alive(b.R.hip,c));
    }
    recover(id){
      const b=this.brain,t=this.traces.get(id);
      if(!this.usable(t)||b.R.con.loss>=1)return false;
      const first=go(b.complete(t.cells));
      const tokens=go(b.ripple(first)).map(i=>b.words[i]);
      return tokens.join(' ')===t.heard;
    }
    retire(id){
      const t=this.traces.get(id),b=this.brain;
      this.traces.delete(id);
      if(!t)return;
      // Remove the old episode from the sleep lottery and disconnect the
      // index from its word chain. The cells themselves are not reallocated.
      for(const [i,c] of t.cells.entries())if(b.used[c]===t.stamps[i]){
        b.tag[c]=0;
        b.chain.clearPre(c);
      }
      this.retired++;
    }
    teach(line){
      const b=this.brain,m=this.reader;
      const f=E.parse(line,m.terms,m.words);
      if(!f||f.act!=='say'||/^(he|she|it|they|i|you|we|this|that)$/i.test(f.s))return false;
      const tokens=BrainClass.tokens(line.replace(/^(actually|correction|now|no)[,: ]+/i,''));
      if(!tokens.length||tokens.length>22||b.R.hip.loss>=1||b.R.con.loss>=1)return false;
      const id=uid(f),heard=tokens.join(' ');
      const old=this.traces.get(id);
      if(old?.heard===heard&&this.recover(id))return true;
      if(!old&&m.facts.size>=4096)return false;
      const ids=go(b.hear(tokens,{eta:.08,bond:.1,strict:true}));
      if(ids.length!==tokens.length||ids.some((w,i)=>w<3||b.words[w]!==tokens[i]))return false;
      const stored=go(b.encode(ids,{tag:1.8}));
      if(!stored)return false;
      const cells=stored.index;
      const trace={cells,stamps:cells.map(c=>b.used[c]),heard};
      // Verify a new episode before retiring an older version.
      const first=go(b.complete(cells));
      if(go(b.ripple(first)).map(i=>b.words[i]).join(' ')!==heard||
          !m.learn(f,line,/^(actually|correction|no)[,: ]/i.test(line))){
        for(const c of cells){b.tag[c]=0;b.chain.clearPre(c)}
        return false;
      }
      for(const key of this.traces.keys())if(key===id||!m.facts.has(key))this.retire(key);
      this.traces.set(id,trace);
      this.episode++;
      this.previous=null;
      b.lastQ=null;b.phase='rest';
      return true;
    }
    read(text){
      if(text.length>100000)throw Error('Passage too long');
      const accepted=[],skipped=[];
      for(const raw of text.split(/(?<=[.!?;])\s+|\n/)){
        const line=raw.trim();
        if(!line)continue;
        (this.teach(line)?accepted:skipped).push(line);
      }
      return {accepted,skipped};
    }
    review(){
      this.reader.snapshot=null;
      const snapshot=this.reader.consolidate();
      this.brain.phase='rest';
      return snapshot;
    }
    question(){
      this.review();
      return this.reader.nextQuestion();
    }
    verify(q,positive){
      if(!q||typeof positive!=='boolean')return false;
      const {graph,rules}=this.review();
      const open=graph.questions(rules).find(x=>x.a===q.a&&x.rel===q.rel&&x.b===q.b);
      if(!open)return false;
      return this.teach(E.render(open.s,open.rel,open.o,positive,false).text+'.');
    }
    ask(raw){
      const m=this.reader,b=this.brain;
      const f=E.parse(raw,m.terms,m.words);
      const native=go(b.turn(raw));
      const answer=(text,route,sources=[])=>this.previous={text,route,sources,native:native.text};
      if(f&&f.act!=='say'&&(m.index.has(E.key(f.s))||f.act==='reverse')){
        this.review();
        const r=m.answer(f);
        if(!r.unknown&&b.R.bro.loss<1)return answer(r.text,r.inferred?'rule':'trace',r.sources);
        // Ask Lofi about the retrieved category and require a connected
        // chain back to the requested predicate before using its answer.
        if(f.act!=='reverse'){
          if(f.act==='ask'&&f.s&&b.R.bro.loss<1){
            for(const edge of m.snapshot.graph.edges.get(E.key(f.s))||[]){
              if(edge.rel!=='type'||!edge.positive)continue;
              const at=raw.toLowerCase().indexOf(f.s.toLowerCase());
              if(at<0)continue;
              const q=raw.slice(0,at)+'a '+edge.o+raw.slice(at+f.s.length);
              const response=go(b.turn(q)).text;
              let key=edge.b,chain=[edge.source];
              const parts=response.split('. ');
              for(const [j,line] of parts.entries()){
                const step=E.parse(line,m.terms,m.words);
                if(!step||step.act!=='say'||E.key(step.s)!==key)break;
                chain.push(line+'.');
                if(step.rel===f.rel&&j===parts.length-1)
                  return answer(chain.join(' '),'class',chain);
                if(step.rel!=='type'||!step.positive)break;
                key=E.key(step.o);
              }
            }
          }
          return answer(missing,'unknown');
        }
      }
      return answer(native.text||missing,native.text&&!/^i do not know/i.test(native.text)?'native':'unknown');
    }
    send(text){
      text=text.trim();
      if(/^why[?!.]?$/i.test(text))return {text:this.previous?.sources?.join(' ')||'No recorded proof.',route:'evidence'};
      if(BrainClass.asks(text,BrainClass.tokens(text)))return this.ask(text);
      const r=this.read(text);
      if(r.accepted.length||r.skipped.length!==1)return {
        text:'Learned '+r.accepted.length+' statements. Skipped '+r.skipped.length+'.',route:'lesson',...r};
      const parsed=E.parse(text,this.reader.terms,this.reader.words);
      if(parsed?.act==='say')return {text:'Could not encode that statement.',route:'skipped'};
      return {text:go(this.brain.turn(text)).text,route:'native'};
    }
    sleep(n=160){
      const b=this.brain;
      const count=go(b.sleep(n,{fresh:true}));
      b.settle();this.reader.snapshot=null;
      return count;
    }
    // Persist the original neural save bytes alongside the index. The index
    // is rebuilt by replaying only still-readable, matching neural traces.
    index(){
      return {format:1,retired:this.retired,episode:this.episode,
        slots:[...this.reader.facts.values()].map(f=>[f.source,this.traces.get(f.id)])};
    }
    restore(index){
      if(index?.format!==1||!Array.isArray(index.slots)||index.slots.length>4096)throw Error('Bad trace index');
      for(const [line,t] of index.slots){
        const f=E.parse(line,this.reader.terms,this.reader.words);
        if(!f||f.act!=='say'||!Array.isArray(t.cells)||t.cells.length!==4||
           BrainClass.tokens(line.replace(/^(actually|correction|now|no)[,: ]+/i,'')).join(' ')!==t.heard)
          throw Error('Invalid trace');
        const id=uid(f);
        this.traces.set(id,t);
        if(!this.recover(id)||!this.reader.learn(f,line))throw Error('Index does not match brain');
      }
      this.retired=index.retired;this.episode=index.episode;this.brain.phase='rest';
      return this;
    }
  }

  // A transition becomes a sentence learned through the same biological
  // memory path. The search algorithm never receives the simulator's map.
  class Navigator{
    constructor(h,seed=111){
      this.h=h;
      this.model=new W.Explorer(seed);
      this.actions=0;this.recheck=null;
      this.refresh();
    }
    refresh(){
      const {graph}=this.h.review(),m=this.model;
      m.rows.clear();m.coverage=0;
      for(const f of graph.direct.values()){
        const source=/^room(\d+) (red|blue|gold)$/i.exec(f.s),to=/^room(\d+)$/i.exec(f.o);
        if(source&&to&&f.rel==='place'&&f.positive)m.observe(+source[1],doors.indexOf(source[2].toLowerCase()),+to[1]);
      }
      m.steps=this.actions;
      return m;
    }
    select(room){
      return (this.recheck||this.model).select(room);
    }
    observe(room,action,dest){
      this.actions++;
      const m=this.model;
      const predicted=m.rows.get(room)?.[action];
      // When a prediction fails, revisit old transitions. Search for untested
      // actions in the new context without peeking at the environment.
      if(predicted!=null&&predicted!==dest&&!this.recheck)
        this.recheck=new W.Explorer(this.actions);
      if(this.recheck){
        this.recheck.observe(room,action,dest);
        if(this.recheck.coverage>=m.coverage)this.recheck=null;
      }
      if(predicted===dest)return;
      const line='Room'+room+' '+doors[action]+' is in Room'+dest+'.';
      if(this.h.teach(line))m.observe(room,action,dest);
    }
    plan(start,goal){return this.refresh().plan(start,goal)}
  }
  return {Hybrid,Navigator,doors,layout:W.layout};
})();
if(typeof module!=='undefined')module.exports=NeuroHybrid;
