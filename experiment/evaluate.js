'use strict';
// Each condition starts from a fresh copy. The unmodified network also gets
// every scored premise. Model selection never sees these questions.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {engine,trained}=require('../scripts/load'),{Brain,School}=engine(),go=Brain.finish;
const {Hybrid,Navigator,layout}=require('../web/hybrid/model');
const {study,load,digest}=require('./checkpoint');
const goText=(b,s)=>go(b.turn(s)).text;

function challenges(n){
  const cases=[];
  const add=(group,facts,q,expected)=>cases.push({group,facts,q,expected});
  for(let i=20;i<20+n;i++){
    const x='Nova'+i,y='Fern'+i,z='Reed'+i;
    add('comparison',[x+' is taller than '+y,y+' is taller than '+z],'Is '+x+' taller than '+z+'?','Yes, '+x+' is taller than '+z+'.');
    add('positive',['Mia'+i+' owns Kit'+i,'Kit'+i+' contains Ring'+i],'Does Mia'+i+' hold Ring'+i+'?','Yes, Mia'+i+' holds Ring'+i+'.');
    add('negative',['Pia'+i+' watches Rob'+i,'Rob'+i+' chases Lou'+i],'Does Pia'+i+' trust Lou'+i+'?','No, Pia'+i+' does not trust Lou'+i+'.');
    add('unreliable',['Noa'+i+' follows Jay'+i,'Jay'+i+' likes Bo'+i],'Does Noa'+i+' like Bo'+i+'?',null);
    add('latest',['Luca'+i+' lives in Porto','Luca'+i+' lives in York'],'Where does Luca'+i+' live?','Luca'+i+' lives in York.');
    add('missing',['Nina'+i+' lives in Berlin'],'What does Nina'+i+' eat?',null);
    add('class',['Dora'+i+' is a poodle'],'What does Dora'+i+' eat?','the dog eats bones');
  }
  return cases;
}
const norm=s=>s.toLowerCase().replace(/[.,!?]/g,'').trim();
function grade(c,answer,summary){
  const r=summary[c.group]??={correct:0,wrong:0,abstain:0};
  const none=/^i do not know/i.test(answer)||!answer;
  if(c.expected===null)r[none?'correct':'wrong']++;
  else if(none)r.abstain++;
  else {
    // A correct yes/no requires the conclusion. An irrelevant yes gets no credit.
    const clean=norm(answer),expect=norm(c.expected);
    const ok=c.group==='class'?clean.endsWith(expect):clean===expect||
      (/^(yes|no) /.test(expect)&&clean.startsWith(expect.split(' ')[0]+' ')&&clean.endsWith(expect.split(' ').slice(1).join(' ')));
    r[ok?'correct':'wrong']++;
  }
}
function probe(h,cases,raw=false,lesion=false){
  const b=h.brain,rows=[],scores={};
  for(const c of cases)for(const fact of c.facts){
    if(raw)goText(b,fact+'.');else assert.ok(h.teach(fact+'.'),fact);
  }
  const ask=()=>{const summary={};
    for(const c of cases){
      const r=raw?{text:goText(b,c.q),route:'native'}:h.ask(c.q);
      grade(c,r.text,summary);
      rows.push([c.q,r.text,r.route]);
    }
    return summary;
  };
  if(lesion)b.R.hip.loss=1;
  scores.first=ask();
  if(!lesion){
    if(raw)go(b.sleep(200,{fresh:true}));else h.sleep(200);
    scores.afterSleep=ask();
  }
  return {scores,rows};
}
function child(bytes){
  const b=Brain.load(bytes),hold=School.split().hold;
  return {correct:Math.round(go(School.exam(b,hold))*hold.length),total:hold.length};
}
function navigate(h,seed){
  const truth=layout(seed),shift=layout(seed+1111),nav=new Navigator(h,seed+97);
  const pairs=[];
  for(let a=0;a<24;a++){
    const d=Array(24).fill(Infinity),queue=[a];d[a]=0;
    for(const j of queue)for(const t of truth[j])if(d[t]===Infinity){d[t]=d[j]+1;queue.push(t)}
    for(let b=0;b<24;b++)if(d[b]>=3)pairs.push([a,b,d[b]]);
  }
  const score=world=>{
    const m=nav.refresh();let hit=0,shortest=0,unknown=0;
    for(const [a,b,d] of pairs){
      const p=m.plan(a,b);
      if(!p){unknown++;continue}
      if(p.reduce((room,x)=>world[room][x],a)===b){
        hit++;if(world===truth&&p.length===d)shortest++;
      }
    }
    return {hit,unknown,total:pairs.length,known:m.coverage,...(world===truth?{shortest}:{})};
  };
  let pos=0;
  const drive=(world,n)=>{
    for(let i=0;i<n;i++){
      const a=nav.select(pos),dest=world[pos][a];
      nav.observe(pos,a,dest);pos=dest;
    }
  };
  const before=score(truth);drive(truth,144);
  const learned=score(truth),changed=score(shift);
  drive(shift,144);
  const recovered=score(shift);
  return {seed,before,learned,changed,recovered};
}
function feedback(h){
  const count=[];
  for(let i=0;i<10;i++){
    const lesson='Roe'+i+' is faster than Bex'+i+'. Bex'+i+' is faster than Tia'+i+'.';
    assert.equal(h.read(lesson+(i===0?' Roe0 is faster than Tia0.':'')).skipped.length,0);
  }
  // Limit the teacher to the new pattern. The reserved subject is never offered.
  const test='Is Ava faster than Kit?';
  for(let i=0;i<9;i++){
    const {graph,rules}=h.review();
    const q=graph.questions(rules).find(q=>q.rel==='cmp:faster');
    if(!q)break;
    assert.ok(h.verify(q,true));count.push(q.s);
  }
  assert.equal(h.read('Ava is faster than Eda. Eda is faster than Kit.').skipped.length,0);
  return {paid:count.length,subjects:count,answer:h.ask(test).text};
}
function main(){
  const bin=process.env.NG_GATE||path.join(__dirname,'../web/hybrid/readout.json');
  const w=JSON.parse(fs.readFileSync(bin));
  const {meta,data,index}=study(w);
  const fresh=(mode='learned')=>load(data,index,w,mode);
  const blank=()=>new Hybrid(Brain.load(trained()),w);
  const cases=challenges(process.argv.includes('--quick')?2:12);
  const result={node:process.version,readout:digest(fs.readFileSync(bin)),base:digest(trained()),meta,
    retention:{before:child(trained()),after:child(data)},conditions:{}};
  const dir=process.argv[2]||'out';
  fs.mkdirSync(dir,{recursive:true});
  for(const mode of ['original','nativeCourse','untrained','hybrid','fixed','off','hipOff']){
    const t=Date.now(),h=mode==='original'||mode==='untrained'?blank():fresh(mode==='fixed'||mode==='off'?mode:'learned');
    const {rows,scores}=probe(h,cases,mode==='original'||mode==='nativeCourse',mode==='hipOff');
    fs.writeFileSync(path.join(dir,mode+'.json'),JSON.stringify(rows,null,2)+'\n');
    result.conditions[mode]=scores;
    console.log(mode,Date.now()-t,'ms',Object.values(scores.first).map(x=>x.correct).join(','));
  }
  result.navigation=[61826,61827,61828].map(seed=>navigate(fresh(),seed));
  result.feedback=feedback(fresh());
  fs.writeFileSync(path.join(dir,'evaluation.json'),JSON.stringify(result,null,2)+'\n');
  console.log(result.retention,result.feedback,result.navigation);
}
if(require.main===module)main();
module.exports={probe,challenges,navigate,feedback};
