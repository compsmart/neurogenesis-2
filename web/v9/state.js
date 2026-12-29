// A portable data checkpoint. No executable code or native brain binary is
// accepted from a file. The live Lofi lobe starts again from its shipped image.
(function(root){
'use strict';
const Mind=typeof module==='object'?require('./mind').Mind:root.V9.Mind;
const World=typeof module==='object'?require('./island'):root.V9Island;
const fields=['clock','turn','lastInput','phase','pending','unclear','lastQuery','lastAnswer','gaps','shelf','chat',
  'log','stops','explore','autoAsk','cooldown','stats','lastEvent','pick'];
const worldFields=['steps','hunger','meals','surprises','last','trail','tour','choices','seed'];
const bodyFields=['selected','auto','history','last','stimuli','surprises','lastChange'];
function pick(instance,names){return Object.fromEntries(names.filter(k=>instance[k]!==undefined).map(k=>[k,instance[k]]));}
function encode(m){
  return JSON.stringify({version:'ng9.1',settings:pick(m,fields),
    lab:{words:[...m.lab.words],vocabulary:[...m.lab.vocabulary],state:m.lab.state,known:[...m.lab.known],
      inspect:m.lab.inspect,replay:[...m.lab.net.replay],rows:[...m.lab.net.rows]},
    focus:m.focus.slots,events:m.focus.events,asked:[...m.asked],extra:m.lang.extra,
    memory:{episodes:m.memory.episodes,cues:[...m.memory.cues],conflicts:m.memory.conflicts,
      attributes:Object.fromEntries(Object.entries(m.memory.attributes).map(([k,v])=>[k,[...v]]))},
    world:{...pick(m.world,worldFields),visited:[...m.world.visited],rng:m.world.rng.state()},
    body:{...pick(m.objects,bodyFields),mechanics:pick(m.objects.mechanics,['count','trial']),masses:m.objects.names.map(x=>m.objects.bench.items.get(x)[3]),capacity:m.objects.bench.capacity}});
}
function check(ok){if(!ok)throw Error('Invalid V9 checkpoint');}
async function restore(text,open){
  check(typeof text==='string'&&text.length<12000000);
  const data=JSON.parse(text);
  check(data?.version==='ng9.1');
  const {lab,focus,asked,settings,extra,world,body,memory}=data;
  const range=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
  const word=w=>typeof w==='string'&&/^[a-z]{1,16}$/.test(w);
  check(range(settings.clock,Number.MAX_SAFE_INTEGER)&&range(settings.turn,Number.MAX_SAFE_INTEGER));
  check(range(lab.state,35)&&range(lab.inspect,100000000)&&lab.known.every(k=>range(k,215)));
  check(lab.rows.length>=100&&lab.rows.length<=150000&&lab.rows.every(([id,c])=>range(id,99999999)&&
    [c.y,c.s].every(y=>range(y+1,100000001))&&[c.h,c.w].every(v=>Number.isFinite(v)&&v>=0&&v<=1)));
  check(lab.words.every(([k,w])=>range(k,100000000)&&word(w))&&lab.vocabulary.every(word));
  check(focus.length<=8 && focus.every(f=>word(f.name)&&f.voltage.length===12&&f.voltage.every(Number.isFinite)));
  check(settings.chat.length<=150&&settings.chat.every(r=>typeof r.text==='string'&&typeof r.who==='string'));
  check(settings.shelf.length<=256&&settings.shelf.every(q=>typeof q.line==='string'&&word(q.x)&&word(q.y)));
  check(range(settings.explore,10000)&&range(body.capacity,500)&&body.capacity>=10&&range(world.rng,4294967295));
  check(!world.seed||range(world.seed,4294967295));
  check(memory.episodes.every(e=>word(e.x)&&word(e.y)&&range(e.k,100000000)));
  check(settings.gaps.length<=32&&settings.gaps.every(q=>word(q.x)));
  const m=await open();
  check(m instanceof Mind && m.objects.names.includes(body.selected));
  for(const args of extra)check(m.lang.demonstrate(...args));
  Object.assign(m,pick(settings,fields));
  Object.assign(m.lab,{words:new Map(lab.words),vocabulary:new Set(lab.vocabulary),state:lab.state,
    known:new Set(lab.known),inspect:lab.inspect});
  m.lab.net.rows=new Map(lab.rows);m.lab.net.replay=new Set(lab.replay);
  m.focus.slots=focus;m.focus.events=data.events;m.asked=new Set(asked);
  Object.assign(m.memory,{episodes:memory.episodes,conflicts:memory.conflicts,cues:new Map(memory.cues)});
  for(const k of Object.keys(m.memory.attributes)){
    check(memory.attributes[k].every(word));
    m.memory.attributes[k]=new Set(memory.attributes[k]);
  }
  Object.assign(m.world,pick(world,worldFields));
  m.world.visited=new Set(world.visited);m.world.rng=World.rand(world.rng);
  if(world.seed)m.lab.env=World.island(world.seed);
  Object.assign(m.objects,pick(body,bodyFields));
  m.objects.bench.capacity=body.capacity;
  if(body.mechanics){
    check(range(body.mechanics.count,160)&&range(body.mechanics.trial,10000000));
    Object.assign(m.objects.mechanics,pick(body.mechanics,['count','trial']));
  }
  if(body.masses)m.objects.names.forEach((x,i)=>m.objects.changeMass(x,body.masses[i]));
  m.paused=true;
  return m;
}
const api={encode,restore};
if(typeof module==='object')module.exports=api;else root.V9State=api;
})(globalThis);
