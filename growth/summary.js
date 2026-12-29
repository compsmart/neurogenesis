'use strict';
const results=require(require('node:path').resolve(process.argv[2]||__dirname+'/results.json'));
for(const [k,curve] of Object.entries(results.curve)){
  console.table(curve.map(({stage,direct,inference,reverse})=>({stage,direct:direct.correct,...inference,reverseWrong:reverse.wrong,reverseUnknown:reverse.abstain})));
}
console.table(results.retention.result.map(x=>({stage:x.stage,...x.scores.map(s=>s.correct)})));
console.table(results.retention.lengths.map(({d,score})=>({d,...score})));
console.log({directException:results.retention.directException,afterSecond:results.retention.afterSecond,
  duplicateVotes:results.retention.duplicate[0].n});
const sum=xs=>xs.reduce((a,b)=>a+b,0);
for(const [name,experiments] of Object.entries({active:results.active,navigation:results.navigation})){
  const table=[];
  for(const policy of Object.keys(experiments[0]).filter(k=>k!=='seed')){
    for(const [i,row] of experiments[0][policy].entries()){
      const all=experiments.map(x=>x[policy][i]);
      const get=f=>sum(all.map(f));
      if(name==='active')table.push({policy,paid:row.paid,correct:get(r=>r.stable.correct),wrong:get(r=>r.stable.wrong),
        abstain:get(r=>r.stable.abstain),unreliableAnswers:get(r=>r.unreliable.answered)});
      else table.push({policy,stage:row.stage,success:get(r=>r.success),shortest:get(r=>r.shortest),
        coverage:get(r=>r.coverage),unplanned:get(r=>r.unplanned),min:Math.min(...all.map(x=>x.success))});
    }
  }
  console.table(table);
}
