// Runs in the active document once at the user's request. Do not include
// scripts, form values, cookies, storage, page source, full URLs or network data.
function visibleRegions(){
  const width=innerWidth,height=innerHeight;
  function visible(el){
    const r=el.getBoundingClientRect(),style=getComputedStyle(el);
    return r.width>8 && r.height>8 && r.right>0 && r.bottom>0 &&
      r.x<width && r.y<height && style.visibility==='visible' && +style.opacity>0;
  }
  if([...document.querySelectorAll('input[type=password]')].some(visible))throw Error('Choose a public page without a login form.');
  const candidates=document.querySelectorAll('img,video,canvas,svg,audio,pre,code,h1,h2,h3,figcaption,p,button,blockquote,li,article');
  const regions=[];
  for(const el of candidates){
    if(el.closest('form,[contenteditable],[aria-hidden="true"]')||!visible(el))continue;
    const box=el.getBoundingClientRect();
    const [left,top,right,bottom]=[Math.max(0,box.left),Math.max(0,box.top),Math.min(width,box.right),Math.min(height,box.bottom)];
    const css=getComputedStyle(el);
    const tag=el.localName;
    const style={};
    for(const prop of ['display','color','background-color','font-size','font-weight','font-family','text-align','padding','border-radius','border-width','object-fit','opacity','position']){
      style[prop]=css.getPropertyValue(prop).slice(0,110);
    }
    const caption=(el.getAttribute('alt')||el.closest('figure')?.querySelector('figcaption')?.innerText||el.getAttribute('aria-label')||'').trim().slice(0,240);
    const text=(el.innerText||'').trim().slice(0,tag==='pre'||tag==='code'?4000:500);
    regions.push({tag,rect:[left/width,top/height,(right-left)/width,(bottom-top)/height],text,caption,style});
    if(regions.length===96)break;
  }
  return {format:'ngpage-1',width,height,host:location.hostname.slice(0,180),regions};
}
if(typeof module==='object')module.exports=visibleRegions;
