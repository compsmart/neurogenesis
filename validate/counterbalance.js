// Independent CPU check of the PyTorch readout, using the original simulator.
'use strict';
const fs = require('node:fs');
const { Lab, Random } = require('../brain.js');

function predict(initial, brain, cue, original) {
  // Extract winning motor pools for all groups using changes in synaptic weights.
  const pools=Array.from({length:8},()=>[0,0,0]);
  brain.edges.forEach((s,i)=>{
    if (s.plastic) pools[(s.from-48)>>3][Math.floor((s.to-120)/10)]+=Math.max(0,s.w-initial[i]);
  });
  const a=pools.map(row=>Math.max(...row)>0 ? row.indexOf(Math.max(...row)) : -1);
  if(a[cue]!==-1 || a[cue^1]===-1) return [original,false];
  const votes=[0,0,0];
  for(let i=cue%2;i<8;i+=2) {
    if(a[i]>=0 && a[i^1]===a[cue^1]) votes[a[i]]++;
  }
  if(Math.max(...votes)===0) return [original,false];
  if(votes.filter(v=>v>0).length!==1) throw Error('Conflicting associations');
  return [votes.indexOf(Math.max(...votes)),true];
}

const out=[];
for(const {seed,obs,targets,h} of JSON.parse(fs.readFileSync(0,'utf8'))) {
  const lab=new Lab(seed);
  const initial=lab.brain.edges.map(s=>s.w);
  for(const [k,texture] of obs) {
    if(k===h) throw Error('Test cue reached training');
    lab.trial({symbol:k>>1,context:k%2,texture}, a=>a===targets[k]?1:-1);
  }
  lab.brain.rng=new Random(seed+43073);
  // Preserve the frozen evaluation RNG sequence through the requested cue.
  let action;
  for(let k=0;k<=h;k++) {
    action=lab.brain.decide({symbol:k>>1,context:k%2,texture:3},{explore:0}).action;
  }
  const [prediction,used]=predict(initial,lab.brain,h,action);
  out.push({action,prediction,used});
}
process.stdout.write(JSON.stringify(out));
