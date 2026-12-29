'use strict';
(async function(){
const $=id=>document.getElementById(id);
const data=async name=>{
  const r=await fetch(name+'.json');
  if(!r.ok) throw Error('Could not load '+name);
  return r.json();
};
const bundle=window.BioBundle;
const pop=bundle?bundle.pop:await data('bio8');
const lobe=bundle?bundle.lobe:(await data('lobe'))[0];
const lab=await Bio.Lab.open(pop,Brain,lobe);
const {places,actions}=Bio;
const fmt=n=>n.toLocaleString('en-GB');
const message=(who,text)=>{
  const row=document.createElement('div'),tag=document.createElement('small'),body=document.createElement('p');
  row.className='msg'+(who==='You'?' you':'');
  tag.textContent=who;
  body.textContent=text;
  row.append(tag,body);
  $('chat').append(row);
  $('chat').scrollTop=$('chat').scrollHeight;
};
const coords=[[60,104],[103,31],[204,26],[320,34],[354,108],[310,181],[202,188],[88,176],[204,108]];
function map(){
  const svg=$('map');
  svg.replaceChildren();
  function shape(tag,props,text='') {
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(props)) el.setAttribute(k,v);
    el.textContent=text;
    svg.append(el);
  }
  // Geographic placement is schematic. Dots indicate traveled steps only.
  shape('path',{d:'M24 84 Q88 -12 262 9 Q386 10 394 105 Q381 214 203 211 Q41 207 24 139Z',
    stroke:'#654056',fill:'#341f30','stroke-dasharray':'2 6','stroke-width':2});
  const room=lab.state%9;
  const point=s=>coords[s%9];
  const path=[];
  for(const {from,to} of lab.trace) {
    path.push(from%9,to%9);
    const [x1,y1]=point(from),[x2,y2]=point(to);
    if(x1===x2 && y1===y2)continue;
    shape('line',{x1,y1,x2,y2,stroke:'#acedd2','stroke-width':2,'stroke-dasharray':'5 4'});
  }
  for (const [i,[x,y]] of coords.entries()){
    const active=i===room;
    const border=active?'#ffdf99':path.includes(i)?'#acedd2':'#765168';
    shape('rect',{x:x-42,y:y-15,width:84,height:30,rx:15,fill:active?'#ffdf99':'#291926',stroke:border,'stroke-width':1.4});
    shape('text',{x,y:y+5,'font-size':14,'text-anchor':'middle','font-weight':500,fill:active?'#211624':'#ffe9e1'},places[i]);
  }
  $('room').textContent=' / '+places[room];
  $('start').value=room<8?room:'';
  $('inventory').textContent=['No key','Carrying key','Vault open','Meal complete'][Math.floor(lab.state/9)];
  $('route').textContent=lab.trace.length?lab.trace.map(t=>actions[t.a]).join(' → '):'No steps on this turn';
}
function render(){
  $('active').textContent=fmt(lab.net.rows.size);
  $('slow').textContent=fmt([...lab.net.rows.values()].filter(c=>c.s>=0).length);
  $('native').textContent=fmt(lab.brain.N);
  $('lessons').textContent=fmt(lab.journal.filter(t=>t!=='sleep').length);
  const {fired,n}=lab.net.predict(lab.inspect);
  $('activity').replaceChildren();
  for(let j=0;j<16;j++){
    const f=fired.find(v=>Math.floor(v.id*16/lab.net.size)===j);
    const bar=document.createElement('i');
    if(f) bar.className=f.early?'early':'late';
    bar.title=f?'Cell '+f.id+' · '+bar.className:'Resting';
    $('activity').append(bar);
  }
  $('votes').textContent=n+' votes';
  $('path').textContent='Probe '+lab.inspect+' · '+fired.length+' spikes. '+(n>=3?'A label was recalled.':'No label reached three votes.');
  map();
}
async function turn(s,forceGuided=false){
  if(!s.trim()) return;
  message('You',s);
  const native=!forceGuided && $('engine').value==='lofi';
  try{
    if(native){
      const result=Brain.finish(lab.brain.turn(s));
      message('Lofi · '+result.kind,result.text||'…');
    } else {
      const parts=s.trim().split(/[.\n]+/).map(x=>x.trim()).filter(Boolean);
      const batch=parts.length>1 && parts.every(x=>/ (is|means) /i.test(x));
      if(batch && parts.length>12) throw Error('Please teach up to 12 sentences at a time.');
      for(const line of batch?parts:[s]) message('V8',lab.reply(line));
    }
  } catch(e){message('Lab',e.message);}
  render();
}
$('form').onsubmit=e=>{e.preventDefault();const t=$('input').value;$('input').value='';turn(t);};
$('input').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('form').requestSubmit();}};
for(const button of $('examples').children)button.onclick=()=>turn(button.textContent,true);
$('sleep').onclick=()=>turn('Sleep',true);
$('ask').onclick=()=>turn('Ask me',true);
$('food').onclick=()=>turn('Find food',true);
$('mode').onchange=()=>{
  lab.net.mode=$('mode').value;
  message('Lab','V8 memory · '+$('mode').selectedOptions[0].textContent+'. Sensory spikes still fire.');
  render();
};
$('engine').onchange=()=>{
  message('Lab',$('engine').value==='lofi'?'Typed messages now go to Lofi. Sample buttons and memory controls still use V8.':'Typed messages now go to V8.');
};
$('start').add(new Option('Start at…',''));
places.slice(0,8).forEach((p,i)=>$('start').add(new Option('Start at '+p,i)));
$('start').onchange=()=>{
  if($('start').value==='')return;
  lab.state=Number($('start').value); lab.trace=[]; map();
};
$('save').onclick=()=>{
  const file=new Blob([JSON.stringify({version:8,events:lab.journal},null,2)],{type:'application/json'});
  const a=document.createElement('a');a.download='v8-lessons.json';a.href=URL.createObjectURL(file);
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const f=$('file').files[0];if(!f)return;
  try{
    if(lab.net.mode!=='both') throw Error('Restore both pathways to load lessons.');
    if(f.size>2000000) throw Error('Lesson file exceeds 2 MB.');
    const data=JSON.parse(await f.text());
    if(data.version!==8 || !Array.isArray(data.events) ||
      !data.events.every(t=>typeof t==='string' && /^(sleep|(?:an? )?[a-z]{1,16} (?:is an?|means) [a-z]{1,16})$/.test(t))) throw Error('Invalid lesson file.');
    $('work').inert=true;
    let learned=0;
    for(const [i,t] of data.events.entries()){
      $('status').textContent='Restoring '+(i+1)+' / '+data.events.length;
      if(i%4===0) await new Promise(r=>setTimeout(r,1));
      const before=lab.journal.length;
      lab.reply(t);
      if(lab.journal.length>before)learned++;
    }
    message('Lab','Replayed '+learned+' of '+data.events.length+' events.');
  }catch(e){message('Lab',e.message);}
  finally{$('file').value='';$('work').inert=false;$('status').textContent='Ready · local';render();}
};
$('work').hidden=false;$('status').textContent='Ready · local';
message('V8','I know a few class links and an island with nine places. Teach me a made-up word, then ask how it connects to something I know.');
message('Lab','Start with the sample sentences below. Repeat the noun in each question.');
render();
})().catch(e=>{document.getElementById('status').textContent='Could not start · '+e.message;console.error(e);});
