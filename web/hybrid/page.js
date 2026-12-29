'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const put=(id,s)=>{$(id).textContent=s};
  const el=(tag,s)=>{const n=document.createElement(tag);n.textContent=s||'';return n};
  const pause=()=>new Promise(resolve=>setTimeout(resolve,1));
  const status=s=>put('status',s);
  const get=async path=>{
    const r=await fetch(path);
    if(!r.ok)throw Error('Could not load '+path);
    return r.json();
  };
  function script(src){
    return new Promise((resolve,reject)=>{
      const tag=document.createElement('script');tag.src=src;
      tag.onload=resolve;tag.onerror=()=>reject(Error('Failed to load '+src));
      document.head.append(tag);
    });
  }
  let h,nav,pending,busy=true,room=0,seed=61826,world;
  const goal=()=>Number($('goal').value);
  function message(who,text,sources=[],mine=false){
    const box=el('div');box.className=mine?'msg me':'msg';
    box.append(el('small',who),el('p',text));
    if(sources?.length){
      const details=el('details'),list=el('ol');
      details.append(el('summary','Show evidence'),list);
      for(const s of sources)list.append(el('li',s));
      box.append(details);
    }
    $('messages').append(box);
    $('messages').scrollTop=$('messages').scrollHeight;
  }
  function map(){
    const path=nav.model.plan(room,goal());
    put('path','Room '+room+' · '+nav.model.coverage+'/72 doors learned. '+
      (!path?'No known route.':path.length?'Doors '+path.map(i=>NeuroHybrid.doors[i]).join(' → '):'At goal.'));
    $('travel').disabled=!path?.length;
  }
  function refresh(){
    const b=h.brain;
    nav.refresh();
    const {graph,rules}=h.reader.consolidate();
    put('cells',b.N.toLocaleString('en'));put('synapses',b.synapses().toLocaleString('en'));
    put('facts',graph.direct.size);put('rules',rules.filter(x=>x.active).length);
    $('patterns').replaceChildren();
    for(const r of rules){
      const box=el('div');box.className='pattern';
      box.append(el('span',NGGrowth.describe(r)));
      const bar=el('div');bar.className='bar';
      const fill=el('div');fill.style.width=(100*r.weight)+'%';
      if(!r.active)fill.style.background='#ffac8e';bar.append(fill);
      box.append(bar,el('b',r.active?'Active · ':'Uncertain · '),document.createTextNode((100*r.weight).toFixed(1)+'% · '+r.yes+' yes / '+r.no+' no'));
      $('patterns').append(box);
    }
    map();
  }
  async function act(fn){
    if(busy)return;
    busy=true;status('Processing…');
    try{
      await pause();await fn();refresh();status('Ready');
    }catch(e){status(e.message)}
    finally{busy=false}
  }
  function on(id,fn){$(id).onclick=()=>act(fn)}
  $('policy').onchange=()=>act(()=>{
    h.mode=$('policy').value;
    put('how',{
      learned:'The spiking readout estimates whether a pattern is reliable. Rules activate at 85%.',
      fixed:'The fixed rule requires six independent votes and an 80% smoothed majority.',
      off:'Rule induction is off. You can still recall facts and follow class relationships.'
    }[h.mode]);
    message('Control changed','Ask the same question again to test the new setting.');
  });
  function exchange(s){
    message('You',s,[],true);
    const r=h.send(s);
    message(r.route,r.text,r.sources||r.skipped);
    $('choice').hidden=true;pending=null;
  }
  function demo(lesson,q){exchange(lesson);exchange(q)}
  on('move',()=>demo('Mira lives in Boston. Mira lives in York.','Where does Mira live?'));
  on('compare',()=>demo('Nova is taller than Fern. Fern is taller than Reed.','Is Nova taller than Reed?'));
  on('inherit',()=>demo('Bella is a poodle.','What does Bella eat?'));
  $('send').onsubmit=e=>{
    e.preventDefault();if(busy)return;
    const text=$('text').value.trim();if(!text)return;
    $('text').value='';act(()=>exchange(text));
  };
  $('text').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('send').requestSubmit()}};
  on('sleep',()=>message('Sleep',h.sleep(160)+' memories replayed.'));
  on('ask',()=>{
    pending=h.question();$('choice').hidden=!pending;
    if(pending)put('prompt',pending.text);
    else message('Curiosity','I need a partly worked pattern. Try teaching “Mira is faster than Oli. Oli is faster than Ava. Mira is faster than Ava. Tom is faster than Bo. Bo is faster than Ray.” Then press Ask me.');
  });
  for(const sign of ['yes','no'])on(sign,()=>{
    if(h.verify(pending,sign==='yes'))message('Feedback','Recorded your answer as a new fact.');
    $('choice').hidden=true;pending=null;
  });
  for(let i=0;i<24;i++)$('goal').add(new Option(i,i));
  $('goal').value='17';$('goal').onchange=()=>{if(!busy)map()};
  on('explore',async()=>{
    for(let i=0;i<144;i++){
      const action=nav.select(room),next=world[room][action];
      nav.observe(room,action,next);room=next;
      if(i%6===0){status('Exploring · '+(i+1)+'/144');await pause()}
    }
    message('Exploration','Took 144 steps. Try following a route.');
  });
  on('shift',()=>{world=NeuroHybrid.layout(++seed);message('Map changed','The old predictions are still in memory. Try following a route, then explore again.')});
  on('travel',()=>{
    for(const a of nav.plan(room,goal())||[]){
      const prediction=nav.model.rows.get(room)[a],next=world[room][a];
      nav.observe(room,a,next);room=next;
      if(room!==prediction){message('Unexpected move','Updated the door and stopped in room '+room+'.');return}
    }
    message('Navigation','In room '+room+'.');
  });
  function store(op,value){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('ng-hybrid-1',1);
      req.onerror=()=>reject(Error('Browser storage unavailable'));
      req.onupgradeneeded=()=>req.result.createObjectStore('sessions');
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('sessions',op==='get'?'readonly':'readwrite');
        const s=tx.objectStore('sessions');
        const q=op==='get'?s.get('mine'):op==='put'?s.put(value,'mine'):s.delete('mine');
        tx.oncomplete=()=>{db.close();resolve(q.result)};
        tx.onabort=()=>{db.close();reject(Error('Could not save session'))};
      };
    });
  }
  on('save',async()=>{
    await store('put',{bytes:h.brain.save(),index:h.index(),room,seed});
    message('Saved','Saved this brain in this browser. Reopen the page to continue.');
  });
  $('reset').onclick=async()=>{
    if(confirm('Remove your saved session and reload the trained brain?')){
      try{await store('delete')}catch{}
      location.reload();
    }
  };
  async function boot(){
    const bundle=window.HybridBundle;
    if(!bundle){
      [window.EnglishCourse,window.EnglishWeights]=await Promise.all([get('hybrid/english/course.json'),get('hybrid/english/weights.json')]);
      for(const file of ['english/mind','growth/learner','model'])await script('hybrid/'+file+'.js');
    }
    const weights=bundle?.weights||await get('hybrid/readout.json');
    const saved=await store('get').catch(()=>null);
    if(saved){
      room=saved.room;seed=saved.seed;
      h=new NeuroHybrid.Hybrid(Brain.load(saved.bytes),weights).restore(saved.index);
    }else{
      const gz=bundle?.gz||(await get('lobe.json'))[0].gz;
      const bytes=Uint8Array.from(atob(gz),c=>c.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const b=Brain.load(new Uint8Array(await new Response(stream).arrayBuffer()));
      h=new NeuroHybrid.Hybrid(b,weights);
      if(bundle)h.restore(bundle.index);
      else for(const step of HybridCourse.train(h)){
        status('Replaying chapter '+step.chapter+' of 4…');await pause();
      }
    }
    world=NeuroHybrid.layout(seed);
    nav=new NeuroHybrid.Navigator(h);
    refresh();busy=false;$('ready').hidden=false;
    status('Ready');
    message('Hybrid',saved?'Your saved brain is back.':'I’ve studied four short lessons. Teach me a new fact or try one of the experiments below.');
  }
  boot().catch(err=>{status('Could not start. '+err.message);console.error(err)});
})();
