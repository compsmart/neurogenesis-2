'use strict';
const B=require('../web/bio8'),{Objects}=require('../web/v9/objects');
const {specimens,predict,fit}=require('../web/v9/mechanics');
const fs=require('node:fs'),assert=require('node:assert/strict');
const o=new Objects({net:new B.Population(100000000)},require('../web/v9/gym.json'));
const rules=o.mechanics.train(),data=o.mechanics.experiences();
const mass=[6,7].map(s=>fit(data.filter(r=>r.shape===s),[0]));
function test(extra){
  const result={n:0,correct:0,mass:0,nearest:0,alwaysSink:0,floats:0,errors:[]};
  for(const item of specimens(extra?55023:81001,400,extra)){
    const x='novel';
    o.bench.items.set(x,item);
    const r={...o.bench.sample(x,'look'),...o.bench.sample(x,'lift')};
    const distance=t=>Math.abs(t.mass-r.mass)/300+Math.abs(t.size-r.size)/42;
    const near=data.filter(t=>t.shape===r.shape).sort((a,b)=>distance(a)-distance(b))[0].float;
    const full=predict(rules[r.shape-6],r),simple=predict(mass[r.shape-6],r);
    const label=o.bench.sample(x,'dip').float;
    result.n++;result.floats+=label;result.alwaysSink+=1-label;
    result.correct+=Number(full===label);result.mass+=Number(simple===label);
    result.nearest+=Number(near===label);
    if(full!==label)result.errors.push([r.shape,r.size,r.mass,full,label]);
  }
  return result;
}
const report={trainingRows:data.length,rules,within:test(false),outside:test(true)};
const f=__dirname+'/results/transfer.json';
if(process.argv.includes('--write'))fs.writeFileSync(f,JSON.stringify(report,null,2)+'\n');
else assert.deepEqual(report,JSON.parse(fs.readFileSync(f,'utf8')));
console.log(report);
