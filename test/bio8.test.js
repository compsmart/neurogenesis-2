'use strict';
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const {Lab,Population,places,interpret,code,fact}=require('../web/bio8');
const data=require('../web/bio8.json');
const Brain=require('../web/brain');
let lab;
before(async()=>{lab=await Lab.open(data,Brain,require('../web/lobe.json')[0]);});
test('browser checkpoint restores the learned population and Lofi',()=>{
  assert.equal(lab.net.size,100000000);
  assert.equal(lab.net.rows.size,8502);
  assert.equal(lab.brain.N,317647);
  assert.deepEqual(lab.chain('poodle'),['poodle','dog','mammal','animal']);
  assert.equal(lab.net.read(code('pier')),0);
});
test('a frozen population executes all 108 novel commands and eight food routes',()=>{
  let count=0;
  for(let a=0;a<8;a++){
    lab.state=a;
    assert.deepEqual(lab.move([35]).reached,[35]);
    for(let b=0;b<8;b++) {
      if (a===b || a+b===1) continue;
      for (const s of ['visit '+places[a]+' then '+places[b],'reach '+places[b]+' after '+places[a]]) {
        const c=interpret(lab.net,s);
        lab.state=(a+1)%8;
        assert.deepEqual(lab.move(c.goals).reached,[a,b]);
        count++;
      }
    }
  }
  assert.equal(count,108);
  assert.equal(lab.net.replay.size,0);
});
test('silencing disables route recall, word grounding and factual chains',()=>{
  lab.net.mode='off';
  lab.state=0;
  assert.match(lab.move([35]).error,/route/);
  assert.equal(interpret(lab.net,'visit mill'),null);
  assert.deepEqual(lab.chain('poodle'),['poodle']);
  assert.match(lab.reply('a dax is a poodle'),/Restore/);
  lab.net.mode='both';
});
test('real Lofi replay, corrections and sleep modify the population',()=>{
  assert.match(lab.reply('A dax is a poodle.'),/Learned/);
  assert.match(lab.reply('Is a dax an animal?'),/^Yes/);
  lab.net.mode='slow';
  assert.equal(lab.net.read(fact('dax')),-1);
  lab.net.mode='both';
  lab.sleep();
  lab.net.mode='slow';
  assert.match(lab.reply('Is a dax an animal?'),/^Yes/);
  lab.net.mode='both';
  assert.match(lab.reply('a dax is a bird'),/Updated/);
  assert.deepEqual(lab.chain('dax'),['dax','bird','animal']);
  assert.doesNotMatch(lab.reply('Is a dax a dog?'),/^Yes/);
  lab.reply('dock means harbour');
  assert.equal(lab.reply('visit dock'),'Visited harbour.');
  const echo=lab.echo;
  lab.echo=()=>'';
  assert.match(lab.reply('a morp is a dog'),/could not replay/);
  assert.equal(lab.net.read(fact('morp')),-1);
  lab.echo=echo;
});
test('local reward and spike timing control writes',()=>{
  const n=new Population(16000);
  n.present(1,3,{reward:0});
  assert.equal(n.read(1),-1);
  n.present(1,3);
  assert.equal(n.read(1),3);
  n.present(1,3,{delay:-1});
  assert.equal(n.read(1),-1);
});
