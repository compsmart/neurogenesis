'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Mind,route,decode,parse}=require('./mind.js');
test('the example is learned from scratch and can be explained',()=>{
  const m=new Mind();
  assert.ok(m.send('Does Max need food?').unknown);
  assert.equal(m.read('A dog is an animal. Animals need food. Max is a dog.').accepted.length,3);
  const a=m.send('Does Max need food?');
  assert.equal(a.text,'Yes, Max needs food.');
  assert.equal(a.sources.length,3); assert.ok(a.inferred&&a.spikes>0);
  assert.equal(m.send('Why?').sources.length,3);
  assert.equal(m.send('What does Max need?').text,'Max needs food.');
  m.bank.rows.forEach(r=>r.w.fill(0));
  assert.ok(m.send('Does Max need food?').unknown);
});
test('correct a fact and reload it without retraining the shared heads',()=>{
  const m=new Mind();
  m.read('Rina lives in a village. Rina likes milk.');
  m.send('Rina lives in Leeds.');
  assert.equal(m.send('Where does Rina live?').text,'Rina lives in Leeds.');
  m.send('Rina does not like milk.');
  const saved=m.save();
  const next=Mind.load(saved);
  assert.equal(next.send('Does Rina like milk?').text,'No, Rina does not like milk.');
  assert.equal(next.send('Where does Rina live?').text,'Rina lives in Leeds.');
  assert.equal(next.save(),saved);
  next.drop([...next.facts.keys()][0]);
  assert.equal(next.facts.size,1);
});
test('specific exceptions override inherited evidence',()=>{
  const m=new Mind();
  m.read('Birds can fly. Penguins are birds. Penguins cannot fly. Pip is a penguin.');
  assert.equal(m.send('Can Pip fly?').text,'No, Pip cannot fly.');
  assert.equal(m.send('Can birds fly?').text,'Yes, birds can fly.');
  assert.ok(m.send('Can Pip swim?').unknown);
});
test('unseen verbs are inferred from the statement, then queried',()=>{
  const m=new Mind();
  m.read('Sela draves pebbles.');
  assert.equal(m.send('What does Sela drave?').text,'Sela draves pebbles.');
  assert.equal(Mind.load(m.save()).send('Does Sela drave pebbles?').text,'Yes, Sela draves pebbles.');
});
test('person, perspective and simple local pronouns',()=>{
  const m=new Mind();
  m.read('My name is Pat. I live in York. I am a writer.');
  assert.equal(m.send('Where do I live?').text,'You live in York.');
  assert.equal(m.send('What is my name?').text,'Your name is Pat.');
  assert.equal(m.send('Am I a writer?').text,'Yes, you are a writer.');
  m.read('Mina is seven years old. She likes apples and pears.');
  assert.equal(m.send('How old is Mina?').text,'Mina is seven years old.');
  assert.equal(m.send('Does she like pears?').text,'Yes, Mina likes pears.');
  assert.equal(m.read('He is a pilot.').skipped.length,1);
});
test('locations, personal facts and position questions',()=>{
  const m=new Mind();
  m.read('Mina was born in London. The box is under the bed. The key is in the box.');
  assert.equal(m.send('Where was Mina born?').text,'Mina was born in London.');
  assert.equal(m.send('What is under the bed?').text,'The box is under the bed.');
  assert.ok(m.send('Is Mina in London?').unknown);
  m.read('The key is in a case. The case is in York. York is in England.');
  assert.equal(m.send('Is the key in England?').text,'Yes, the key is in England.');
});
test('do not follow every link and do not infer a negative from absence',()=>{
  const m=new Mind();
  m.read('Sam likes pets. Pets need water. Orla knows Sam. Orla likes music.');
  assert.ok(m.send('Does Sam need water?').unknown);
  assert.ok(m.send('Does Orla like pets?').unknown);
  assert.ok(m.send('Does Sam like fish?').unknown);
  assert.equal(m.send('Who likes pets?').text,'Sam likes pets.');
});
test('longer chains reuse trained path features and cycles terminate',()=>{
  const m=new Mind();
  m.read('A finch is a bird. Birds are animals. Animals are organisms. Organisms need water. Theo is a finch.');
  assert.equal(m.send('Does Theo need water?').text,'Yes, Theo needs water.');
  m.read('A bird is a finch.');
  assert.ok(m.send('Do finches need air?').unknown);
  assert.equal(route(['type','type','type','type','action']).token,'inherit');
  assert.equal(route(['type','type','action','action']).token,'reject');
});
test('reading is bounded, rejects broken imports and leaves unknown questions out of memory',()=>{
  const m=new Mind();
  m.read('Ollie is a cat.');
  const before=m.save();
  assert.ok(m.read('x'.repeat(100001)).skipped.length);
  assert.ok(m.send('What time is it?').unknown);
  assert.ok(m.read('Maybe Ollie is a dog. If the sun rises, we might run.').skipped.length===2);
  assert.equal(m.save(),before);
  for(const sample of [null,{}, {format:'ng-english-1',facts:[{s:'Ollie',o:'cat',source:'hello',positive:true,rel:'__proto__'}]}])
     assert.throws(()=>Mind.load(JSON.stringify(sample)));
});
test('the decoder uses only the supplied bindings and trained weights',()=>{
  for(const [form,s,o,v,fin,exp] of [
    ['action','Mia','paper','use','uses','Mia uses paper'],
    ['can','Sam','walk',null,null,'Sam can walk'],
    ['place','Raya','Gilford',null,null,'Raya is in Gilford']]){
       const out=decode(form,'one',true,s,o,v,fin);
       assert.equal(out.words.join(' '),exp);assert.ok(out.spikes>0);
    }
});
test('a two-step problem can be solved from rules learned during a conversation',()=>{
  const m=new Mind();
  assert.ok(m.send('Can Cece play?').unknown);
  m.read('If someone has a token, they can enter. If someone can enter, they can play.');
  assert.equal(m.send('How can Cece play?').sources.length,2);
  assert.ok(m.send('Can Cece play?').unknown);
  m.send('Cece has a token.');
  assert.equal(m.send('Can Cece play?').text,'Yes, Cece can play.');
  assert.equal(m.send('Why?').sources.length,3);
  assert.equal(Mind.load(m.save()).send('Can Cece play?').text,'Yes, Cece can play.');
  m.send('Cece cannot enter.');
  assert.ok(m.send('Can Cece play?').unknown);
});
test('parallel merge is deterministic, independent of completion order and flags conflicting files',async()=>{
  const {merge}=require('./mind.js');
  const readBooks=require('./parallel.js');
  const docs=['Fia lives in Rome.','Fia lives in Lima.','Rome is in Italy.','He lives in Oslo.']
    .map((text,i)=>({name:'source-'+i,text}));
  const single=await readBooks(docs,null,1);
  const multi=await readBooks(docs,null,4);
  assert.equal(multi.workers,4);assert.deepEqual(single.pages,multi.pages);
  const m=new Mind(),report=merge(m,multi.pages);
  assert.equal(report.conflicts.length,1);assert.equal(report.skipped.length,1);
  assert.equal(m.send('Does Fia live in Italy?').text,'Yes, Fia lives in Italy.');
  assert.equal(m.send('Why?').sources[1],'source-2 · Rome is in Italy.');
});
test('contradictions do not leak through a rule loop',()=>{
  const m=new Mind();
  m.read('If someone can sing, they can dance. If someone can dance, they can sing.');
  assert.ok(m.send('Can Mira sing?').unknown);
  m.send('Mira can dance.');
  assert.equal(m.send('Can Mira sing?').text,'Yes, Mira can sing.');
  m.send('Mira cannot sing.');
  assert.equal(m.send('Can Mira sing?').text,'No, Mira cannot sing.');
});
test('a worked comparison changes behaviour for unseen names but leaves other predicates alone',()=>{
  const m=new Mind();
  m.read('Nia is faster than Oli. Oli is faster than Ren. Nia is older than Oli. Oli is older than Ren.');
  assert.ok(m.send('Is Nia faster than Ren?').unknown);
  m.read('Example: Amy is faster than Jin, Jin is faster than Kai, so Amy is faster than Kai.');
  assert.equal(m.send('Is Nia faster than Ren?').text,'Yes, Nia is faster than Ren.');
  assert.ok(m.send('Is Nia older than Ren?').unknown);
  assert.ok(m.send('Is Ren faster than Nia?').unknown);
  const c=Mind.load(m.save());
  assert.equal(c.send('Is Nia faster than Ren?').text,'Yes, Nia is faster than Ren.');
  c.read('Example: Amy is faster than Jin, Jin is faster than Kai, so Amy is not faster than Kai.');
  assert.ok(c.send('Is Nia faster than Ren?').unknown);
  assert.equal(c.send('Is Nia faster than Oli?').text,'Yes, Nia is faster than Oli.');
});
