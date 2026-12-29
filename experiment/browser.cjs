'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    for(const width of [1280,390]){
      const page=await browser.newPage({viewport:{width,height:900}});
      const errors=[];
      page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
      page.on('request',r=>{if(!/^file:|^http:\/\/127\.0\.0\.1:/.test(r.url()))errors.push('External request')});
      const url=process.argv[2]?pathToFileURL(path.resolve(process.argv[2])).href:'http://127.0.0.1:8080/hybrid.html';
      const ready=()=>page.waitForFunction(()=>document.querySelector('#status').textContent==='Ready',null,{timeout:60000});
      const click=async id=>{await page.click('#'+id);await ready()};
      const get=id=>page.locator('#'+id).textContent();
      const last=()=>page.locator('.msg>p').last().textContent();
      await page.goto(url);await ready();
      assert.equal(await get('facts'),'144');assert.equal(await get('rules'),'3');
      await click('compare');assert.equal(await last(),'Yes, Nova is taller than Reed.');
      await page.selectOption('#policy','off');await ready();
      await click('compare');assert.equal(await last(),'I do not know yet.');
      await page.selectOption('#policy','learned');await ready();
      await click('move');assert.equal(await last(),'Mira lives in York.');
      await click('inherit');assert.match(await last(),/dog eats bones/);
      assert.equal(await page.evaluate(()=>document.body.scrollWidth),width);
      if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,'hybrid-'+width+'.png'),fullPage:true});
      await click('sleep');await click('explore');assert.match(await get('path'),/72\/72/);
      await click('shift');await click('explore');await click('save');
      const n=await get('facts');
      await page.reload();await ready();assert.equal(await get('facts'),n);
      assert.deepEqual(errors,[]);console.log('UI passed',width,n);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
