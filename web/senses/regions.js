'use strict';
// Coordinates live in the displayed pixels. A selection applies to the same
// rectangle on every frame, even if the preview was paused on another frame.
window.V10Regions=(()=>{
  const $=id=>document.getElementById(id),stage=$('stage');
  let selecting=false,start,box;
  const point=e=>[Math.min(1,Math.max(0,(e.clientX-box.left)/box.width)),
                  Math.min(1,Math.max(0,(e.clientY-box.top)/box.height))];
  const area=([x,y])=>[Math.min(x,start[0]),Math.min(y,start[1]),Math.abs(x-start[0]),Math.abs(y-start[1])];
  function select(on){
    selecting=on;start=null;$('outline').hidden=true;
    stage.classList.toggle('choosing',on);
    $('crop').textContent=on?'Cancel':'Select area';
    $('crophelp').textContent=on?'Drag across the picture':'Focus on one object';
  }
  function setup(crop,reset){
    $('crop').onclick=()=>select(!selecting);
    $('full').onclick=()=>{select(false);reset();};
    stage.onpointerdown=e=>{
      if(!selecting||!e.isPrimary||e.button!==0||e.target.tagName!=='CANVAS')return;
      box=e.target.getBoundingClientRect();start=point(e);stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove=e=>{
      if(!start||!e.isPrimary)return;
      const [x,y,w,h]=area(point(e)),view=stage.getBoundingClientRect();
      Object.assign($('outline').style,{left:(box.left-view.left+x*box.width-1)+'px',
        top:(box.top-view.top+y*box.height-1)+'px',width:w*box.width+'px',height:h*box.height+'px'});
      $('outline').hidden=false;
    };
    stage.onpointerup=e=>{
      if(!start||!e.isPrimary)return;
      const bounds=area(point(e));select(false);
      if(bounds[2]*box.width>=8&&bounds[3]*box.height>=8)crop(bounds);
    };
    stage.onpointercancel=()=>select(false);
    window.addEventListener('keydown',e=>{if(e.key==='Escape')select(false);});
  }
  function refresh(raw){
    select(false);
    $('cropbar').hidden=!raw.frames?.length;
    $('full').hidden=!raw.original;
  }
  const pictures=page=>page.regions.filter(r=>['img','svg','canvas','video'].includes(r.tag));
  function review(page,teach){
    const rows=$('examples');rows.replaceChildren();
    const labels=pictures(page).map((r,i)=>{
      const canvas=V10Media.sample(page.image,r.rect);
      const row=document.createElement('div'),caption=document.createElement('span'),label=document.createElement('input');
      caption.textContent=r.caption||'No caption';
      label.type='text';label.placeholder='Skip';label.maxLength=16;
      label.setAttribute('aria-label','Label for picture '+(i+1));
      const proposal=r.caption.trim().toLowerCase().replace(/^(an?|the) /,'').replace(/[.!]$/,'');
      if(V10Perception.labelOK(proposal))label.value=proposal;
      row.append(canvas,caption,label);rows.append(row);
      return {canvas,label};
    });
    $('reviewResult').textContent='';
    $('cancelReview').onclick=()=>$('gallery').close();
    $('learnPage').onclick=async()=>{
      const selected=labels.map(({canvas,label})=>({canvas,word:label.value.trim().toLowerCase()})).filter(t=>t.word);
      if(!selected.length||selected.some(t=>!V10Perception.labelOK(t.word))){
        $('reviewResult').textContent='Enter one word per picture, up to 16 letters. Leave the rest empty.';return;
      }
      const dialog=$('gallery');
      const block=e=>e.preventDefault();
      dialog.addEventListener('cancel',block);dialog.inert=true;
      let n=0;
      try{
        for(const t of selected){
          $('reviewResult').textContent='Learning '+(n+1)+' of '+selected.length+'…';
          await new Promise(resolve=>setTimeout(resolve,5));
          teach(t.canvas,t.word);n++;
        }
        dialog.close(String(n));
      }catch(e){$('reviewResult').textContent=n+' learned. '+e.message;}
      finally{dialog.removeEventListener('cancel',block);dialog.inert=false;}
    };
    return new Promise(resolve=>{
      $('gallery').addEventListener('close',()=>{
        rows.replaceChildren();$('learnPage').onclick=null;
        resolve(Number($('gallery').returnValue)||0);
      },{once:true});
      $('gallery').returnValue='';$('gallery').showModal();
    });
  }
  return {setup,refresh,pictures,review,selecting:()=>selecting};
})();
