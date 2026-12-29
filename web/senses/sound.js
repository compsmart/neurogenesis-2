// Mono 16 kHz input, short-time log mel energies and cosine coefficients.
// Retain the order of acoustic events so similar spectra need not sound alike.
(function(root){
'use strict';
const N=512,RATE=16000, BANDS=28, D=14, STEPS=20;
const norm=a=>{
  let s=0;for(const v of a)s+=v*v;
  s=Math.sqrt(s)||1;return a.map(x=>x/s);
};
function fft(x) {
  const y=new Float32Array(N);
  for(let i=1,j=0;i<N;i++){
    let bit=N>>1;
    for(;j&bit;bit>>=1)j^=bit;
    j^=bit;
    if(i<j){const t=x[i];x[i]=x[j];x[j]=t;}
  }
  for(let length=2;length<=N;length*=2){
    const a=Math.cos(-2*Math.PI/length),b=Math.sin(-2*Math.PI/length);
    for(let i=0;i<N;i+=length){
      let c=1,s=0;
      for(let j=i;j<i+length/2;j++){
        const k=j+length/2,tx=c*x[k]-s*y[k],ty=c*y[k]+s*x[k];
        x[k]=x[j]-tx;y[k]=y[j]-ty;x[j]+=tx;y[j]+=ty;
        const nc=c*a-s*b;s=c*b+s*a;c=nc;
      }
    }
  }
  for(let i=0;i<=N/2;i++)x[i]=x[i]*x[i]+y[i]*y[i];
}
const anchors=Array.from({length:BANDS+2},(_,i)=>700*((1+7600/700)**(i/(BANDS+1))-1)*N/RATE);
const windowing=Float32Array.from({length:400},(_,j)=>.54-.46*Math.cos(2*Math.PI*j/399));
function describe(samples){
  const length=Math.min(RATE*12,samples.length);
  const a=samples.subarray(0,length),curve=[],rows=[],hist=new Float32Array(BANDS);
  const power=[];
  let max=0,energy=0;
  for(let t=0;t+400<=length;t+=160){
    const wave=new Float32Array(N);
    let e=0;
    for(let j=0;j<400;j++){
      const v=a[t+j];e+=v*v;
      wave[j]=(v-.96*(a[t+j-1]||0))*windowing[j];
    }
    max=Math.max(max,e);energy+=e;power.push(e);
    fft(wave);
    const band=new Float32Array(BANDS);
    for(let k=0;k<BANDS;k++){
      const l=anchors[k],m=anchors[k+1],h=anchors[k+2];
      let sum=0;
      for(let i=Math.ceil(l);i<h;i++)sum+=wave[i]*(i<m?(i-l)/(m-l):(h-i)/(h-m));
      band[k]=Math.log(1e-8+sum);
      hist[k]+=Math.sqrt(sum);
    }
    rows.push(band);
  }
  if(max<1e-6||rows.length<3)return null;
  let first=0,last=power.length-1;
  while(power[first]<max*.012)first++;
  while(power[last]<max*.012)last--;
  first=Math.max(first-4,0);last=Math.min(last+4,rows.length-1);
  const coeff=[];
  for(let t=0;t<STEPS;t++){
    const at=first+(last-first)*t/(STEPS-1);
    const radius=Math.max(2,Math.ceil((last-first)/STEPS*.7));
    const frame=new Float32Array(D);
    for(let k=0;k<BANDS;k++){
      let g=0,h=0;
      for(let i=Math.max(first,Math.floor(at)-radius);i<=Math.min(last,Math.ceil(at)+radius);i++){
        const gain=Math.max(0,1-Math.abs(at-i)/(radius+1));
        g+=gain;h+=gain*rows[i][k];
      }
      for(let i=0;i<D;i++)frame[i]+=h/g*Math.cos((k+.5)*(i+1)*Math.PI/BANDS);
    }
    coeff.push(frame);
  }
  const center=new Float32Array(D);
  for(const a of coeff)for(let i=0;i<D;i++)center[i]+=a[i]/STEPS;
  const features=[];
  for(const a of coeff){
    const v=norm(a.map((v,i)=>(v-.75*center[i])*Math.sqrt(i+1)));
    features.push(...v);
  }
  for(let k=0;k<90;k++){
    const part=power.slice(Math.floor(k*power.length/90),Math.ceil((k+1)*power.length/90));
    curve.push(Math.sqrt(Math.max(0,...part)/max));
  }
  return {sound:Float32Array.from(features),timbre:norm(hist),curve,
    duration:length/RATE,rms:Math.sqrt(energy/(rows.length*400))};
}
async function decode(buffer){
  const ctx=new OfflineAudioContext(1,1,RATE);
  const signal=await ctx.decodeAudioData(buffer);
  const n=Math.min(signal.length,12*RATE),mono=new Float32Array(n);
  for(let i=0;i<signal.numberOfChannels;i++){
    const data=signal.getChannelData(i);
    for(let k=0;k<n;k++)mono[k]+=data[k]/signal.numberOfChannels;
  }
  return describe(mono);
}
function similarity(a,b){
  // Constrained dynamic time warping with a two-frame alignment window.
  let prior=new Float32Array(STEPS+1).fill(1e6);prior[0]=0;
  for(let i=1;i<=STEPS;i++){
    const next=new Float32Array(STEPS+1).fill(1e6);
    for(let j=Math.max(1,i-2);j<=Math.min(STEPS,i+2);j++){
      let dot=0;
      for(let k=0;k<D;k++)dot+=a[(i-1)*D+k]*b[(j-1)*D+k];
      next[j]=1-dot+Math.min(prior[j-1],prior[j]+.035,next[j-1]+.035);
    }
    prior=next;
  }
  return 1-prior[STEPS]/STEPS;
}
const api={decode,describe,similarity};
if(typeof module==='object')module.exports=api;else root.V10Sound=api;
})(globalThis);
