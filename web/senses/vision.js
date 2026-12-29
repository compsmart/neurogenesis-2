// All functions here take pixels, never a caption or identifier.
(function(root){
'use strict';
const edge=224;
function pixels(source,canvas=document.createElement('canvas')){
  canvas.width=canvas.height=edge;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#808080';ctx.fillRect(0,0,edge,edge);
  ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,edge,edge);
  return ctx.getImageData(0,0,edge,edge).data;
}
function normalise(a){
  let sum=0;
  for(const v of a)sum+=v*v;
  const scale=1/Math.sqrt(sum||1);
  for(let i=0;i<a.length;i++)a[i]*=scale;
  return a;
}
function unpack(text){
  const bin=atob(text),v=new Uint8Array(bin.length);
  for(let i=0;i<v.length;i++)v[i]=bin.charCodeAt(i);
  return v.buffer;
}
// Inference only. Normalisation is folded into weights and biases at build time.
// The ImageNet classifier is excluded.
class Lens{
  constructor(pack){
    this.layers=pack.map(({op,size,step,q,scale,bias})=>{
      const raw=new Int8Array(unpack(q)),s=new Float32Array(unpack(scale));
      return {op,size,step,bias:new Float32Array(unpack(bias)),w:Float32Array.from(raw,(v,i)=>v*s[i%size])};
    });
  }
  encode(rgba){
    let d=edge,c=3,x=new Float32Array(d*d*c);
    for(let i=0,j=0;i<rgba.length;i+=4){
      x[j++]=rgba[i]/127.5-1;x[j++]=rgba[i+1]/127.5-1;x[j++]=rgba[i+2]/127.5-1;
    }
    for(const {op,step,size:n,bias,w} of this.layers){
      const m=d/step,y=new Float32Array(m*m*n);
      if(op==='point'){
        for(let i=0,t=0;i<x.length;i+=c,t+=n){
          for(let k=0;k<c;k++){
            const v=x[i+k];if(!v)continue;
            const offset=k*n;
            for(let j=0;j<n;j++)y[t+j]+=v*w[offset+j];
          }
        }
      }else{
        const pad=step===2?0:1;
        for(let row=0;row<m;row++)for(let col=0;col<m;col++){
          const t=(row*m+col)*n;
          for(let b=0;b<3;b++)for(let a=0;a<3;a++){
            const u=row*step+b-pad,v=col*step+a-pad;
            if(u<0||u>=d||v<0||v>=d)continue;
            const f=(u*d+v)*c,off=(b*3+a)*n;
            if(op==='depth'){
              for(let j=0;j<n;j++)y[t+j]+=x[f+j]*w[off+j];
            }else{
              for(let j=0;j<n;j++){
                const s=3*off+j;
                y[t+j]+=x[f]*w[s]+x[f+1]*w[s+n]+x[f+2]*w[s+2*n];
              }
            }
          }
        }
      }
      for(let i=0;i<y.length;i+=n)for(let j=0;j<n;j++){
        const z=y[i+j]+bias[j];y[i+j]=z>0?z<6?z:6:0;
      }
      x=y;d=m;c=n;
    }
    const vector=new Float32Array(c);
    for(let i=0;i<x.length;i++)vector[i%c]+=x[i];
    return normalise(vector);
  }
}
// Independent visual path without pretrained weights. Local edge orientation,
// opponent colour, spatial contrast and coarse luminance are measured directly.
function retina(data){
  const y=new Float32Array(edge*edge),colours=new Float32Array(64),mean=[0,0,0];
  for(let i=0;i<y.length;i++){
    const r=data[4*i],g=data[4*i+1],b=data[4*i+2];
    mean[0]+=r;mean[1]+=g;mean[2]+=b;
    y[i]=(.299*r+.587*g+.114*b)/255;
    colours[(r>>6)*16+(g>>6)*4+(b>>6)]++;
  }
  const hog=new Float32Array(6*6*8),shade=new Float32Array(64);
  for(let v=2;v<edge-2;v+=2)for(let u=2;u<edge-2;u+=2){
    const i=v*edge+u;
    const dx=y[i+2]-y[i-2],dy=y[i+edge*2]-y[i-edge*2];
    const angle=(Math.floor((Math.atan2(dy,dx)+Math.PI)*8/Math.PI))%8;
    hog[8*(Math.floor(v*6/edge)*6+Math.floor(u*6/edge))+angle]+=Math.hypot(dx,dy);
    shade[Math.floor(v/28)*8+Math.floor(u/28)]+=y[i];
  }
  const avg=shade.reduce((a,v)=>a+v,0)/64;
  const visual=normalise(Float32Array.from([...normalise(hog),...normalise(colours).map(x=>x*.65),
    ...normalise(shade.map(v=>v-avg)).map(x=>x*.45)]));
  return {visual,mean:mean.map(v=>Math.round(v/y.length)),small:normalise(shade)};
}
// A direction histogram of successive foreground-centre displacements.
function motion(frames){
  const vec=new Float32Array(16);
  const centers=frames.map(r=>{
    const bg=[0,1,2].map(i=>(r[i]+r[(edge-1)*4+i]+r[r.length-4+i]+r[r.length-edge*4+i])/4);
    let s=0,a=0,b=0;
    for(let y=0;y<edge;y+=4)for(let x=0;x<edge;x+=4){
      const j=4*(edge*y+x),w=Math.max(0,Math.hypot(r[j]-bg[0],r[j+1]-bg[1],r[j+2]-bg[2])-30);
      s+=w;a+=w*x;b+=w*y;
    }
    return s?[a/s,b/s]:[edge/2,edge/2];
  });
  let change=0;
  for(let i=1;i<frames.length;i++){
    const [x,y]=centers[i],dx=x-centers[i-1][0],dy=y-centers[i-1][1];
    const dist=Math.hypot(dx,dy);
    vec[(Math.round((Math.atan2(dy,dx)+Math.PI)*8/Math.PI)+16)%16]+=dist;
    for(let j=0;j<frames[i].length;j+=16){
      for(let c=0;c<3;c++)change+=Math.abs(frames[i][j+c]-frames[i-1][j+c])/3;
    }
  }
  const dx=centers.at(-1)[0]-centers[0][0],dy=centers.at(-1)[1]-centers[0][1];
  const direction=Math.hypot(dx,dy)<10?'no clear direction':Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
  return {vector:normalise(vec),direction,change:change/((frames.length-1)*edge*edge/4*255||1)};
}
const api={pixels,retina,motion,normalise,Lens,edge};
if(typeof module==='object')module.exports=api;else root.V10Vision=api;
})(globalThis);
