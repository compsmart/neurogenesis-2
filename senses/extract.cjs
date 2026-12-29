// Decode in Chromium. The encoder only sees media bytes and a modality flag.
'use strict';
const fs=require('node:fs'),{chromium}=require('playwright');
const dir='out/senses/',plan=JSON.parse(fs.readFileSync(dir+'plan.json'));
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-dev-shm-usage']});
  try{
    const p=await browser.newPage({offline:true});
    for(const asset of ['vision','sound'])await p.addScriptTag({path:'web/senses/'+asset+'.js'});
    await p.evaluate(pack=>{window.lens=new V10Vision.Lens(pack);},JSON.parse(fs.readFileSync('web/senses/lens.json')));
    const out=[];
    for(const {file,part,label,source} of plan){
      const photo=file.endsWith('.jpg');
      const preview=photo&&part==='test'&&out.filter(x=>x.preview).length<8;
      const data=await p.evaluate(async({bytes,photo,preview})=>{
        const raw=Uint8Array.from(atob(bytes),x=>x.charCodeAt(0));
        if(photo){
          const bitmap=await createImageBitmap(new Blob([raw],{type:'image/jpeg'}));
          const canvas=document.createElement('canvas');
          const pixels=V10Vision.pixels(bitmap,canvas);
          const {visual,mean}=V10Vision.retina(pixels);
          bitmap.close();
          return {visual:[...visual],mean,lens:[...lens.encode(pixels)],preview:preview?canvas.toDataURL('image/jpeg',.83):null};
        }
        const v=await V10Sound.decode(raw.buffer);
        return v?{sound:[...v.sound],timbre:[...v.timbre]}:{};
      },{bytes:fs.readFileSync(dir+file).toString('base64'),photo,preview});
      out.push({file,label,part,source,...data});
      if(out.length%20===0)console.log('Decoded',out.length);
    }
    fs.writeFileSync(dir+'observations.json',JSON.stringify(out));
    console.log(out.length,'observations');
  } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
