// Browser media adapters. No active page scripts or filenames enter the encoders.
(function(root){
'use strict';
const V=root.V10Vision,A=root.V10Sound,S=root.V10Source;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function once(element,event,limit=10000){
  return new Promise((resolve,reject)=>{
    const done=()=>{clearTimeout(timer);element.removeEventListener(event,finish);element.removeEventListener('error',fail);};
    const finish=()=>{done();resolve();},fail=()=>{done();reject(Error('This browser could not decode the media.'));};
    const timer=setTimeout(fail,limit);
    element.addEventListener(event,finish,{once:true});element.addEventListener('error',fail,{once:true});
  });
}
async function image(src){
  const i=new Image();i.src=src;
  await i.decode();
  return i;
}
function sample(source,rect=[0,0,1,1]){
  const w=source.videoWidth||source.displayWidth||source.naturalWidth||source.width;
  const h=source.videoHeight||source.displayHeight||source.naturalHeight||source.height;
  const [x,y,dw,dh]=rect;
  const scale=Math.min(1,960/Math.max(w*dw,h*dh));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*dw*scale));canvas.height=Math.max(1,Math.round(h*dh*scale));
  canvas.getContext('2d').drawImage(source,x*w,y*h,dw*w,dh*h,0,0,canvas.width,canvas.height);
  return canvas;
}
function soundCanvas(info){
  const c=document.createElement('canvas');c.width=720;c.height=320;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#101e31';ctx.fillRect(0,0,720,320);
  info.curve.forEach((x,i)=>{
    ctx.fillStyle=i%3===1?'#b09dee':'#6ee4c6';
    ctx.fillRect(3+i*8,159-120*x,4,Math.max(2,x*240));
  });
  return c;
}
async function videoFrames(blob){
  const url=URL.createObjectURL(blob),v=document.createElement('video');
  v.preload='auto';v.muted=true;v.playsInline=true;
  const frames=[];
  try{
    const ready=once(v,'loadeddata',16000);
    v.src=url;await ready;
    if(!Number.isFinite(v.duration)||v.duration<=0)throw Error('Use a video with a defined duration or share a live tab.');
    for(let i=0;i<7;i++){
      const t=Math.min(12,v.duration)*(.04+.92*i/6);
      const seek=once(v,'seeked');v.currentTime=t;await seek;
      frames.push(sample(v));
    }
    return frames;
  } finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url);}
}
async function imageFrames(blob){
  if(root.ImageDecoder && ['image/gif','image/webp','image/avif'].includes(blob.type)){
    let decoder;
    try{
      decoder=new ImageDecoder({data:await blob.arrayBuffer(),type:blob.type});
      await decoder.tracks.ready;
      const n=decoder.tracks.selectedTrack.frameCount;
      if(n>1){
        const frames=[];
        for(let j=0;j<Math.min(7,n);j++){
          const {image}=await decoder.decode({frameIndex:Math.round(j*(n-1)/(Math.min(n,7)-1))});
          frames.push(sample(image));image.close();
        }
        return frames;
      }
    }catch{}finally{decoder?.close();}
  }
  const url=URL.createObjectURL(blob);
  try{return [sample(await image(url))];}finally{URL.revokeObjectURL(url);}
}
async function readBlob(blob){
  if(blob.size>100*1024*1024)throw Error('Use a clip under 100 MB or share a browser tab.');
  const type=blob.type.split(';')[0];
  if(type.startsWith('video/')){
    const frames=await videoFrames(blob);
    let audio=null;
    try{audio=await A.decode(await blob.arrayBuffer());}catch{}
    return {name:'Video',frames,audio,note:audio?'Audio track decoded.':'No decodable audio track.'};
  }
  if(type.startsWith('audio/')){
    const audio=await A.decode(await blob.arrayBuffer());
    if(!audio)throw Error('This audio has no measurable signal.');
    return {name:'Audio',audio,frames:[]};
  }
  if(type.startsWith('image/')){
    const frames=await imageFrames(blob);
    return {name:frames.length>1?'Animation':'Image',frames};
  }
  throw Error('Drop an image, audio clip, browser-playable video, source file or page snapshot.');
}
async function urlBlob(text){
  const url=new URL(text);
  if(url.protocol!=='https:'||url.username||url.password)throw Error('Use a direct HTTPS media link.');
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});
  if(!response.ok||Number(response.headers.get('content-length'))>100*1024*1024)throw Error('Link unavailable or too large.');
  return response.blob();
}
function features(raw,lens){
  const f={},details=[];
  const images=raw.frames||[];
  if(images.length){
    const pixels=images.map(frame=>V.pixels(frame));
    const middle=pixels[Math.floor(pixels.length/2)];
    const {mean,visual}=V.retina(middle);
    f.visual=visual;
    if(lens)f.lens=lens.encode(middle);
    details.push('Mean RGB '+mean.join(' / '));
    if(images.length>1){
      const movement=V.motion(pixels);
      details.push(images.length+' frames · '+movement.direction+' · '+(movement.change*100).toFixed(1)+'% change');
      if(Math.hypot(...movement.vector)>.01)f.motion=movement.vector;
    }
  }
  if(raw.audio){
    const a=raw.audio;
    f.sound=a.sound;f.timbre=a.timbre;
    details.push(a.duration.toFixed(2)+' s · '+(20*Math.log10(Math.max(a.rms,.000001))).toFixed(1)+' dBFS');
  }
  if(raw.code?.trim()){
    f.code=S.syntax(raw.code);
    details.push(S.stats(raw.code));
  }
  if(!Object.keys(f).length)throw Error('There was no signal in this sample.');
  return {features:f,details};
}
async function share(onStop){
  if(!navigator.mediaDevices?.getDisplayMedia)throw Error('Screen capture is unavailable here. Use desktop Chrome or load a page snapshot.');
  const stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:8}},audio:true});
  const v=document.createElement('video');v.srcObject=stream;v.muted=true;v.playsInline=true;
  let closed=false;
  function stop(){
    if(closed)return;
    closed=true;stream.getTracks().forEach(t=>t.stop());v.srcObject=null;onStop();
  }
  stream.getVideoTracks()[0].addEventListener('ended',stop);
  try{await v.play();}catch(e){stop();throw e;}
  return {stop,async read(){
    let rec,completion;
    if(stream.getAudioTracks().length&&root.MediaRecorder){
      try{
        rec=new MediaRecorder(new MediaStream(stream.getAudioTracks()));
        const chunks=[];
        rec.ondataavailable=e=>chunks.push(e.data);
        completion=new Promise(r=>{rec.onstop=()=>r(new Blob(chunks,{type:rec.mimeType}));});
        rec.start();
      }catch{rec=null;}
    }
    const frames=[];
    try{
      for(let j=0;j<7;j++){
        if(closed)throw Error('Sharing stopped.');
        frames.push(sample(v));await wait(320);
      }
    }finally{if(rec?.state==='recording')rec.stop();}
    let audio=null;
    if(rec&&!closed){
      try{const blob=await Promise.race([completion,wait(2000)]);if(blob)audio=await A.decode(await blob.arrayBuffer());}catch{}
    }
    if(closed)throw Error('Sharing stopped.');
    return {name:'Shared view',frames,audio,note:audio?'Includes shared audio.':'Video only. Choose a tab and enable its audio to hear it.'};
  }};
}
root.V10Media={readBlob,image,sample,urlBlob,features,share,soundCanvas};
})(globalThis);
