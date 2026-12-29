// A sensorimotor bench. Only the simulator touches hidden physical parameters.
(function(root){
'use strict';
const node=typeof module==='object';
const B=node?require('../bio8'):root.Bio;
const {ref}=node?require('./language'):root.V9Language;
const {cap}=node?require('./memory'):root.V9Memory;
const {Mechanics,predict}=node?require('./mechanics'):root.V9Mechanics;
const experiments=['look','lift','push','dip'];
const features={look:['colour','shape','size'],lift:['mass','lift'],push:['roll'],dip:['float']};
const measures=Object.values(features).flat();
const catalogue=[
  // Name, category channel, colour channel, diameter or edge (mm), mass (g).
  ['nova',6,0,60,48],['luna',6,0,60,180],['pip',6,2,36,16],
  ['reed',5,4,55,36],['moss',7,1,50,65],['onyx',7,3,50,215]
];
const key=(x,f)=>B.code('sensor '+x+' '+f);
const formatShape=n=>n===7?'block':'unknown';
class Bench {
  constructor(){
    this.items=new Map(catalogue.map(r=>[r[0],r.slice(1)]));
    this.capacity=100;
  }
  sample(x,action){
    const [shape,colour,size,mass]=this.items.get(x);
    if(action==='look')return {colour,shape,size};
    if(action==='lift')return {mass,lift:Number(mass<=this.capacity)};
    if(action==='push'){
      // A short horizontal impulse on a level surface. Balls roll
      // without slip. Flat objects slide with higher friction and no rotation.
      const speed=.035/(mass/1000),radius=size/2000;
      const distance=speed*speed/(2*9.81*(shape===6?.04:.45));
      return {roll:Number(shape===6 && distance/radius>.2)};
    }
    if(action==='dip'){
      const displaced=(size/10)**3*(shape===6?Math.PI/6:shape===5?.054:1);
      return {float:Number(displaced>mass)};
    }
    throw Error('Unknown experiment');
  }
}
class Objects {
  constructor(lab,gym){
    this.lab=lab;this.net=lab.net;
    this.bench=new Bench();
    this.visual=new B.Population(gym.cells,gym.seed);
    for(const [id,y,w,h,s] of gym.rows)this.visual.rows.set(id,{y,w,h,s});
    this.labels=gym.words;this.palette=gym.palette;
    this.names=[...this.bench.items.keys()];this.selected=this.names[0];
    this.mechanics=new Mechanics(this);this.history=[];this.auto=true;this.surprises=0;this.lastChange=null;
    this.last=null;this.stimuli=0;
  }
  decode(channel,value){
    const id=this.visual.read(B.code('sense '+channel+' '+value));
    return this.labels[id]||(!channel?'unknown':formatShape(value));
  }
  read(x,f){
    const p=this.net.read(key(x,f));
    return p>=10000&&p<=12000?p-10000:null;
  }
  sense(x,action){
    if(!this.names.includes(x)||!experiments.includes(action))return false;
    const signal=features[action].at(-1);
    const before=action==='look'?null:this.predict(x,signal);
    const sample=this.bench.sample(x,action);
    const changed=before!==null && before.value!==sample[signal];
    if(changed){
      this.surprises++;
      this.lastChange={x,signal,before:before.value,after:sample[signal],source:before.source};
    }
    for(const [f,v] of Object.entries(sample)){
      const k=key(x,f);this.net.present(k,10000+v,{correction:true});
      this.lab.inspect=k;
    }
    this.stimuli++;this.last={x,action,changed};
    if(this.history.length>=250)this.history.shift();
    this.history.push({x,action,sample,before,changed,capacity:this.bench.capacity});
    return true;
  }
  measure(x,f){
    const v=this.read(x,f);
    if(v===null)return null;
    if(f==='shape')return this.decode(1,v);
    if(f==='colour')return this.decode(0,v);
    if(f==='size')return v+' mm';
    if(f==='mass')return v+' g';
    if(f==='lift')return v?'liftable':'too heavy for me';
    if(f==='roll')return v?'rolls':'doesn’t roll';
    if(f==='float')return v?'floats':'sinks';
  }
  describe(x){
    const observed=measures.map(f=>this.measure(x,f)).filter(v=>v!==null);
    return observed.length?cap(x)+' · '+observed.join(', ')+'.':'I haven’t examined '+x+' yet.';
  }
  changeMass(x,grams){
    if(!this.names.includes(x)||!Number.isInteger(grams)||grams<5||grams>500)throw Error('Choose a mass from 5 to 500 g.');
    // No notification is delivered to the learner or its sensory state.
    this.bench.items.get(x)[3]=grams;
  }
  setCapacity(grams){
    if(!Number.isInteger(grams)||grams<10||grams>500)throw Error('Choose a capacity from 10 to 500 g.');
    if(this.bench.capacity===grams)return;
    this.bench.capacity=grams;
    // Actuator evidence is conditional on this body's capacity.
    for(const x of this.names){
      const k=key(x,'lift');
      this.net.present(k,9999,{correction:true});
      this.net.present(k,9999,{replay:true});
      this.net.replay.delete(k);
    }
  }
  pair(x,y,except){
    const same=[],different=[];
    let overlap=0,weight=0;
    for(const f of measures){
      if(f===except||f==='lift'&&except==='mass')continue;
      const a=this.read(x,f),b=this.read(y,f);
      if(a===null||b===null)continue;
      const similarity=['size','mass'].includes(f)?Math.min(a,b)/Math.max(a,b):Number(a===b);
      overlap+=similarity;weight++;
      if(a===b)same.push(this.measure(x,f));
      else different.push(f+' ('+this.measure(x,f)+' vs '+this.measure(y,f)+')');
    }
    return {x,y,same,different,weight,score:weight?overlap/weight:0};
  }
  closest(x,property){
    return this.names.filter(n=>n!==x&&(!property||this.read(n,property)!==null))
      .map(n=>this.pair(x,n,property)).filter(p=>p.weight>=2)
      .sort((a,b)=>b.score-a.score||b.weight-a.weight)[0];
  }
  compare(x,y){
    const p=this.pair(x,y);
    if(!p.weight)return 'I need observations of both objects first.';
    return cap(x)+' and '+cap(y)+' share '+(p.same.length?p.same.join(', '):'none of the measured properties')+'. '+
      (p.different.length?'Differences include '+p.different.join(', ')+'.':'All '+p.weight+' shared measurements match so far.');
  }
  predict(x,f){
    const v=this.read(x,f);
    if(v!==null)return {source:'observed',value:v};
    if(f==='float' && this.mechanics.count){
      const r={shape:this.read(x,'shape'),mass:this.read(x,'mass'),size:this.read(x,'size')};
      if(r.mass && r.size && [6,7].includes(r.shape)){
        const rule=this.mechanics.rules()[r.shape-6];
        if(rule)return {source:'induction',value:predict(rule,r),power:rule.p};
      }
    }
    const p=this.closest(x,f);
    if(!p || p.score<.5)return null;
    return {source:'analogy',value:this.read(p.y,f),analogue:p.y,score:p.score,features:p.weight};
  }
  next(){
    // When lookalikes disagree, investigate the ambiguous property first.
    const gaps=[];
    for(const x of this.names)for(const action of experiments){
      const f=features[action].at(-1);
      if(this.read(x,f)!==null)continue;
      const prior=this.closest(x,f);
      const score=action==='look'?3:prior?1+prior.score:.5;
      gaps.push({x,action,score});
    }
    return gaps.sort((a,b)=>b.score-a.score)[0];
  }
  fetch(colour,noun){
    const c=this.visual.read(B.code('visual '+colour)),t=this.visual.read(B.code('visual '+noun));
    if(c<0||t<100)return [];
    return this.names.filter(x=>this.read(x,'colour')===c && this.read(x,'shape')===t-100);
  }
  handle(s,mind){
    const norm=s.replace(/\b(colou?r)\b/g,'colour').replace(/\b(the|a|an) /g,'').replace(/^please /,'');
    const name=w=>{
      if(!ref(w))return w;
      const focus=mind.focus.read();
      return focus.length===1?focus[0]:null;
    };
    const one=x=>this.names.includes(x);
    const show=x=>{this.selected=x;mind.bind(x);mind.lastAnswer={type:'object',x};};
    let m=/^(?:get|bring|fetch) (\w+) (\w+)$/.exec(norm);
    if(m){
      const list=this.fetch(m[1],m[2]);
      if(list.length>1)mind.pick=list;
      if(list.length!==1)return list.length?'I see more than one. Which do you mean, '+list.join(' or ')+'?':'I don’t see a matching object yet.';
      show(list[0]);return 'I selected '+cap(list[0])+' by its colour and shape.';
    }
    if(/^(what|which) (objects|things) (float|roll|sink)$/.test(norm)){
      const f=norm.split(' ').at(-1);
      const found=this.names.filter(x=>this.read(x,f==='sink'?'float':f)===(f==='sink'?0:1));
      return found.length?'I observed this for '+found.map(cap).join(', ')+'.':'I haven’t observed that yet.';
    }
    m=/^(?:compare|how (?:are|do)|what is difference between|which is heavier) (\w+) (?:with|and|or) (\w+)(?: alike| different| similar| differ)?$/.exec(norm);
    if(m&&one(m[1])&&one(m[2])){
      const [,x,y]=m;mind.bind(x,y);mind.lastAnswer={type:'comparison',x,y};
      if(norm.startsWith('which')){
        const a=this.read(x,'mass'),b=this.read(y,'mass');
        if(a===null||b===null)return 'I need to lift both objects to compare their masses.';
        return a===b?'They have equal mass.':cap(a>b?x:y)+' is heavier by '+Math.abs(a-b)+' g.';
      }
      return this.compare(x,y);
    }
    m=/^(?:what (?:is|looks) (?:most )?(?:similar to|like)|what resembles) (\w+)$/.exec(norm);
    if(m&&one(name(m[1]))){
      const x=name(m[1]),p=this.closest(x);show(x);
      return p?'The closest match is '+cap(p.y)+' across '+p.weight+' shared measurements. '+this.compare(x,p.y):'I need more overlapping measurements.';
    }
    m=/^(look at|inspect|test|lift|push|dip|weigh) (\w+)(?: in water)?$/.exec(norm);
    if(m&&one(name(m[2]))){
      const x=name(m[2]);show(x);
      const act={'look at':'look',weigh:'lift'}[m[1]]||m[1];
      for(const a of ['inspect','test'].includes(act)?experiments:[act])this.sense(x,a);
      const revised=this.last.changed;
      mind.event(revised?'Prediction error':'Sensing',m[1]+' '+x);
      return (revised?'The test changed my prediction. ':'')+this.describe(x);
    }
    m=/^(?:what is|describe|tell me about|what colour is|what shape is|how heavy is|what about) (\w+)$/.exec(norm);
    if(m&&one(name(m[1]))){
      const x=name(m[1]);show(x);
      const knowledge=mind.memory.chain(x).slice(1).concat(mind.memory.properties(x).filter(e=>!e.percept));
      return this.describe(x)+(knowledge.length?' '+mind.memory.format(knowledge):'');
    }
    m=/^(?:can|does|will|would) (\w+) (float|roll|sink)$/.exec(norm);
    const lift=/^can you lift (\w+)$/.exec(norm);
    if((m||lift)&&one(name((m||lift)[1]))){
      const x=name((m||lift)[1]),f=lift?'lift':m[2]==='sink'?'float':m[2];show(x);
      const prediction=this.predict(x,f);
      if(!prediction)return 'I need to '+({lift:'lift',roll:'push',float:'dip'})[f]+' '+x+' to find out.';
      const yes=prediction.value===(m?.[2]==='sink'?0:1);
      if(prediction.source==='induction')return 'I predict '+(yes?'yes':'no')+' from the mass and size relationship learned in the playground. I haven’t dipped it yet.';
      if(prediction.source==='analogy')return 'My guess is '+(yes?'yes':'no')+' by similarity to '+cap(prediction.analogue)+'. I haven’t tested that yet.';
      return (yes?'Yes. ':'No. ')+cap(x)+' · '+this.measure(x,f)+(f==='lift'?' at my '+this.bench.capacity+' g limit':'')+'.';
    }
    m=/^is (\w+) (\w+)$/.exec(norm);
    if(m&&one(name(m[1]))){
      const x=name(m[1]);show(x);
      const field=this.visual.read(B.code('visual '+m[2]));
      if(field>=0||m[2]==='block'){
        const value=this.measure(x,field>=0&&field<100?'colour':'shape');
        if(!value||value==='unknown')return 'I haven’t recognised that property yet.';
        return (value===m[2]?'Yes. ':'No. ')+cap(x)+' is '+value+'.';
      }
    }
    return null;
  }
}
const api={Objects,experiments,measures,key};
if(node)module.exports=api;else root.V9Objects=api;
})(globalThis);
