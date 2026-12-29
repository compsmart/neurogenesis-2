'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../web/bio8');
const P=require('../web/senses/perception');
const A=require('../web/senses/sound');
const V=require('../web/senses/vision');
const S=require('../web/senses/source');
function bank(){return new P.Associations(new B.Population(100000000));}
function axis(n,index){const x=new Float32Array(n);x[index]=1;return x;}
function tone(f){return A.describe(Float32Array.from({length:8000},(_,i)=>Math.sin(i*2*Math.PI*f/16000)));}
test('V10 requires sensory evidence and spiking recall even for exact matches',()=>{
  const b=bank(),x={lens:axis(512,7),caption:'unseen',label:'cat',filename:'cat.jpg'};
  assert.equal(b.predict(x),null);
  const cue=b.train(x,'fern');
  assert.equal(b.predict(x).noun,'fern');
  assert.equal(b.net.read(cue),B.wordId('fern'));
  assert.equal(b.predict({label:'fern',caption:'fern'}),null);
  assert.equal(b.predict({lens:axis(512,36)}).accepted,false);
  assert.equal(b.predict({lens:new Float32Array(512)}),null);
  assert.doesNotMatch(JSON.stringify(b.save()),/unseen|cat|caption/);
  b.net.mode='off';assert.equal(b.predict(x),null);
  assert.throws(()=>b.train({lens:axis(512,8)},'fern'));assert.equal(b.rows.length,1);
  assert.equal(P.Associations.restore(bank().net,b.save()).predict(x),null);
});
test('V10 correction survives replay and changes the same cue across encoder modes',()=>{
  const b=bank(),x={visual:axis(416,12)},both={...x,lens:axis(512,90)};
  const cue=b.train(x,'fox');b.net.sleep();
  assert.equal(b.train(both,'wolf'),cue);b.net.sleep();
  assert.equal(b.predict(both).noun,'wolf');
  assert.equal(b.train(x,'bear'),cue);b.net.sleep();
  const copy=P.Associations.restore(b.net,JSON.parse(JSON.stringify(b.save())));
  assert.equal(copy.rows.length,1);
  assert.equal(copy.predict(both,'visual').noun,'bear');
  assert.equal(copy.predict(both,'lens').noun,'bear');
  assert.throws(()=>copy.train(both,'it'));
  assert.throws(()=>copy.train({lens:new Float32Array(512)},'blank'));
  assert.throws(()=>P.Associations.restore(b.net,{...b.save(),rows:[{lens:'AAAA'}]}));
});
test('V10 shares lexical outputs across separate sensory cues',()=>{
  const b=bank(),x={lens:axis(512,7)},a=tone(500),c=tone(2500);
  assert.equal(A.describe(new Float32Array(16000)),null);
  assert.equal(A.describe(new Float32Array(100)),null);
  assert.ok(A.similarity(a.sound,a.sound)>A.similarity(a.sound,c.sound));
  b.train(x,'bell');b.train(a,'bell');b.train(c,'whistle');b.net.sleep();
  const image=b.predict(x),sound=b.predict(tone(503),'sound');
  assert.notEqual(image.cue,sound.cue);
  assert.equal(image.noun,sound.noun);
  assert.equal(b.net.read(image.cue),b.net.read(sound.cue));
  assert.equal(b.predict(tone(2499),'timbre').noun,'whistle');
});
test('V10 motion responds to the order of frames and all colour channels',()=>{
  const frames=[24,72,120,168].map(start=>{
    const x=new Uint8ClampedArray(V.edge*V.edge*4);
    for(let i=0;i<V.edge*V.edge;i++)if(i%V.edge>=start&&i%V.edge<start+24)x[i*4+2]=255;
    return x;
  });
  const m=V.motion(frames);
  assert.equal(m.direction,'right');assert.ok(m.change>.01);
  assert.equal(V.motion(frames.reverse()).direction,'left');
  assert.equal(V.motion([frames[0],frames[0]]).change,0);
  assert.equal(V.retina(frames[0]).visual.length,P.dims.visual);
});
test('V10 recognises source patterns and rejects bad page boundaries',()=>{
  const b=bank(),css={code:S.syntax('.bird { color: blue; display: flex }')};
  b.train(css,'style');b.train({code:S.syntax('def run(x): return x*x')},'python');
  assert.equal(b.predict({code:S.syntax('.leaf { display: flex; color: blue }')},'code').noun,'style');
  const region={tag:'img',rect:[0,0,1,1],caption:'wrong',style:{color:'red'}};
  const page={format:'ngpage-1',shot:'data:image/jpeg;base64,AAAA',regions:[region]};
  assert.match(S.page(page).regions[0].style,/color: red/);
  assert.throws(()=>S.page({...page,shot:'https://example.invalid/a.jpg'}));
  assert.throws(()=>S.page({...page,regions:[{...region,rect:[0,.2,.8,1]}]}));
  assert.throws(()=>S.page({...page,regions:[{...region,tag:'<script>'}]}));
  assert.throws(()=>S.page({...page,regions:Array(97).fill(region)}));
});
test('V10 starter course round trips packed features and has no missing label votes',()=>{
  const b=bank(),course=require('../web/senses/course.json');
  for(const t of course.examples)b.train(P.unpick(t.signature),t.word);
  b.net.sleep();
  assert.equal(b.rows.length,112);
  b.rows.forEach((r,i)=>{
    assert.deepEqual(JSON.parse(r.signature),course.examples[i].signature);
    assert.equal(b.label(r),course.examples[i].word);
  });
});
