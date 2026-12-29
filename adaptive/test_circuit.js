const {predict,ring,Bank} = require('./circuit.js');
const assert = require('node:assert/strict');
const gpu = require('./gpu.json');
const {links,q,probs}=gpu.phone_check;
for(let i=0;i<links.length;i++){
  const out=predict(gpu.state,links[i],q[i]);
  out.probs.forEach((v,j)=>assert.ok(Math.abs(v-probs[i][j])<1e-5));
}
for(const a of [4,6,8]){
  const bank=new Bank(a,2*a);
  const x=Array.from({length:a},(_,i)=>i);
  const y=x.map(i=>(i+2)%a);
  for(let t=0;t<a;t++)for(let i=0;i<a-1;i++){
    bank.train(0,i,v=>v===x[i],true);
    bank.train(1,i,v=>v===y[i],true);
  }
  assert.equal(bank.rows.length,2*(a-1));
  assert.equal(predict(gpu.state,bank.replay(ring(128,true)),a-1).best,y[a-1]);
  assert.ok(bank.replay(ring(128,false)).flat().every(v=>v===0));
  for(let t=0;t<a;t++)bank.train(1,0,v=>v===0,true);
  assert.equal(bank.read(1,0,true),0);
  assert.equal(bank.read(1,1,true),y[1]);
}
console.log('Verified GPU probability checks, growth, delayed recall, reversal and missing links.');
