// One evolving V8 session, no retries. Check every positive against an
// unrelated alternative. Each pronoun follows an explicit subject immediately.
'use strict';
const {Lab}=require('../web/bio8');
const Brain=require('../web/brain');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const nouns='bimrel cavot delpin fosen gellip harnex jomel kelfin lumro mevik nopren pazek qumin roven silpek tevlin'.split(' ');
const facts=[['poodle','animal'],['tulip','plant'],['square','shape'],['violin','instrument']];
const article=s=>(/^[aeiou]/.test(s)?'an ':'a ')+s;
(async()=>{
 const lab=await Lab.open(require('../web/bio8.json'),Brain,require('../web/lobe.json')[0]);
 const trials=[];
 for (const [i,noun] of nouns.entries()){
   const [parent,root]=facts[i%4], other=facts[(i+1)%4][1];
   const rows=[];
   function ask(q) { const a=lab.reply(q); rows.push([q,a]); return a; }
   const write=ask('A '+noun+' is '+article(parent)+'.');
   const pronoun=ask('Is it '+article(root)+'?');
   const explicit=ask('Is a '+noun+' '+article(root)+'?');
   const paraphrase=ask('Would you classify a '+noun+' as '+article(root)+'?');
   const foil=ask('Is a '+noun+' '+article(other)+'?');
   const ok=s=>s.startsWith('Yes.') && s.includes(noun+' is '+article(parent)) && s.endsWith('is '+article(root)+'.');
   trials.push({noun,learned:write.startsWith('Learned'),explicit:ok(explicit),pronoun:ok(pronoun),
     paraphrase:ok(paraphrase),falseAffirmation:foil.startsWith('Yes.'),rows});
 }
 const counts={};
 for(const k of ['learned','explicit','pronoun','paraphrase','falseAffirmation']){
   counts[k]=trials.filter(t=>t[k]).length;
 }
 const results={n:trials.length,counts,trials};
 const path=__dirname+'/results/paraphrase.json';
 if(process.argv.includes('--write'))fs.writeFileSync(path,JSON.stringify(results,null,2)+'\n');
 else assert.deepEqual(results,JSON.parse(fs.readFileSync(path,'utf8')));
 console.log(counts);
})().catch(e=>{console.error(e);process.exitCode=1;});
