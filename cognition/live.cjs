'use strict';
const readline=require('node:readline'), fs=require('node:fs');
const open=require('./open.cjs'),save=require('../web/v9/state');
(async()=>{
  const path=process.argv[2], mind=path&&fs.existsSync(path)?await save.restore(fs.readFileSync(path,'utf8'),open):await open();
  function flush(){
    if(!path)return;
    const temp=path+'.tmp';
    fs.writeFileSync(temp,save.encode(mind),{mode:0o600});
    fs.renameSync(temp,path);
  }
  mind.paused=false;
  const rl=readline.createInterface({input:process.stdin,output:process.stdout});
  console.log('V9 online. /pause /resume /stats /read <sentences> /save /quit');
  const interval=setInterval(()=>{
    const before=mind.chat.at(-1);
    mind.tick();
    if(mind.chat.at(-1)!==before)console.log('V9 >',mind.chat.at(-1).text);
    if(!mind.paused&&mind.clock%240===0)flush();
  },250);
  rl.on('line',line=>{
    if(line==='/quit')return rl.close();
    if(line==='/save')return path?flush():console.log('Start with a checkpoint path to save.');
    if(line==='/pause'||line==='/resume'){mind.paused=line==='/pause';return;}
    if(line==='/stats')return console.log(mind.clock,mind.stats,mind.lastEvent);
    try{
      if(line.startsWith('/read '))return console.log(mind.enqueue(line.slice(6)));
      console.log('V9 >',mind.reply(line));
    }catch(e){console.log(e.message);}
  });
  rl.on('close',()=>{clearInterval(interval);flush();});
})().catch(e=>{console.error(e.message);process.exitCode=1;});
