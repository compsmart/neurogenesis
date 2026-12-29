'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Student,Evidence,factsOf}=require('./learner.js');
const {Explorer,layout}=require('./world.js');
function student(n=6){
  const m=new Student();
  m.read('Nova is taller than Fern. Fern is taller than Reed.');
  for(let i=0;i<n;i++)m.read('Ari'+i+' is taller than Ben'+i+'. Ben'+i+' is taller than Jen'+i+'. Ari'+i+' is taller than Jen'+i+'.');
  return m;
}
const q='Is Nova taller than Reed?';
test('needs six distinct cases and cannot bootstrap from queries, hints or repetition',()=>{
  const m=student(5);
  for(let i=0;i<12;i++){
    m.read('Ari0 is taller than Jen0.');
    assert.ok(m.send(q).unknown);
    assert.equal(m.read(q).skipped.length,1);
  }
  m.read('Example: Ali is taller than Jim, Jim is taller than Ada, so Ali is taller than Ada.');
  assert.equal(m.send(q).text,'Yes, Nova is taller than Reed.');
  assert.equal(m.send('Why?').sources.length,3);
  assert.equal(m.consolidate().rules[0].n,6);
  assert.ok(m.send('Is Reed taller than Nova?').unknown);
  assert.ok(m.send('Is Nova faster than Reed?').unknown);
  m.read('A dog is an animal. Animals need food. Max is a dog.');
  assert.ok(m.send('Does Max need food?').unknown);
  assert.equal(m.read('If someone can fly, they can sing.').skipped.length,1);
});
test('accepts real feedback only for a current open question',()=>{
  const m=student(5);
  const next=m.nextQuestion();
  assert.equal(next.a,'nova');assert.equal(next.b,'reed');
  assert.ok(!m.verify(next,null));
  assert.ok(m.verify(next,true));assert.ok(!m.verify(next,false));
  assert.equal(m.nextQuestion(),null);assert.equal(m.send(q).inferred,false);
  assert.equal(m.consolidate().rules[0].n,6);
});
test('correction takes precedence, removal rebuilds prior inference and load replays',()=>{
  const m=student(8);
  m.read('Nova is not taller than Reed.');
  const n=Student.load(m.save());
  assert.equal(n.send(q).text,'No, Nova is not taller than Reed.');
  n.drop(JSON.stringify(['nova','cmp:taller','reed']));
  assert.equal(n.send(q).text,'Yes, Nova is taller than Reed.');
  n.read('Ari1 is not taller than Jen1.');
  assert.equal(n.consolidate().rules[0].weight,.8);
  assert.ok(n.send(q).inferred);
  n.read('Ari2 is not taller than Jen2.');
  assert.ok(n.send(q).unknown);
  assert.equal(n.consolidate().rules[0].no,2);
});
test('binding bank is required, a frozen rule only transfers if premises remain',()=>{
  const m=student();
  const rules=m.consolidate().rules;
  const fresh=student(0).consolidate().graph;
  assert.equal(fresh.infer('nova',rules).candidates.length,2);
  assert.equal(fresh.infer('nova',[]).candidates.length,1);
  for(const row of m.bank.rows)row.w.fill(0);
  assert.deepEqual(factsOf(m),[]);
  assert.equal(new Evidence(factsOf(m)).infer('nova',rules).candidates.length,0);
});
test('inconsistent subjects abstain, missing edges never count against a rule',()=>{
  const m=student(6);
  m.read('Ari0 is taller than Bob. Bob is taller than Pam. Ari0 is not taller than Pam.');
  const r=m.consolidate().rules[0];
  assert.equal(r.n,5);assert.equal(r.no,0);assert.ok(!r.active);assert.ok(m.send(q).unknown);
});
test('opposed same-depth proofs abstain and stay out of longer proofs',()=>{
  const graph=new Evidence([['a','x','b'],['a','p','b'],['b','y','c'],['c','y','d']].map(([a,rel,b])=>({a,rel,b,positive:true})));
  const rule={left:'x',right:'y',out:'x',positive:true,active:true};
  const r=graph.infer('a',[rule,{...rule,left:'p',positive:false}]);
  assert.equal(r.candidates.length,2);
});
test('learns both signs of mixed predicate compositions on new names',()=>{
  const m=new Student();
  for(let i=0;i<6;i++)m.read('Sam'+i+' owns Kit'+i+'. Kit'+i+' contains Leo'+i+'. Sam'+i+' holds Leo'+i+'. Sam'+i+' watches Kit'+i+'. Kit'+i+' chases Leo'+i+'. Sam'+i+' does not trust Leo'+i+'.');
  m.read('Zoe owns James. James contains Kip. Zoe watches James. James chases Kip.');
  assert.equal(m.send('Does Zoe trust Kip?').text,'No, Zoe does not trust Kip.');
  assert.equal(m.send('Does Zoe hold Kip?').text,'Yes, Zoe holds Kip.');
});
test('explorer plans from observed outcomes and revises a changed transition',()=>{
  const agent=new Explorer(0);
  assert.equal(agent.plan(0,3),null);
  agent.observe(0,2,1);agent.observe(1,0,3);agent.observe(1,2,0);
  assert.deepEqual(agent.plan(0,3),[2,0]);
  agent.observe(1,0,2);assert.equal(agent.coverage,3);
  assert.equal(agent.plan(0,3),null);assert.deepEqual(agent.plan(0,2),[2,0]);
  assert.deepEqual(layout(8),layout(8));
  assert.notDeepEqual(layout(8),layout(9));
});
test('active choices depend on observed signs and never on the hidden answer',()=>{
  const {choose}=require('./learner.js');
  const m=student(4);
  m.read('Ria is faster than Ava. Ava is faster than Teo. Ria is faster than Teo. Bo is faster than Pat. Pat is faster than Leo.');
  const {graph,rules}=m.consolidate();
  const questions=graph.questions(rules);
  assert.equal(questions.length,2);
  assert.ok(questions.every(q=>!Object.hasOwn(q,'positive')));
  assert.equal(choose(questions).rel,'cmp:taller');
  assert.equal(choose(questions.reverse()).rel,'cmp:taller');
  assert.equal(m.read('Nova is taller than Reed?').accepted.length,0);
});
test('the same teacher can withdraw a rule with contradictory evidence',()=>{
  const m=student(8);
  m.read('Tom is taller than Elin. Elin is taller than Kira. Tom is not taller than Kira.');
  assert.ok(m.send(q).inferred);
  m.read('Dora is taller than Hugo. Hugo is taller than Mira. Dora is not taller than Mira.');
  assert.ok(m.send(q).unknown);
  assert.equal(m.send('Is Dora taller than Mira?').text,'No, Dora is not taller than Mira.');
});
