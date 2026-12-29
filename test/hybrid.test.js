'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Brain}=require('../scripts/load').engine();
const {Hybrid,Navigator}=require('../web/hybrid/model');
const weights=require('../web/hybrid/readout.json');
const {score}=require('../web/hybrid/gate');
const {study,load}=require('../experiment/checkpoint');
let checkpoint;
function fresh(mode='learned'){
  checkpoint??=study(weights);
  return load(checkpoint.data,checkpoint.index,weights,mode);
}
test('spiking readout respects polarity, insufficient support and disagreement',()=>{
  assert.deepEqual(score(weights,0,0),[0,0,1]);
  assert.ok(score(weights,1,0)[1]<.85);
  assert.ok(score(weights,12,0)[1]>.85);
  assert.ok(score(weights,6,6)[2]>.85);
  for(let i=1;i<=32;i++)assert.ok(Math.abs(score(weights,i,2)[1]-score(weights,2,i)[0])<1e-10);
});
test('the continued checkpoint learns three different relations, declines a noisy one',()=>{
  const h=fresh();
  assert.equal(h.review().graph.direct.size,144);
  assert.equal(h.review().rules.filter(x=>x.active).length,3);
  h.read('Nova is taller than Fern. Fern is taller than Reed. Tess watches Cam. Cam chases Jill.');
  const size=h.episode;
  assert.equal(h.send('Is Nova taller than Reed?').route,'rule');
  assert.match(h.send('Does Tess trust Jill?').text,/^No,/);
  assert.equal(h.episode,size);
  h.mode='off';assert.equal(h.ask('Is Nova taller than Reed?').route,'unknown');
});
test('revisions retire earlier traces and protect unrelated facts, even after replay and load',()=>{
  const h=fresh();
  h.read('Tali lives in Boston. Ria lives in Paris.');
  const old=[...h.traces.values()].at(-2);
  h.teach('Tali lives in London.');
  assert.ok(old.cells.every(c=>h.brain.tag[c]===0&&h.brain.chain.n[c]===0));
  h.sleep(65);
  const next=load(h.brain.save(),h.index(),weights);
  assert.equal(next.ask('Where does Tali live?').text,'Tali lives in London.');
  assert.equal(next.ask('Where does Ria live?').text,'Ria lives in Paris.');
  assert.equal(next.ask('What does Tali eat?').route,'unknown');
  assert.equal(next.retired,1);
});
test('an indexed statement must still decode through real neurons',()=>{
  const h=fresh();
  h.teach('Nira lives in Lima.');
  assert.equal(h.ask('Where does Nira live?').route,'trace');
  for(const c of [...h.traces.values()].at(-1).cells)h.brain.chain.clearPre(c);
  assert.equal(h.ask('Where does Nira live?').route,'unknown');
  h.brain.R.hip.loss=1;
  assert.equal(h.review().graph.direct.size,0);
  assert.equal(h.teach('Nova likes Finn.'),false);
});
test('a new fact can invoke a connected proof from the childhood checkpoint',()=>{
  const h=fresh();
  h.teach('Zella is a poodle.');
  const r=h.ask('What does Zella eat?');
  assert.equal(r.route,'class');assert.equal(r.sources.length,3);
  assert.match(r.text,/dog eats bones/);
  h.brain.R.hip.loss=1;
  assert.equal(h.ask('What does Zella eat?').route,'unknown');
});
test('active confirmation requires an unanswered pair and verifies only once',()=>{
  const h=fresh();
  h.read('Ari is faster than Tim. Tim is faster than Jo. Ari is faster than Jo. Nova is faster than Isla. Isla is faster than Ian.');
  const q=h.question();assert.equal(q.a,'nova');
  assert.equal(h.verify(q,true),true);assert.equal(h.verify(q,false),false);
  assert.equal(h.ask('Is Nova faster than Ian?').route,'trace');
});
test('planning uses decoded moves, updates a changed door and fails under a lesion',()=>{
  const h=fresh(),nav=new Navigator(h);
  nav.observe(0,1,2);nav.observe(2,2,3);assert.deepEqual(nav.plan(0,3),[1,2]);
  nav.observe(2,2,4);assert.equal(nav.plan(0,3),null);assert.deepEqual(nav.plan(0,4),[1,2]);
  h.brain.R.hip.loss=1;assert.equal(nav.plan(0,4),null);
});
