'use strict';
// Controlled transfer cases use words omitted from both spiking training scripts.
const fs=require('node:fs'),path=require('node:path');
const {performance}=require('node:perf_hooks');
const {Mind,merge,scan}=require('./mind.js');
const readBooks=require('./parallel.js');
const assert=require('node:assert/strict');

async function evaluate(){
  const summary={};
  function probe(group,story,question,expected){
    const m=new Mind();
    const r=m.read(story),a=m.send(question);
    const ok=expected===null?!!a.unknown:a.text===expected;
    const line=summary[group]??={total:0,correct:0,skips:0,failures:[]};
    line.total++;line.correct+=Number(ok);line.skips+=r.skipped.length;
    if(!ok)line.failures.push({story,question,expected,actual:a.text});
  }
  for(let i=0;i<64;i++){
    const name='Tari'+i,thing='lumit'+i,home='Vale'+i,other='Hill'+i;
    probe('direct',name+' lives in '+home+'.','Where does '+name+' live?',name+' lives in '+home+'.');
    probe('updated',name+' lives in '+home+'. '+name+' lives in '+other+'.','Where does '+name+' live?',name+' lives in '+other+'.');
    probe('fourEdges',name+' is a '+thing+'. A '+thing+' is a nerek. A nerek is a zalin. Zalins need seeds.',
          'Does '+name+' need seeds?','Yes, '+name+' needs seeds.');
    probe('unrelated',name+' likes a '+thing+'. A '+thing+' is a nerek. A nerek needs seeds.',
          'Does '+name+' need seeds?',null);
    probe('negative',name+' is a '+thing+'. A '+thing+' cannot swim.',
          'Can '+name+' swim?','No, '+name+' cannot swim.');
    probe('twoRules','If someone has a '+thing+', they can unlock the gate. If someone can unlock the gate, they can enter. '+name+' has a '+thing+'.',
          'Can '+name+' enter?','Yes, '+name+' can enter.');
  }
  const broader=[
    ['A maple is a tree. Trees need water.','Does a maple need water?','Yes, a maple needs water.'],
    ['Milo has a book. He lives in a town.','What does Milo have?','Milo has a book.'],
    ['The capital of Spain is Madrid.','What is the capital of Spain?','The capital of Spain is Madrid.'],
    ['A spider has eight legs.','How many legs does a spider have?','A spider has eight legs.'],
    ['Mira has two pens. She gives one to Rob.','How many pens does Mira have now?','Mira has one pen.'],
    ['Before the rain, Lina left the park.','When did Lina leave the park?','Lina left before the rain.'],
    ['Each tulip is a flower. Flowers need light.','Do tulips need light?','Yes, tulips need light.'],
    ['The pebble is in the pot. The pot is in the shed.','Is the pebble in the shed?','Yes, the pebble is in the shed.'],
    ['A fruit that grows on this tree is a plum.','What fruit grows on this tree?','A plum grows on this tree.'],
    ['Most petals are bright. The iris has petals.','Is the iris bright?',null],
    ['Jules lives in York. Priya lives in York.','Do Jules and Priya live in the same city?','Yes, they live in York.'],
    ['The green pen is longer than the blue pen. The blue pen is longer than the red pen.','Which pen is longest?','The green pen is longest.'],
    ['Sam is a gardener. Sam likes bees.','Does Sam like bees?','Yes, Sam likes bees.'],
    ['The fox ran away because it heard a noise.','Why did the fox run away?','It heard a noise.'],
    ['An otter can swim.','Can an otter play chess?',null],
    ['The Moon orbits the Earth.','What does the Moon orbit?','The Moon orbits the Earth.'],
    ['The stone is grey.','What colour is the stone?','The stone is grey.'],
    ['Ada was born in London.','Where was Ada born?','Ada was born in London.'],
    ['Pia left the keys on the table and ran upstairs.','Where are the keys?','The keys are on the table.'],
    ['A kennel is a home for a dog.','What is a kennel?','A kennel is a home for a dog.']
  ];
  for(const test of broader)probe('mixed',...test);
  const docs=fs.readdirSync(path.join(__dirname,'lessons')).sort().map(name=>({name,text:fs.readFileSync(path.join(__dirname,'lessons',name),'utf8')}));
  const single=new Mind(),multi=new Mind();
  const t=performance.now();
  merge(single,docs.map(d=>({name:d.name,result:scan(d.text)})));
  const t1=performance.now();
  const batch=await readBooks(docs,null);
  const report=merge(multi,batch.pages);
  const t2=performance.now();
  assert.equal(multi.save(),single.save());
  summary.readers={workers:batch.workers,accepted:report.count,same:true,
    serialMs:+(t1-t).toFixed(2),parallelMs:+(t2-t1).toFixed(2)};
  console.log(JSON.stringify(summary,null,2));
}
evaluate().catch(e=>{console.error(e);process.exitCode=1;});
