'use strict';
// Use CHROMIUM=/path/to/chrome with a system browser or Playwright's own Chromium.
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),fs=require('node:fs');
const target=process.argv[2] || 'out/NeuroGenesis-V8.html';
const file=!target.startsWith('http');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-dev-shm-usage']});
  try{
    const p=await browser.newPage({viewport:{width:1230,height:930},offline:file});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(file && r.url().startsWith('http')) errors.push('network request');});
    await p.goto(file?pathToFileURL(target).href:target);
    await p.waitForSelector('#work',{timeout:15000});
    const last=()=>p.locator('#chat .msg p').last().textContent();
    async function turn(s){
      await p.fill('#input',s);
      await p.press('#input','Enter');
      return last();
    }
    fs.mkdirSync('out',{recursive:true});
    await p.screenshot({path:'out/desktop.png',fullPage:true});
    assert.match(await turn('A niff is a poodle.'),/Learned/);
    assert.match(await turn('Is it an animal?'),/an it/);
    assert.match(await turn('Is a niff an animal?'),/^Yes/);
    await p.selectOption('#mode','slow');
    assert.match(await turn('What is a niff?'),/know yet/);
    await p.selectOption('#mode','both');
    await p.click('#sleep');
    await p.selectOption('#mode','slow');
    assert.match(await turn('Is a niff an animal?'),/^Yes/);
    await p.selectOption('#mode','both');
    assert.match(await turn('A niff is a tulip.'),/Updated/);
    assert.match(await turn('Is a niff a plant?'),/^Yes/);
    const dl=p.waitForEvent('download');
    await p.click('#save');
    await (await dl).saveAs('out/lessons.json');
    assert.match(await turn('Reach garden after mill.'),/mill then garden/);
    await p.click('#food');
    assert.equal(await p.textContent('#inventory'),'Meal complete');
    await p.selectOption('#mode','off');
    await p.click('#food');
    assert.match(await last(),/can’t recall/);
    await p.reload();
    await p.waitForSelector('#work');
    assert.match(await turn('What is a niff?'),/know yet/);
    await p.setInputFiles('#file','out/lessons.json');
    await p.waitForFunction(()=>document.querySelector('#chat .msg:last-child p').innerText.includes('Replayed 3 of 3'));
    assert.match(await turn('What is a niff?'),/tulip/);
    await p.setViewportSize({width:375,height:812});
    await p.click('#food');
    await p.screenshot({path:'out/mobile.png',fullPage:true});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.selectOption('#engine','lofi');
    await turn('What is a dog?');
    assert.match(await p.locator('.msg small').last().textContent(),/Lofi/);
    assert.deepEqual(errors,[]);
    console.log('Browser passed',target);
  } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
