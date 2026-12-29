'use strict';
// Same drive, membrane leak, soft reset, polarity symmetrisation and softmax as train.py.
const HybridGate=(()=>{
  const linear=(x,W,b)=>W.map((row,i)=>row.reduce((sum,w,j)=>sum+w*x[j],b[i]));
  function forward(w,a,b){
    const inputs=[a/(a+b),b/(a+b),a/(a+2),b/(b+2)];
    const spikes=linear(inputs,w['input.weight'],w['input.bias']).map(drive=>{
      let v=0,n=0;
      for(let i=0;i<8;i++){
        v=.75*v+drive;
        if(v>=1){n++;v--}
      }
      return n/8;
    });
    return linear(spikes,w['output.weight'],w['output.bias']);
  }
  function score(w,a,b){
    if(a+b===0)return [0,0,1];
    // Keep count inputs in the training range, preserving the vote ratio.
    const scale=Math.min(1,24/(a+b));
    const l=forward(w,a*scale,b*scale),r=forward(w,b*scale,a*scale);
    const z=l.map((x,i)=>Math.exp(.5*(x+r[[1,0,2][i]])));
    const sum=z[0]+z[1]+z[2];
    return z.map(x=>x/sum);
  }
  function apply(w,r){
    const [no,yes,noise]=score(w,r.yes,r.no);
    return {...r,weight:Math.max(no,yes),positive:yes>no,active:Math.max(no,yes)>=.85,noise};
  }
  return {score,apply};
})();
if(typeof module!=='undefined')module.exports=HybridGate;
