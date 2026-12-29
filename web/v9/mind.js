(function(root){
'use strict';
const node=typeof module==='object';
const B=node?require('../bio8'):root.Bio;
const L=node?require('./language'):root.V9Language;
const M=node?require('./memory'):root.V9Memory;
const I=node?require('./island'):root.V9Island;
const {article,cap}=M;
const O=node?require('./objects'):root.V9Objects;
const readings='A dolphin is a mammal. A dolphin can swim. A dolphin lives in an ocean. A puffin is a bird. A puffin can fly. A cello is an instrument. A panda is a mammal. A panda lives in a forest.';
const queries={quality:'trait',coloured:'colour',define:'class',check:'class',can:'ability',skill:'ability',where:'home',located:'home',has:'possess',parts:'possess'};
const teaching=new Set(['trait','colour','class','home','ability','negative','possess','alias']);
const isQuestion=s=>/\?\s*$/.test(s);
const location=s=>B.places[s%9];
const simplify=q=>({intent:q.intent,x:q.x,y:q.y});
const bounded=(list,item,max)=>{list.push(item);if(list.length>max)list.shift();};
class Mind {
  static async open(pop,Brain,lobe,options={}){
    return new Mind(await B.Lab.open(pop,Brain,lobe),options);
  }
  constructor(lab,{working=true,train=true,replay=true,gym=node?require('./gym.json'):null}={}){
    this.lab=lab;
    this.lang=new L.Language(lab.net,train);
    lab.net.sleep();
    this.memory=new M.Memory(lab);
    this.objects=new O.Objects(lab,gym);
    this.memory.objects=this.objects;
    this.world=new I.Voyager(lab);
    this.focus=new L.Focus();this.working=working;
    this.autoReplay=replay;
    this.clock=0;this.turn=0;this.lastInput=0;this.phase='Awake';this.paused=false;
    this.pending=null;this.unclear=null;this.lastQuery=null;this.lastAnswer=null;
    this.gaps=[];this.shelf=[];this.chat=[];this.log=[];this.asked=new Set();
    this.stops=[0];this.explore=0;this.autoAsk=true;this.cooldown=0;
    this.stats={replayed:0,nativeReplay:0,read:0,rejected:0,questions:0,solved:0,pulses:0};
    this.lastPulse=[];this.lastEvent='Ready for a lesson';
  }
  event(activity,detail){
    this.phase=activity;this.lastEvent=detail;
    bounded(this.log,{clock:this.clock,activity,detail},100);
  }
  say(text,who='V9'){
    bounded(this.chat,{who,text,turn:this.turn,clock:this.clock},150);
    return text;
  }
  bind(...names){if(this.working)this.focus.bind(names);}
  settle(){
    const n=this.lab.net.sleep();
    const b=this.lab.brain;
    const learned=this.lab.Brain.finish(b.sleep(2,{fresh:true}));
    b.settle();
    this.stats.replayed+=n;this.stats.nativeReplay+=learned;
    this.event('Replay',n+' associations · '+learned+' Lofi memories');
    return n;
  }
  // A reading queue is private, bounded and passive. The scheduler can
  // prioritise a statement about a missing link without treating it as true.
  enqueue(passage){
    const parts=passage.split(/[.\n]+/).map(t=>t.trim()).filter(Boolean);
    if(parts.length+this.shelf.length>256)throw Error('The reading queue holds 256 sentences.');
    const report={accepted:0,skipped:[]};
    for(const line of parts){
      const p=this.lang.parse(line);
      if(isQuestion(line)||!p||L.ref(p.x)||!teaching.has(p.intent)||p.intent==='alias'||this.objects.names.includes(p.x)){
        report.skipped.push(line);continue;
      }
      this.shelf.push({line,...simplify(p)});report.accepted++;
    }
    this.event('Library',report.accepted+' sentences queued · '+report.skipped.length+' skipped');
    return report;
  }
  readOne(){
    const sought=new Set(this.gaps.flatMap(q=>[q.x,...this.memory.chain(q.x).map(e=>e.y)]));
    const index=this.shelf.findIndex(item=>sought.has(item.x));
    const [item]=this.shelf.splice(Math.max(0,index),1);
    const p=this.lang.parse(item.line);
    if(!p||!teaching.has(p.intent)||p.intent!==item.intent||p.x!==item.x||p.y!==item.y)return;
    const channel=this.objects.visual.read(B.code('visual '+p.y));
    let kind=p.intent==='class'&&channel>=0&&channel<100?'colour':p.intent;
    if(kind==='class' && / is [a-z]+$/i.test(item.line))kind='trait';
    const result=this.memory.write(kind,p.x,p.y,'reading',this.clock,this.turn);
    if(result.error){
      this.stats.rejected++;this.event('Review',result.error);
    }else{
      this.stats.read++;this.event('Reading',item.line);
      if(this.pending?.x===p.x && p.intent==='class')this.pending=null;
    }
  }
  rememberGap(q){
    if(!this.gaps.some(g=>g.x===q.x&&g.y===q.y&&g.intent===q.intent))
      bounded(this.gaps,simplify(q),32);
  }
  reconsider(){
    for(const [i,q] of this.gaps.entries()){
      const result=this.resolve(q);
      if(result.answer==='unknown')continue;
      this.gaps.splice(i,1);
      this.stats.solved++;
      this.event('Connected','Revisited '+q.x+' after a new observation');
      this.say('I can answer the earlier question about '+q.x+' now. '+this.explain(result),'Follow-up');
      this.lastAnswer={type:'fact',query:q};
      return true;
    }
    return false;
  }
  ask(){
    if(this.pending){this.pending.turn=this.turn;return 'What is '+article(this.pending.x)+'?';}
    const missing=this.gaps.filter(q=>!this.memory.lookup('class',q.x)).map(q=>q.x);
    const options=[...new Set([...missing,...this.lab.vocabulary])]
      .map(w=>({x:w,n:this.lab.net.predict(B.fact(w)).n}))
      .filter(v=>v.n<3&&!this.asked.has(v.x))
      .sort((a,b)=>Number(missing.includes(b.x))-Number(missing.includes(a.x))||a.n-b.n);
    if(!options.length)return null;
    const x=options[0].x;
    this.pending={x,turn:this.turn};this.asked.add(x);this.stats.questions++;
    this.event('Curiosity','Missing parent for '+x);
    return 'What is '+article(x)+'?';
  }
  // The host provides the clock. One call is one scheduling quantum.
  tick(){
    if(this.paused)return;
    this.clock++;
    const b=this.lab.brain;
    for(let i=0;i<4;i++){b.step();this.focus.pulse();}
    const inspect=this.lab.net.predict(this.lab.inspect);
    this.lastPulse=inspect.fired.map(c=>({id:c.id,early:c.early}));
    this.stats.pulses+=inspect.fired.length;
    if(this.clock%4!==0)return;
    if(this.gaps.length && this.reconsider())return;
    if(this.autoReplay && this.lab.net.replay.size && this.clock%12===0){this.settle();return;}
    if(this.shelf.length){this.readOne();return;}
    if(this.explore>0){
      const e=this.world.advance();this.explore--;
      this.event(e.wrong?'Prediction error':'Exploring',B.actions[e.a]+' → '+location(e.to));
      if(this.explore===0)this.say('Exploration finished. I’ve observed '+this.lab.known.size+' different state and action pairs here.','Island');
      return;
    }
    if(this.autoAsk && this.clock-this.lastInput>=100 && this.clock>=this.cooldown && !this.pending && !this.unclear){
      const q=this.ask();this.cooldown=this.clock+240;
      if(q){this.say(q,'Question');return;}
    }
    if(this.autoReplay && this.clock%60===0){this.settle();return;}
    if(this.objects.auto){
      const job=this.objects.next();
      if(job){
        this.objects.sense(job.x,job.action);
        this.event(this.objects.last.changed?'Prediction error':'Discovering',job.action+' '+job.x+' · '+this.objects.measure(job.x,{look:'shape',lift:'lift',push:'roll',dip:'float'}[job.action]));
        return;
      }
    }
    this.phase='Listening';
  }
  resolve(q){
    const kind=queries[q.intent];
    if(q.intent==='define'){
      const links=this.memory.chain(q.x).concat(this.memory.properties(q.x));
      return {links,answer:links.length?'known':'unknown'};
    }
    if(q.intent==='skill'||q.intent==='parts'){
      const possible=[...this.memory.attributes[kind]].map(y=>this.memory.infer(kind,q.x,y))
        .filter(r=>r.answer==='yes');
      if(possible.length)return {answer:'known',links:[...new Map(possible.flatMap(r=>r.links).map(e=>[e.k,e])).values()]};
    }
    return this.memory.infer(kind,q.x,q.y);
  }
  explain(result){
    const proof=this.memory.format(result.links);
    if(result.answer==='unknown')return 'I don’t know yet.'+(proof?' What I do know is that '+proof[0].toLowerCase()+proof.slice(1):'');
    return ({yes:'Yes. ',no:'No. ',known:''}[result.answer]||'')+proof;
  }
  answer(q){
    const result=this.resolve(q);
    this.pending=null;
    if(result.answer!=='unknown')this.gaps=this.gaps.filter(g=>g.x!==q.x||g.intent!==q.intent||g.y!==q.y);
    this.lastQuery=simplify(q);this.lastAnswer={type:'fact',query:this.lastQuery};
    this.bind(q.x);
    const edge=result.links.at(-1);
    this.lab.inspect=edge?.k??B.fact(q.x);
    this.event('Recall',result.links.length+' links · '+result.answer);
    if(result.answer==='unknown'){
      this.rememberGap(q);
      if(!result.links.length && !this.memory.lookup('class',q.x)){
        this.pending={x:q.x,turn:this.turn};
        return 'I don’t know yet. What is '+article(q.x)+'?';
      }
    }
    return this.explain(result);
  }
  teach(q,origin='conversation'){
    const result=this.memory.write(q.intent,q.x,q.y,origin,this.clock,this.turn);
    if(result.error)return result.error;
    const {event:e,sentence}=result;
    this.event('Encoding',sentence);
    this.pending=null;this.bind(q.x);
    this.lastAnswer={type:'lesson',event:e};
    if(e.kind==='name')return 'I’ll remember your name, '+cap(e.y)+'.';
    if(e.previous)return 'Updated. '+cap(sentence)+'. I kept the earlier lesson in my history.';
    return 'Learned. '+cap(sentence)+'.';
  }
  recallPast(x){
    const entries=this.memory.episodes.filter(e=>e.x===x&&e.kind==='class');
    const revised=entries.filter(e=>e.previous).at(-1);
    if(!revised)return 'I don’t have an earlier, different definition for '+x+'.';
    return 'Before turn '+revised.turn+', I knew '+x+' as '+article(revised.previous.y)+'. '+this.memory.format(this.memory.chain(x).slice(0,1));
  }
  describeRoute(){
    const {last,choices}=this.world;
    if(!last.length)return 'I have no recent route to explain.';
    const candidates=choices.length, moves=last.map(e=>B.actions[e.a]).join(' → ');
    return (candidates?'I compared '+candidates+' first-step options by predicted distance and memory support. ':'')+
      'My actions were '+moves+'. I ended at the '+location(last.at(-1).to)+'.';
  }
  why(){
    const last=this.lastAnswer;
    if(last?.type==='object'){
      const actions=this.objects.history.filter(h=>h.x===last.x).map(h=>h.action);
      return actions.length?'I tested '+last.x+' using '+[...new Set(actions)].join(', ')+'. '+this.objects.describe(last.x):'I need measurements first.';
    }
    if(last?.type==='comparison')return this.objects.compare(last.x,last.y);
    if(last?.type==='route')return this.describeRoute();
    if(last?.type==='fact'){
      const result=this.resolve(last.query);
      if(result.answer==='unknown')return 'I’m missing a link. '+this.explain(result);
      const origin=result.links.map(e=>{
        const source=this.memory.episodes.filter(a=>a.k===e.k).at(-1);
        return e.percept?'direct observation':!source?'the initial course':source.origin==='reading'?'reading at tick '+source.clock:'turn '+source.turn;
      });
      return this.memory.format(result.links)+' My evidence comes from '+[...new Set(origin)].join(' and ')+'.';
    }
    if(last?.type==='lesson')return 'I recorded that lesson on turn '+last.event.turn+'.';
    return 'Which fact or route should I explain?';
  }
  go(goals,action){
    this.explore=0;
    const ok=this.world.visit(goals,action);
    for(const stop of goals?this.world.tour:[this.lab.state%9]){
      if(this.stops.at(-1)!==stop%9)bounded(this.stops,stop%9,100);
    }
    this.lastAnswer={type:'route'};
    this.event('Planning',this.world.choices.length+' options · '+this.world.last.length+' actions');
    if(!ok)return 'I don’t have a reliable route yet. I’m at the '+location(this.lab.state)+'. Try exploring.';
    if(this.lab.state===35)return 'I ate the food in the vault.';
    return goals?'Visited '+this.world.tour.map(i=>B.places[i]).join(' then ')+'.':'I’m at the '+location(this.lab.state)+'.';
  }
  process(p,question=false){
    if(L.ref(p.x)){
      const names=this.focus.read();
      if(names.length===0)return 'Which subject do you mean?';
      if(names.length>1){
        this.unclear={p,question,names};
        return 'Which do you mean, '+names.join(' or ')+'?';
      }
      p={...p,x:names[0]};
    }
    if(p.intent==='follow'){
      if(!this.lastQuery)return this.answer({intent:'define',x:p.x});
      return this.answer({...this.lastQuery,x:p.x});
    }
    if(p.intent==='class'&&this.objects.visual.read(B.code('visual '+p.y))>=0&&this.objects.visual.read(B.code('visual '+p.y))<100)p={...p,intent:'colour'};
    if(p.intent==='check'&&this.objects.visual.read(B.code('visual '+p.y))>=0&&this.objects.visual.read(B.code('visual '+p.y))<100)p={...p,intent:'coloured'};
    if(p.intent==='history')return this.recallPast(p.x);
    if(p.intent==='compare'){
      this.bind(p.x,p.y);
      return this.memory.compare(p.x,p.y);
    }
    if(teaching.has(p.intent)&&this.objects.names.includes(p.x)&&['colour','class'].includes(p.intent))
      return 'I use my sensors for that object. Try “inspect '+p.x+'”.';
    if(teaching.has(p.intent))return question?'Please confirm a fact with a statement. I haven’t stored that question.':this.teach(p);
    if(p.intent==='lacks')return 'I can record an exception to an ability, but I need a positive class definition.';
    if(queries[p.intent])return this.answer(p);
    return 'Please rephrase that.';
  }
  reply(text){
    const raw=text.trim(),s=L.clean(raw);
    if(!s)return '';
    if(raw.length>500)return 'Use the reading queue for longer passages.';
    this.turn++;this.lastInput=this.clock;
    this.say(raw,'You');this.focus.age();this.focus.pulse();
    if(!this.working){this.focus.bind([]);this.lastQuery=null;this.pending=null;this.unclear=null;}
    const answer=this.respond(s,raw);
    if(this.pending && this.pending.turn<this.turn && s!=='ask me')this.pending=null;
    return this.say(answer);
  }
  respond(s,raw){
    const question=isQuestion(raw);
    if(this.unclear){
      const {names,p,question:wasQuestion}=this.unclear;
      this.unclear=null;
      const chosen=L.tokens(s).join(' ');
      if(names.includes(chosen))return this.process({...p,x:chosen},wasQuestion);
    }
    if(this.pending && this.turn-this.pending.turn>1)this.pending=null;
    if(/^(cancel|skip|never mind|i don’t know|i don't know)$/.test(s)){this.pending=null;return 'I’ll leave that open.';}
    if(s==='ask me'||s==='what do you want to learn next')return this.ask()||'I have no unanswered class questions right now.';
    if(s==='sleep')return 'I rehearsed '+this.settle()+' associations.';
    if(['why','why is that','how do you know','how did you do that','explain'].includes(s))return this.why();
    if(/^(hi|hello|hey)$/.test(s))return 'Hello. Give me a new word or ask me about the island.';
    const name=/^(?:(?:hi|hello|hey)[.!]? )?my name is ([a-z]+)$/.exec(s);
    if(name&&!question)return this.teach({intent:'name',x:'speaker',y:name[1]});
    if(s==='what is my name'||s==='who am i'){
      const stored=this.memory.lookup('name','speaker');
      return stored?'Your name is '+cap(stored.y)+'.':'What should I call you? Try “My name is Sam”.';
    }
    if(/^where are you( now)?$/.test(s)){this.lastAnswer={type:'route'};return 'I’m at the '+location(this.lab.state)+'.';}
    if(/^(where were you before|where did you go)$/.test(s))
      return this.world.trail.length>1?'My recent stops were '+this.world.trail.slice(-6).map(i=>B.places[i]).join(' → ')+'.':'I started at the harbour.';
    if(s==='go back'||s==='go back to the previous place'){
      const before=this.stops.at(-2);
      return before===undefined?'I haven’t moved yet.':this.go([before]);
    }
    if(s==='find food'||s==='get food')return this.go([35]);
    if(s==='explore'){this.explore=64;return 'I’ll try 64 actions and check my predictions.';}
    if(s==='stop exploring'){this.explore=0;return 'Exploration stopped.';}
    if(s==='what would you do if the door were locked'){
      const paths=I.routes(this.world.graph(),this.lab.state===35?0:this.lab.state,35);
      if(!paths.length)return 'I can’t predict a route to the food yet.';
      return 'My best remembered route to food uses '+paths[0].path.map(i=>B.actions[i]).join(' → ')+'.';
    }
    if(this.pick){
      const choice=L.tokens(s).join(' ');
      const selected=this.pick.includes(choice);
      this.pick=null;
      if(selected){this.objects.selected=choice;this.bind(choice);return 'Selected '+cap(choice)+'.';}
    }
    const observation=this.objects.handle(s,this);
    if(observation!==null)return observation;
    const command=B.interpret(this.lab.net,s.replace(/^go to /,'visit '));
    if(command&&!question)return this.go(command.goals,command.action);
    let p=this.lang.parse(s.replace(/^(actually|correction) /,''));
    if(p && ['class','check'].includes(p.intent)){
      const channel=this.objects.visual.read(B.code('visual '+p.y));
      const knownColour=channel>=0&&channel<100;
      if(!knownColour && p.intent==='class' && !/ is (?:an?|the) /.test(s) &&
          !/ (?:kind of|type of|classified as|belongs to) /.test(s))p={...p,intent:'trait'};
      if(!knownColour && p.intent==='check' && this.memory.attributes.trait.has(p.y) &&
          !s.endsWith(' a '+p.y) && !s.endsWith(' an '+p.y))p={...p,intent:'quality'};
    }
    if(p)return this.process(p,question);
    const short=/^(?:an? )?([a-z]{1,16})$/.exec(s);
    if(this.pending && short && !question && L.valid(short[1]) && !L.ref(short[1]) && !['hello','hi','hey','fine','good','great','nice','sure','cool','bye','nothing','why','okay','maybe','stop'].includes(short[1])){
      const x=this.pending.x;
      return this.teach({intent:'class',x,y:short[1]},'answer');
    }
    return 'I didn’t understand that wording. Try asking “What is a poodle?” or teach me a phrase.';
  }
}
const api={Mind,readings};
if(node)module.exports=api;else root.V9=api;
})(globalThis);
