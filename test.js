'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Lab,Brain}=require('./brain');
test('transmission, refractory interval and inhibitory sign',()=>{
  const b=new Brain(5);
  b.tick([48,112]);assert.equal(b.cells[48].spike,1);
  b.tick([48]);assert.equal(b.cells[48].spike,0);
  assert.equal(b.cells[120].v,b.edges.find(e=>e.from===48&&e.to===120).w);
  b.clear();b.tick([112]);b.tick();assert.equal(b.cells[48].v,-.24);
  b.clear();b.tick([48]);b.tick();assert.equal(b.cells[49].v,0);
  b.tick();assert.equal(b.cells[49].v,.09);
});
test('exact resumption including exploration and replay',()=>{
  const a=new Lab();
  for(let i=0;i<40;i++) a.trial();
  const b=Lab.load(a.save());
  for(let i=0;i<10;i++) assert.deepEqual(a.trial(),b.trial());
  a.replay();b.replay();assert.equal(a.save(),b.save());
});
test('evaluation is read-only and learning depends on eligibility',()=>{
  const l=new Lab(),control=new Lab();control.options.trace=false;
  const start=control.evaluate();
  for(let i=0;i<128;i++){l.trial();control.trial();}
  const bytes=l.save();
  assert.equal(control.evaluate(),start);
  assert.ok(l.evaluate()>.9);assert.ok(l.evaluate({memory:false})<.6);
  assert.equal(l.save(),bytes);
  assert.ok(l.brain.edges.filter(e=>e.plastic).every(e=>e.w>=.072&&e.w<=.32));
});
test('reject broken snapshots',()=>{
  for(const edit of [x=>x.brain.edges[0].from=999,x=>x.options.delay=-1,x=>x.brain.cells.pop()]){
    const state=JSON.parse(new Lab().save());edit(state.lab);
    assert.throws(()=>Lab.load(JSON.stringify(state)));
  }
});
test('manual feedback follows a motor choice',()=>{
  const l=new Lab();
  const r=l.trial({symbol:2,context:0,texture:0},a=>a===1?1:-1,true);
  assert.equal(r.reward,r.action===1?1:-1);
  assert.equal(r.votes[r.action],Math.max(...r.votes));
  assert.ok(r.frames.flat().includes(1));
});
