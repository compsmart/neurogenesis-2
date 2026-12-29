'use strict';
(async function(){
const $=id=>document.getElementById(id),P=V10Perception,V=V10Vision,S=V10Source,M=V10Media;
const get=async name=>{
  const r=await fetch(name+'.json');if(!r.ok)throw Error('Missing '+name);
  return r.json();
};
const data=window.V10Bundle||{pop:await get('bio8'),lobe:(await get('lobe'))[0],gym:await get('v9/gym'),
  lens:await get('senses/lens'),course:await get('senses/course'),credits:await get('senses/credits')};
const open=async()=>{
  const mind=await V9.Mind.open(data.pop,Brain,data.lobe,{gym:data.gym});
  mind.autoAsk=false;mind.objects.auto=false;
  return mind;
};
const encoder=new V.Lens(data.lens);
let mind,bank,observation,active,match,stream,page,previousMessage,reason='',currentFrame=0;
let busy=false,streamId=0;
const pretty={lens:'Image',visual:'Image',motion:'Motion',sound:'Sound',timbre:'Timbre',code:'Code'};
function session(m,course){
  mind=m;
  bank=new P.Associations(m.lab.net);
  if(course){
    for(const ex of data.course.examples)bank.train(P.unpick(ex.signature),ex.word);
    mind.lab.net.sleep();
  }
  mind.say(course?'Show me a photo or teach me a new label. I know two animal labels and four spoken commands.':'My sensory memory is empty. Show me an example and name it.','V10');
  reason='';previousMessage=null;
}
function display(){
  $('status').textContent=busy?(stream?'Processing · sharing':'Processing'):mind.paused?'Paused':'Live · local';
  $('pause').textContent=mind.paused?'Resume':'Pause';
  $('signal').textContent=bank.rows.length+' examples';
  $('mode').disabled=busy;
  const subjects=mind.focus.read();
  $('focus').textContent=subjects.length?'Focus · '+subjects.join(' / '):'';
  if(mind.chat.at(-1)===previousMessage)return;
  previousMessage=mind.chat.at(-1);
  const host=$('chat');host.replaceChildren();
  for(const row of mind.chat.slice(-45)){
    const div=document.createElement('div'),who=document.createElement('small'),p=document.createElement('p');
    div.className='msg'+(row.who==='You'?' me':'');who.textContent=row.who==='V9'?'V10':row.who;p.textContent=row.text;
    div.append(who,p);host.append(div);
  }
  host.scrollTop=host.scrollHeight;
}
function tab(id){
  if(id!=='tab'&&!$('tab').hidden)endShare();
  if(id==='page'&&page&&!busy)run(chooseRegion);
  for(const t of $('tabs').children){
    $(t.dataset.tab).hidden=t.dataset.tab!==id;t.setAttribute('aria-pressed',String(t.dataset.tab===id));
  }
}
function notice(text=''){$('notice').textContent=text;}
function picture(){
  const stage=$('stage'),frames=observation?.frames;
  stage.querySelector('canvas')?.remove();
  const canvas=frames?.length?frames[currentFrame]:observation?.audio?M.soundCanvas(observation.audio):null;
  $('empty').hidden=!!canvas;
  $('kind').hidden=!observation;$('kind').textContent=observation?.name||'';
  if(canvas)stage.prepend(canvas);
  else if(observation?.code){
    $('empty').textContent='Source text · '+observation.code.length+' characters';
  }
  $('frame').hidden=!(frames?.length>1);
  $('frame').textContent=frames?.length>1?'Frame '+(currentFrame+1)+' / '+frames.length:'';
}
function explainMatch(){
  if(!match)return 'No stored example for this signal. You can teach one.';
  if(!match.accepted)return 'Nothing close enough. I need an example of this kind.';
  const method={lens:'a frozen visual encoder',visual:'colour and local edges',code:'source tokens',motion:'a short motion trace',
    sound:'the timing of sound features',timbre:'the spectrum'}[active];
  return 'I compared '+method+' with stored examples. The closest category is '+match.noun+' with a similarity of '+match.score.toFixed(3)+
    '. '+(match.margin===null?'I only know one category here.':match.margin<.04?'The top two categories are close.':'The next category scored '+match.scores[1].score.toFixed(3)+'.');
}
function predict(kind){
  const features=observation.features;
  const present=P.channels(features).filter(k=>!['visual','lens'].includes(k)||k===bank.mode);
  active=present.includes(kind)?kind:present[0];
  $('channels').replaceChildren();
  $('describe').textContent=observation.audio&&!observation.frames?.length?'What do you hear?':'What do you see?';
  for(const k of present){
    const b=document.createElement('button');b.textContent=pretty[k];
    b.setAttribute('aria-pressed',String(k===active));b.onclick=()=>{predict(k);$('lesson').textContent='';};
    $('channels').append(b);
  }
  match=bank.predict(features,active);
  $('name').textContent=match?.accepted?match.noun[0].toUpperCase()+match.noun.slice(1):'Unfamiliar';
  $('matchLabel').textContent=pretty[active]+' · nearest category';
  $('scores').replaceChildren();
  for(const {noun,score} of match?.scores.slice(0,3)||[]){
    const row=document.createElement('div'),w=document.createElement('span'),n=document.createElement('span');
    row.className='line';w.textContent=noun;n.textContent=score.toFixed(3);row.append(w,n);
    const bar=document.createElement('div'),fill=document.createElement('i');bar.className='track';
    fill.style.width=Math.round(100*Math.max(0,Math.min(1,score)))+'%';bar.append(fill);$('scores').append(row,bar);
  }
  $('match').textContent=match?.accepted?(match.margin===null?'Only one category taught. ':match.margin<.04?'Two labels score almost equally. ':'')+
    (match.score<.999?'It could be outside the learned categories. ':'')+'Scores measure similarity.':explainMatch();
  mind.focus.bind(match?.accepted?[match.noun]:[]);mind.pending=null;mind.unclear=null;
  if(match?.accepted)mind.lab.inspect=match.cue;
  reason=explainMatch();display();
}
async function process(raw,prefer){
  await new Promise(r=>setTimeout(r,1));
  const sensed=M.features(raw,bank.mode==='lens'?encoder:null);
  observation={...raw,...sensed};
  currentFrame=0;V10Regions.refresh(raw);picture();
  $('stats').textContent=sensed.details.join(' · ');
  $('label').value='';$('lesson').textContent='';notice(raw.note||'');
  predict(prefer||(raw.name==='Source'?'code':bank.mode));
}
async function run(fn){
  if(busy){notice('Finishing the current sample.');return;}
  busy=true;notice();display();
  try{await fn();}catch(e){notice(e.message||String(e));}
  finally{busy=false;display();}
}
function train(noun){
  if(!observation)throw Error('Open a sample to teach.');
  noun=noun.trim().toLowerCase();
  if(!P.labelOK(noun))throw Error('Use one word of up to 16 letters.');
  const f=observation.features;
  const keys=['visual','lens'].includes(active)?['visual','lens']:['sound','timbre'].includes(active)?['sound','timbre']:[active];
  const input=Object.fromEntries(keys.filter(k=>f[k]).map(k=>[k,f[k]]));
  const cue=bank.train(input,noun);
  mind.lab.inspect=cue;mind.event('Encoding',pretty[active]+' paired with '+noun);
  predict(active);mind.bind(noun);
  const text='Learned “'+noun+'” for this '+pretty[active].toLowerCase()+'.';
  $('lesson').textContent=text;
  $('label').value='';
  return text;
}
function talk(s){
  const q=s.toLowerCase().trim().replace(/[?!.]+$/,'');
  if(!q)return;
  const teach=/^(?:this is|remember this as|call this|i hear) (?:an? )?([a-z]+)$/.exec(q);
  const hear=/^what (?:do|can) you hear$/.test(q),see=/^what (?:do|can) you see$/.test(q);
  if(teach||see||hear||(['why','how do you know'].includes(q)&&reason)){
    mind.say(s,'You');
    if(teach)mind.say(train(teach[1]),'V10');
    else if(hear||see){
      const kind=hear?'sound':bank.mode;
      if(!observation?.features[kind])mind.say(hear?'This sample has no decoded sound.':'There are no pixels in this sample.','V10');
      else{
        predict(kind);
        const result=match?.accepted?'The closest '+(hear?'sound':'image')+' label I know is “'+match.noun+'”.':'I don’t recognise it yet.';
        mind.say(result+(match?.accepted?' '+mind.memory.format(mind.memory.chain(match.noun)).trim():''),'V10');
      }
    }else mind.say(reason,'V10');
  }else{
    reason='';mind.reply(s);
  }
  display();
}
function mark(i){for(const [j,b] of [...$('strip').children].entries())b.setAttribute('aria-pressed',String(i===j));}
async function demo(i){
  const pic=await M.image(data.course.demos[i].src);
  mark(i);tab('media');await process({name:'Test photo '+(i+1),frames:[M.sample(pic)]});
}
async function chooseRegion(){
  const idx=+$('region').value,r=page.regions[idx],region=r||{tag:'viewport',text:'',caption:'',style:''};
  const text=r?r.text:page.regions.filter(x=>['p','li','h1','h2','h3','figcaption'].includes(x.tag)).map(x=>x.text).join('\n');
  $('selection').textContent=(page.host?page.host+' · ':'')+region.tag+(region.caption?' · Caption “'+region.caption+'”':'');
  $('markup').textContent=r?'<'+r.tag+'> '+r.text+'\n\n'+r.style:text||'No visible text regions.';
  page.reading=text;
  if(r)$('markup').textContent+='\n\nViewport (x, y, width, height)\n'+r.rect.map(x=>(100*x).toFixed(1)+'%').join(', ');
  const code=r?(['pre','code'].includes(r.tag)?r.text+'\n':'')+r.tag+' { '+r.style+' }':'';
  await process({name:'Page · '+region.tag,frames:[M.sample(page.image,region.rect)],code});
}
async function setPage(value){
  const doc=S.page(value);
  doc.image=await M.image(doc.shot);
  page=doc;
  $('review').hidden=!V10Regions.pictures(doc).length;
  tab('page');$('regions').hidden=false;
  const list=$('region');list.replaceChildren(new Option('Full viewport','-1'));
  page.regions.forEach((r,i)=>list.add(new Option((i+1)+' · '+r.tag+' · '+(r.caption||r.text||'element').slice(0,58),i)));
  await chooseRegion();
}
async function openFile(f){
  if(!f)return;
  endShare();mark(-1);
  const ext=f.name.split('.').at(-1).toLowerCase();
  if(ext==='ngpage'){
    if(f.size>16000000)throw Error('Page snapshot exceeds 16 MB.');
    await setPage(JSON.parse(await f.text()));return;
  }
  if(f.type.startsWith('text/')||['html','css','txt','js','ts','json','py','xml','java','php','md','jsx','rs','cpp','go','vue','sql','c','scss'].includes(ext)){
    if(f.size>300000)throw Error('Use a smaller source snippet.');
    tab('source');
    const code=await f.text();
    $('html').value=ext==='css'?'':code;$('css').value=ext==='css'?code:'';
    await process({name:'Source',code,frames:[]});return;
  }
  tab('media');await process(await M.readBlob(f));
}
function endShare(){
  streamId++;const old=stream;stream=null;old?.stop();
  $('stop').hidden=true;$('share').hidden=false;
}
function save(){
  const json=JSON.stringify({version:10,state:JSON.parse(V9State.encode(mind)),media:bank.save()});
  const a=document.createElement('a');a.download='neurogenesis-v10.json';a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
async function replace(file,course){
  $('archive').inert=true;endShare();
  try{
    if(file){
      if(file.size>14500000)throw Error('Checkpoint exceeds 14.5 MB.');
      const saved=JSON.parse(await file.text());
      if(saved.version!==10)throw Error('Choose a V10 checkpoint.');
      const state=await V9State.restore(JSON.stringify(saved.state),open);
      const restored=P.Associations.restore(state.lab.net,saved.media);
      mind=state;bank=restored;
    }else session(await open(),course);
    $('mode').value=bank.mode;previousMessage=null;
    $('archive').close();
    if(observation){
      const focus=mind.focus.slots,pending=mind.pending,unclear=mind.unclear;
      await process(observation,active);
      if(file){mind.focus.slots=focus;mind.pending=pending;mind.unclear=unclear;reason='';}
    }
    display();
  }catch(e){$('result').textContent=e.message;}
  finally{$('archive').inert=false;}
}
session(await open(),true);
for(const t of $('tabs').children)t.onclick=()=>tab(t.dataset.tab);
for(const [i,demoPhoto] of data.course.demos.entries()){
  const b=document.createElement('button'),img=document.createElement('img');img.src=demoPhoto.src;
  img.alt='Test photo '+(i+1);b.append(img);b.onclick=()=>run(()=>demo(i));$('strip').append(b);
}
$('credits').textContent=data.credits;
$('credits').style.whiteSpace='pre-line';
$('upload').onclick=$('loadpage').onclick=()=>$('file').click();
$('file').onchange=()=>{const file=$('file').files[0];$('file').value='';run(()=>openFile(file));};
window.addEventListener('paste',e=>{
  const file=e.clipboardData?.files[0];
  if(file){e.preventDefault();run(()=>openFile(file));}
});
for(const event of ['dragenter','dragover','dragleave','drop'])window.addEventListener(event,e=>{
  e.preventDefault();$('stage').classList.toggle('drag',event==='dragover');
  if(event==='drop')run(()=>openFile(e.dataTransfer.files[0]));
});
$('remote').onsubmit=e=>{
  e.preventDefault();const link=$('link').value;run(async()=>{
    try{const blob=await M.urlBlob(link);mark(-1);await process(await M.readBlob(blob));}
    catch{throw Error('Cannot load this link. Use a direct HTTPS media file with cross-origin access, or share the tab.');}
  });
};
V10Regions.setup(bounds=>run(async()=>{
  const original=observation.original||observation;
  const frames=observation.frames.map(c=>M.sample(c,bounds));
  await process({name:'Area',frames,original},bank.mode);
}),()=>run(()=>process(observation.original,bank.mode)));
$('review').onclick=()=>run(async()=>{
  const n=await V10Regions.review(page,(canvas,word)=>{
    const seen=M.features({frames:[canvas]},bank.mode==='lens'?encoder:null);
    bank.train(seen.features,word);
  });
  if(n){
    const text='Learned '+n+' labelled picture'+(n===1?'':'s')+' from this page.';
    mind.event('Encoding',text);mind.say(text,'V10');predict(active);notice(text);
  }
});
$('region').onchange=()=>run(chooseRegion);
$('queue').onclick=()=>{
  try{
    const result=mind.enqueue(page.reading);
    notice(result.accepted+' queued · '+result.skipped.length+' skipped.'+(mind.paused?' Resume to read.':''));
  }catch(e){notice(e.message);}
};
$('share').onclick=()=>run(async()=>{
  const token=++streamId;
  try{
    stream=await M.share(()=>{stream=null;$('stop').hidden=true;$('share').hidden=false;display();});
  }catch{
    throw Error('Sharing did not start. Select a tab in a desktop browser, or load a screenshot or .ngpage file.');
  }
  if(token!==streamId){endShare();return;}
  $('stop').hidden=false;$('share').hidden=true;mark(-1);
  try{
    do{
      notice('Sampling the shared view…');
      const raw=await stream.read();
      if(token!==streamId||!stream)return;
      await process(raw);
    }while(stream&&$('follow').checked);
  }finally{endShare();}
});
$('stop').onclick=endShare;
window.addEventListener('pagehide',endShare);
for(const id of ['render','readcode'])$(id).onclick=()=>run(async()=>{
  mark(-1);const html=$('html').value,styles=$('css').value;
  const code=html+'\n'+styles,frames=[];
  if(id==='render')frames.push(M.sample(await M.image(S.renderSource(html,styles))));
  await process({name:'Source',frames,code},'code');
});
$('mode').onchange=()=>run(async()=>{
  bank.mode=$('mode').value;if(observation)await process(observation,bank.mode);
});
$('teach').onsubmit=e=>{e.preventDefault();run(()=>{mind.say(train($('label').value),'V10');});};
$('talk').onsubmit=e=>{
  e.preventDefault();const s=$('question').value;if(!busy){$('question').value='';run(()=>talk(s));}else notice('Stop continuous sampling to discuss a sample.');
};
$('describe').onclick=()=>run(()=>talk(observation?.audio&&!observation?.frames?.length?'What do you hear?':'What do you see?'));
$('explain').onclick=()=>run(()=>talk('Why?'));
$('sleep').onclick=()=>run(()=>talk('Sleep'));
$('pause').onclick=()=>{mind.paused=!mind.paused;if(mind.paused)endShare();display();};
$('memory').onclick=()=>{
  endShare();
  $('memstats').textContent=bank.rows.length+' media examples · '+mind.memory.episodes.length+' language lessons · '+mind.clock+' cycles.';
  $('result').textContent='';$('archive').showModal();
};
$('close').onclick=()=>$('archive').close();
$('save').onclick=save;
$('load').onclick=()=>$('saved').click();
$('saved').onchange=()=>{const f=$('saved').files[0];$('saved').value='';if(f)run(()=>replace(f));};
$('new').onclick=()=>run(()=>replace(null,false));$('reset').onclick=()=>run(()=>replace(null,true));
$('work').hidden=$('pause').hidden=$('memory').hidden=false;
await run(()=>demo(0));
setInterval(()=>{
  if(!busy&&!mind.paused){mind.tick();display();}
},250);
setInterval(()=>{
  if(!mind.paused&&!V10Regions.selecting()&&observation?.frames?.length>1&&!document.hidden){
    currentFrame=(currentFrame+1)%observation.frames.length;picture();
  }
},470);
})().catch(e=>{document.getElementById('status').textContent='Could not start · '+e.message;console.error(e);});
