'use strict';
// The checkpoint can be reproduced in the browser, without downloading another brain.
const HybridCourse=(()=>{
  function examples(){
    const chapters=[[],[],[],[]];
    for(let i=0;i<12;i++){
      chapters[0].push('Ari'+i+' is taller than Ben'+i+'. Ben'+i+' is taller than Jo'+i+'. Ari'+i+' is taller than Jo'+i+'.');
      chapters[1].push('Lia'+i+' owns Box'+i+'. Box'+i+' contains Pen'+i+'. Lia'+i+' holds Pen'+i+'.');
      chapters[2].push('Ted'+i+' watches Kat'+i+'. Kat'+i+' chases Ed'+i+'. Ted'+i+' does not trust Ed'+i+'.');
      chapters[3].push('Ray'+i+' follows Sky'+i+'. Sky'+i+' likes Hal'+i+'. Ray'+i+(i%2?' likes ':' does not like ')+'Hal'+i+'.');
    }
    return chapters;
  }
  function* train(h){
    for(const [i,chapter] of examples().entries()){
      for(const line of chapter){
        const r=h.read(line);
        if(r.skipped.length||r.accepted.length!==3)throw Error('Could not learn '+line);
        yield {chapter:i+1,episodes:h.episode};
      }
      yield {chapter:i+1,replays:h.sleep(100)};
    }
  }
  return {examples,train};
})();
if(typeof module!=='undefined')module.exports=HybridCourse;
