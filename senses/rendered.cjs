// Secondary check on the same held-out photos after real browser rendering.
// The browser collects the regions before taking a JPEG, just like Page Sample.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const B=require('../web/bio8'),P=require('../web/senses/perception');
const visibleRegions=require('./extension/regions');
const dir='out/senses/';
const course=require('../web/senses/course.json');
const tests=JSON.parse(fs.readFileSync(dir+'plan.json')).filter(t=>t.part==='test'&&t.file.endsWith('.jpg'));
const training=new Set(require('./results/media.json').training.map(row=>row[0]));
assert.ok(tests.length===80&&tests.every(t=>!training.has(t.file)));
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-dev-shm-usage']});
  try{
    const net=await B.Population.restore(require('../web/bio8.json')),bank=new P.Associations(net);
    for(const row of course.examples)bank.train(P.unpick(row.signature),row.word);
    net.sleep();
    const ctx=await browser.newContext({offline:true,viewport:{width:1050,height:447}});
    const page=await ctx.newPage(),lab=await ctx.newPage();
    for(const asset of ['vision','media'])await lab.addScriptTag({path:'web/senses/'+asset+'.js'});
    await lab.evaluate(weights=>{window.encoder=new V10Vision.Lens(weights);},require('../web/senses/lens.json'));
    const output={browser:browser.version(),total:tests.length,correct:{lens:0,visual:0},trials:[]};
    for(let i=0;i<tests.length;i+=10){
      const group=tests.slice(i,i+10);
      const html=group.map(t=>'<figure><img alt="'+(t.label==='cat'?'dog':'cat')+'" src="data:image/jpeg;base64,'+
        fs.readFileSync(dir+t.file).toString('base64')+'"></figure>').join('');
      await page.setContent('<style>body{display:grid;grid-template-columns:repeat(5,1fr);background:#243445}figure{margin:8px}img{display:block;width:186px;height:195px;object-fit:cover;border-radius:12px}</style>'+html);
      await page.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
      const {regions}=await page.evaluate(visibleRegions);
      assert.equal(regions.length,10);
      for(const [j,r] of regions.entries())assert.notEqual(r.caption,group[j].label);
      const shot='data:image/jpeg;base64,'+(await page.screenshot({type:'jpeg',quality:90})).toString('base64');
      // Only the screenshot and normalised bounding boxes cross to the encoder.
      const vectors=await lab.evaluate(async({shot,rects})=>{
        const image=await V10Media.image(shot);
        return rects.map(rect=>{
          const {features:f}=V10Media.features({frames:[V10Media.sample(image,rect)]},window.encoder);
          return {lens:[...f.lens],visual:[...f.visual]};
        });
      },{shot,rects:regions.map(r=>r.rect)});
      vectors.forEach((features,j)=>{
        const row={source:group[j].source,actual:group[j].label,caption:regions[j].caption};
        for(const kind of ['lens','visual']){
          const prediction=bank.predict(features,kind);
          row[kind]=prediction?.accepted?prediction.noun:null;
          if(row[kind]===row.actual)output.correct[kind]++;
        }
        output.trials.push(row);
      });
      console.log(i+10,output.correct);
    }
    const path='senses/results/rendered.json';
    if(process.argv.includes('--write'))fs.writeFileSync(path,JSON.stringify(output,null,2)+'\n');
    else assert.deepEqual(output.trials,JSON.parse(fs.readFileSync(path)).trials);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
