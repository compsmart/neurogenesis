// Run beside the original checkout of compsmart/neurogenesis.
const {Lab}=require('../brain.js');
const crypto=require('node:crypto');
const labs=Array.from({length:10},(_,i)=>new Lab(101+i));
const trace=[];
for(let t=0;t<128;t++) for(const lab of labs){
  const r=lab.trial();
  trace.push([r.symbol,r.context,r.texture,r.action,...r.votes]);
}
console.log(crypto.createHash('sha256').update(JSON.stringify(trace)).digest('hex'));
