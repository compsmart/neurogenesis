'use strict';
const {Lab}=require('./brain');
const os=require('node:os');
const start=performance.now();
const rows=[];
for(let seed=101;seed<=110;seed++) {
  const l=new Lab(seed), frozen=new Lab(seed);
  frozen.options.rate=0;
  const initial=l.evaluate();
  // Tabular comparison eliminates rejected actions and retains rewarded ones.
  const table=Array.from({length:8},()=>[0,1,2]);
  let trainHits=0,tableHits=0;
  for(let t=0;t<128;t++) {
    const r=l.trial();
    frozen.trial();
    trainHits+=+(r.reward===1);
    const k=r.symbol*2+r.context;
    if(l.world.reward(r,table[k][0])===1) tableHits++;
    else table[k].shift();
  }
  const trained=l.evaluate(), off=frozen.evaluate(), noisy=l.evaluate({noise:.2}),
    noContext=l.evaluate({memory:false}), longGap=l.evaluate({delay:40});
  l.reverse();
  const switched=l.evaluate();
  for(let i=0;i<256;i++) l.trial();
  rows.push({seed,initial,off,trained,noisy,noContext,longGap,switched,
    relearned:l.evaluate(),online:trainHits/128,tableOnline:tableHits/128});
}
const stats={};
for(const key of Object.keys(rows[0]).slice(1)) {
  const mean=rows.reduce((n,r)=>n+r[key],0)/rows.length;
  const sd=Math.sqrt(rows.reduce((n,r)=>n+(r[key]-mean)**2,0)/(rows.length-1));
  stats[key]={mean,sd};
}
console.log(JSON.stringify({runtime:process.version,cpu:os.cpus()[0].model,
  ms:performance.now()-start,peakKiB:process.resourceUsage().maxRSS,stats,rows},null,2));
