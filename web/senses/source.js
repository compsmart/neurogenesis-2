(function(root){
'use strict';
const B=typeof module==='object'?require('../bio8'):root.Bio;
// Feature hashing retains punctuation and shallow syntax. Source is data.
function syntax(text){
  const tokens=text.toLowerCase().match(/[\w-]+|[^\w\s]/g)||[];
  const bins=new Float32Array(256);
  for(let i=0;i<tokens.length;i++){
    const a=tokens[i];
    bins[B.code('tok '+a)%256]+=1;
    if(i)bins[B.code('pair '+tokens[i-1]+' '+a)%256]+=.7;
  }
  const size=Math.hypot(...bins)||1;
  return bins.map(v=>v/size);
}
function stats(text){
  const lines=text.split('\n').length;
  const tags=[...new Set([...text.matchAll(/<([a-z][\w-]*)\b/ig)].map(m=>m[1]))];
  const properties=[...new Set([...text.matchAll(/(?:^|[;{\n])\s*([\w-]+)\s*:/g)].map(m=>m[1]))];
  const classes=[...new Set([...text.matchAll(/\.(\w[\w-]*)\s*\{/g)].map(m=>m[1]))];
  const identifiers=[...new Set([...text.matchAll(/\b(?:class|function|def|const|let|var)\s+([\w$]+)/g)].map(m=>m[1]))];
  return [lines+' line'+(lines===1?'':'s'),tags.length?'elements '+tags.slice(0,7).join(', '):'',
    properties.length?'properties '+properties.slice(0,9).join(', '):'',
    classes.length?'selectors '+classes.slice(0,6).join(', '):'',
    identifiers.length?'names '+identifiers.slice(0,7).join(', '):''].filter(Boolean).join(' · ');
}
// A static HTML/CSS subset renders inside a rasterised SVG image. Parse in a
// detached template and rebuild from allowed elements, properties and single
// selectors. Active elements, external resources and event handlers are dropped.
function renderSource(html,styles){
  const template=document.createElement('template');
  template.innerHTML=html.slice(0,24000);
  const allowed=new Set('div span section article p header main footer h1 h2 h3 h4 strong em b i small br ul ol li button pre code blockquote'.split(' '));
  const properties=new Set(('display color background background-color border border-top border-bottom border-radius box-shadow padding padding-left padding-top padding-bottom padding-right margin margin-top margin-bottom margin-right margin-left width height max-width max-height min-width min-height font font-size font-family font-weight letter-spacing text-align text-transform line-height text-shadow align-items justify-content flex-direction flex-wrap gap opacity grid-template-columns grid-template-rows overflow box-sizing').split(' '));
  const declarations=input=>{
    const result=[];
    for(const pair of input.split(';')){
      const [k,v]=pair.split(':').map(s=>s.trim());
      if(!properties.has(k)||!v||v.length>150||!/^[a-z0-9, .%#()-]+$/i.test(v)||/url|image|var\s*\(|expression/i.test(v))continue;
      if([...v.matchAll(/([\d.]+)/g)].some(m=>parseFloat(m[1])>2000))continue;
      result.push(k+':'+v);
    }
    return result.join(';');
  };
  const xml='http://www.w3.org/1999/xhtml';
  const host=document.createElementNS(xml,'div');
  host.style.cssText='width:640px;height:360px;overflow:hidden;background:white;color:#142538;font:18px sans-serif';
  const css=document.createElementNS(xml,'style');
  host.append(css);
  const sheet=styles.slice(0,16000)+'\n'+[...template.content.querySelectorAll('style')].map(x=>x.textContent).join('\n');
  for(const match of sheet.matchAll(/([^{}]+)\{([^{}]+)\}/g)){
    const selector=match[1].trim();
    if(/^[a-zA-Z0-9.#_ ,*>-]{1,80}$/.test(selector))css.textContent+=selector+'{'+declarations(match[2])+'}';
  }
  let count=0;
  function copy(from,to,depth){
    if(depth>18)return;
    for(const child of from.childNodes){
      if(++count>240)return;
      if(child.nodeType===3){to.append(document.createTextNode(child.data));continue;}
      if(!allowed.has(child.localName))continue;
      const item=document.createElementNS(xml,child.localName);
      for(const a of ['class','id']){
        const v=child.getAttribute(a);
        if(v&&/^[a-z0-9 _-]{1,80}$/i.test(v))item.setAttribute(a,v);
      }
      item.setAttribute('style',declarations(child.getAttribute('style')||''));
      to.append(item);copy(child,item,depth+1);
    }
  }
  copy(template.content,host,0);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><foreignObject width="100%" height="100%">'+new XMLSerializer().serializeToString(host)+'</foreignObject></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
function page(data){
  if(data?.format!=='ngpage-1'||typeof data.shot!=='string'||!/^data:image\/(?:png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(data.shot)||
      !Array.isArray(data.regions)||data.regions.length>96)throw Error('Invalid page sample.');
  const regions=data.regions.map(r=>{
    if(typeof r?.tag!=='string'||!/^[a-z0-9-]{1,20}$/i.test(r.tag)||!Array.isArray(r.rect)||r.rect.length!==4||
       !r.rect.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||!r.rect[2]||!r.rect[3]||
       r.rect[0]+r.rect[2]>1.000001||r.rect[1]+r.rect[3]>1.000001)throw Error('Invalid page region.');
    const style=Object.entries(r.style||{}).slice(0,24).map(([k,v])=>String(k).slice(0,50)+': '+String(v).slice(0,120)+';').join('\n');
    return {rect:r.rect,tag:r.tag,caption:String(r.caption||'').slice(0,240),text:String(r.text||'').slice(0,4000),style};
  });
  return {regions,shot:data.shot,host:String(data.host||'').slice(0,180)};
}
const api={syntax,stats,renderSource,page};
if(typeof module==='object')module.exports=api;else root.V10Source=api;
})(globalThis);
