'use strict';
(async function(){
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en-GB');
async function load(name){
  const r=await fetch(name+'.json');
  if(!r.ok)throw Error('Could not load '+name);
  return r.json();
}
const data=window.V9Bundle||{pop:await load('bio8'),gym:await load('v9/gym'),lobe:(await load('lobe'))[0]};
const open=()=>V9.Mind.open(data.pop,Brain,data.lobe,{gym:data.gym});
let m=await open(),lastChat,loading=false;
const cap=V9Memory.cap,place=s=>Bio.places[s%9];
function projection(){
  const canvas=$('brain'),g=canvas.getContext('2d');
  const base=document.createElement('canvas');base.width=560;base.height=410;
  const ctx=base.getContext('2d'),rng=V9Island.rand(2183),points=[];
  // Top-down bilateral illustration. An activity sweep highlights samples from the last volley.
  for(const side of [-1,1]){
    const color=side<0?'112,246,216':'178,159,255';
    for(let i=0;i<620;i++){
      const t=rng()*Math.PI*2,r=Math.sqrt(rng()),y=Math.sin(t)*r;
      const taper=1+.055*Math.sin(8*t)+.03*Math.cos(13*t);
      const x=(Math.cos(t)*r+Math.sqrt(1-y*y))*95*taper;
      const point={x:280+side*(10+x+19*(1-y*y)),y:206+y*175*taper,color};
      const neighbours=points.slice(-230).filter(p=>Math.hypot(p.x-point.x,p.y-point.y)<32);
      ctx.beginPath();
      for(const p of neighbours.slice(-5)){ctx.moveTo(point.x,point.y);ctx.lineTo(p.x,p.y);}
      ctx.strokeStyle='rgba('+color+',.20)';ctx.lineWidth=1;ctx.stroke();
      ctx.fillStyle='rgba('+color+','+(.3+.6*rng())+')';
      ctx.beginPath();ctx.arc(point.x,point.y,1+2*rng(),0,7);ctx.fill();
      points.push(point);
    }
  }
  for(let j=0;j<36;j++){
    const y=105+rng()*185;
    ctx.beginPath();ctx.moveTo(228,y);ctx.quadraticCurveTo(278,y+90*(rng()-.5),335,y+45*(rng()-.5));
    ctx.strokeStyle='#a9dfff30';ctx.lineWidth=1.1;ctx.stroke();
  }
  return ()=>{
    g.clearRect(0,0,560,410);g.drawImage(base,0,0);
    if(m.paused)return;
    for(const p of m.lastPulse){
      const z=points[(p.id+17*(m.clock%19))%points.length];
      const halo=g.createRadialGradient(z.x,z.y,0,z.x,z.y,p.early?32:23);
      halo.addColorStop(0,'#ffffff');halo.addColorStop(.15,'rgba('+z.color+',.95)');
      halo.addColorStop(1,'rgba('+z.color+',0)');
      g.fillStyle=halo;g.fillRect(z.x-33,z.y-33,66,66);
    }
  };
}
const paint=projection();
function chat(){
  if(lastChat===m.chat.at(-1))return;
  lastChat=m.chat.at(-1);
  const host=$('chat');
  host.replaceChildren();
  for(const row of m.chat.slice(-45)){
    const div=document.createElement('div'),tag=document.createElement('small'),body=document.createElement('p');
    div.className='msg '+(row.who==='You'?'you':row.who==='V9'?'':'note');
    tag.textContent=row.who;body.textContent=row.text;
    div.append(tag,body);host.append(div);
  }
  host.scrollTop=host.scrollHeight;
}
function log(host,entries){
  host.replaceChildren();
  for(const [when,detail] of entries){
    const div=document.createElement('div'),time=document.createElement('small'),text=document.createElement('span');
    div.className='logrow';time.textContent=when;text.textContent=detail;
    div.append(time,text);host.append(div);
  }
}
const paints=['#ff5e68','#53dab2','#509aff','#ad7dff','#ffd16e','#b2c3dc'];
function things(){
  $('things').replaceChildren();
  for(const [name,[kind,colour,size]] of m.objects.bench.items){
    const button=document.createElement('button'),holder=document.createElement('span');
    holder.className='thing';
    if(kind===5) holder.innerHTML='<svg width="32" height="32" viewBox="0 0 32 32"><g stroke="#ffda7a" fill="none" stroke-width="4.4"><circle cx="21" cy="10" r="7"/><path d="M16 15L4 27L7 30M9 22L13 26"/></g></svg>';
    else {
      const obj=document.createElement('i');obj.className=kind===6?'ball':'block';
      obj.style.width=obj.style.height=size*.5+'px';obj.style.setProperty('--paint',paints[colour]);
      holder.append(obj);
    }
    button.append(holder,cap(name));button.dataset.name=name;
    button.onclick=()=>{m.objects.selected=name;$('applied').textContent='';render();};
    $('things').append(button);
  }
}
function render(){
  $('pause').textContent=m.paused?'Resume':'Ⅱ Pause';
  $('status').textContent=m.paused?'Paused':'Live · local';
  $('phase').textContent=m.paused?'Paused':m.phase;
  $('event').textContent=m.lastEvent;
  $('cycles').textContent=fmt(m.clock);
  $('cells').textContent=fmt(m.lab.net.rows.size+m.objects.visual.rows.size);
  $('spikes').textContent=fmt(m.focus.events);
  $('focus').textContent=m.focus.read().length?'Focus · '+m.focus.read().join(' / '):'No active topic';
  $('response').textContent=m.pending?'Waiting for a definition of '+m.pending.x+'. A short answer works.':
     m.unclear?'Choose one subject to continue.':m.memory.episodes.length+' lessons · '+m.gaps.length+' open questions · '+m.stats.solved+' revisited';
  const latest=m.objects.history.at(-1);
  $('reading').textContent=latest?
    cap(latest.x)+' · '+latest.action+' → '+Object.keys(latest.sample).map(k=>m.objects.measure(latest.x,k)||'retest needed').join(' · ')+(latest.changed?' · prediction revised':''):
    'Waiting for sensory input…';
  $('samples').textContent=m.objects.describe(m.objects.selected);
  for(const button of $('things').children)button.setAttribute('aria-pressed',String(button.dataset.name===m.objects.selected));
  $('strength').textContent=m.objects.bench.capacity+' g';
  $('auto').checked=m.objects.auto;$('curious').checked=m.autoAsk;
  $('room').textContent=cap(place(m.lab.state))+' · '+['no key','carrying key','vault open','fed'][Math.floor(m.lab.state/9)];
  $('meals').textContent=m.world.meals+' meals';
  $('journey').textContent=m.world.last.map(e=>Bio.actions[e.a]).join(' → ')||'Ready to explore';
  $('explore').textContent=m.explore?'Stop · '+m.explore+' left':'Explore';
  $('pending').textContent=m.shelf.length+' waiting · '+m.stats.read+' read';
  $('counts').textContent=fmt(m.lab.brain.N)+' Lofi cells · '+fmt(m.stats.pulses)+' sensory spikes · '+fmt(m.stats.replayed)+' replayed cues · '+m.objects.surprises+' unexpected outcomes';
  if(!$('activity').hidden)log($('events'),m.log.slice(-20).reverse().map(e=>['t '+e.clock,e.activity+' · '+e.detail]));
  chat();paint();
}
function talk(text){
  try{m.reply(text);}
  catch(e){m.say(e.message,'Lab');}
  render();
}
function tab(id){
  for(const t of $('tabs').children){
    $(t.dataset.panel).hidden=t.dataset.panel!==id;
    t.setAttribute('aria-pressed',String(id===t.dataset.panel));
  }
  render();
}
for(const t of $('tabs').children)t.onclick=()=>tab(t.dataset.panel);
for(const b of $('actions').children)b.onclick=()=>talk(b.textContent+' '+m.objects.selected);
for(const b of $('demos').children)b.onclick=()=>talk(b.textContent);
$('compose').onsubmit=e=>{e.preventDefault();const s=$('prompt').value;$('prompt').value='';talk(s);};
$('prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('compose').requestSubmit();}};
$('ask').onclick=()=>talk('Ask me');
$('sleep').onclick=()=>talk('Sleep');
$('pause').onclick=()=>{m.paused=!m.paused;render();};
$('auto').onchange=()=>{m.objects.auto=$('auto').checked;};
$('curious').onchange=()=>{m.autoAsk=$('curious').checked;};
$('course').onclick=()=>{
  const rules=m.objects.mechanics.train();
  $('law').textContent=rules.map((r,i)=>(i?'Blocks':'Balls')+' · mass ÷ size^'+r.p+' matched '+r.correct+' of '+r.n+' trials.').join(' ');
  m.event('Training','160 sampled objects · two fitted relationships');render();
};
$('probe').onclick=()=>{
  const t=m.objects.mechanics.tryOne(),v=n=>n===null?'unknown':n?'floats':'sinks';
  const message=cap(t.shape)+' · '+t.size+' mm · '+t.mass+' g. Prediction — '+v(t.guess)+'. Test — '+v(t.float)+'.';
  $('law').textContent=message;m.event('Test',message);render();
};
$('applyMass').onclick=()=>{
  try{
    const x=m.objects.selected;
    m.objects.changeMass(x,Number($('mass').value));
    $('applied').textContent='Changed '+cap(x)+'. Lift and dip it to update both observations.';
  }catch(e){$('applied').textContent=e.message;}
};
$('power').oninput=()=>{$('strength').textContent=$('power').value+' g';};
$('power').onchange=()=>{m.objects.setCapacity(+$('power').value);m.event('Body','Lift limit changed. Test the object again.');render();};
$('explore').onclick=()=>{if(!m.explore)m.paused=false;talk(m.explore?'Stop exploring':'Explore');};
$('remap').onclick=()=>{
  m.world.relocate((m.world.seed||7250)+1);m.stops=[0];m.explore=0;
  m.event('Island','New layout · previous memories retained');render();
};
$('book').value=V9.readings;
$('read').onclick=()=>{
  try{
    const r=m.enqueue($('book').value);
    $('accepted').textContent=r.accepted+' queued.'+(r.skipped.length?' Skipped '+r.skipped.join(' · '):'')+(m.paused?' Resume to read.':'');
  }catch(e){$('accepted').textContent=e.message;}
  render();
};
$('pattern').onclick=()=>{
  const t=$('phrase').value;
  $('trained').textContent=m.lang.demonstrate(t,'check','dax','dog')?'Learned. Try “'+t.replace(/dax/i,'robin').replace(/dog/i,'animal')+'”':'Use both example nouns in a new wording.';
  render();
};
$('teach').onclick=()=>{
  for(const s of ['A bird has wings.','A wisp is a robin.','Does it have wings?'])talk(s);
};
$('twins').onclick=()=>{
  tab('objects');
  for(const s of ['Inspect Nova','Inspect Luna','Compare Nova and Luna'])talk(s);
};
$('learn').onclick=()=>{
  tab('study');m.paused=false;
  const name=['vorla','kippo','jex','zuno','lemp','tiv'].find(w=>!m.memory.lookup('class',w));
  if(!name){m.say('Add another example in the reading queue.','Lab');return render();}
  talk('Can a '+name+' glide?');
  $('book').value='A glider can glide. A '+name+' is a glider.';
  $('read').click();
};
$('save').onclick=()=>{
  $('record').textContent=m.memory.episodes.length+' lessons · '+m.memory.conflicts.length+' conflicting readings held back';
  log($('episodes'),[...m.memory.episodes].reverse().map(e=>[e.origin==='reading'?'t '+e.clock:'Turn '+e.turn,V9Memory.phrase(e.kind,e.x,e.y,e.negative)]));
  $('archive').showModal();
};
$('close').onclick=()=>$('archive').close();
$('download').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([V9State.encode(m)],{type:'application/json'}));
  a.download='neurogenesis-v9.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const f=$('file').files[0];if(!f)return;
  const old=m;
  loading=true;$('load').disabled=true;
  try{
    if(f.size>12000000)throw Error('Checkpoint exceeds 12 MB.');
    $('record').textContent='Restoring…';
    m=await V9State.restore(await f.text(),open);
    lastChat=null;$('power').value=m.objects.bench.capacity;render();
    $('archive').close();requestAnimationFrame(()=>{$('chat').scrollTop=$('chat').scrollHeight;});
  }catch(e){m=old;$('record').textContent=e.message;render();}
  finally{loading=false;$('load').disabled=false;$('file').value='';}
};
things();$('power').value=m.objects.bench.capacity;
m.say('I can test objects, learn from your words and connect the two. Nova and Luna look alike. Will they both float?');
m.say('Try an experiment below, or tell me about something new.','Lab');
$('lab').hidden=$('pause').hidden=$('save').hidden=false;
render();
setInterval(()=>{
  if(loading||m.paused)return;
  try{m.tick();render();}
  catch(e){m.paused=true;m.say(e.message,'Lab');render();}
},250);
})().catch(e=>{document.getElementById('status').textContent='Could not start · '+e.message;console.error(e);});
