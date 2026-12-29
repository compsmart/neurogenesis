'use strict';
const assert=require('node:assert/strict');
const {Mind}=require('../english/mind.js');
const {Student,Evidence,choose}=require('./learner.js');
const {random,shuffle,Explorer,layout}=require('./world.js');
const counts=()=>({correct:0,wrong:0,abstain:0});
function grade(stats,actual,expected){
  if(actual==null)stats.abstain++;
  else if(actual===expected)stats.correct++;
  else stats.wrong++;
}
function say(m,q){
  const r=m.send(q);
  assert.ok(r.unknown||/^(Yes|No), /.test(r.text),r.text);
  return r.unknown?null:r.text.startsWith('Yes,');
}
function teach(m,t){
  const result=m.read(t);
  assert.deepEqual(result.skipped,[]);
}
const comparison=(a,b,c,property='taller',yes=true)=>[
  a+' is '+property+' than '+b+'.', b+' is '+property+' than '+c+'.',
  a+' is '+(yes?'':'not ')+property+' than '+c+'.','Is '+a+' '+property+' than '+c+'?',yes
];
function curve(Model){
  const m=new Model(),rows=[];
  for(let i=0;i<100;i++)teach(m,comparison('Nova'+i,'Fern'+i,'Reed'+i).slice(0,2).join(' '));
  function score(stage){
    const direct=counts(),inference=counts(),reverse=counts();
    for(let i=0;i<100;i++){
      grade(direct,say(m,'Is Nova'+i+' taller than Fern'+i+'?'),true);
      grade(inference,say(m,'Is Nova'+i+' taller than Reed'+i+'?'),true);
      grade(reverse,say(m,'Is Reed'+i+' taller than Nova'+i+'?'),false);
    }
    rows.push({stage,direct,inference,reverse});
  }
  let n=0;
  for(const checkpoint of [0,1,5,6,10,100,1000]){
    while(n<checkpoint){
      teach(m,comparison('Ezra'+n,'Penny'+n,'Kerry'+n).slice(0,3).join(' '));
      n++;
    }
    score(n);
  }
  teach(m,'Example: Ali is taller than Tim, Tim is taller than Kay, so Ali is taller than Kay.');
  score('labelled');
  teach(m,'Example: Ed is taller than Jo, Jo is taller than Min, so Ed is not taller than Min.');
  score('incompatible');
  return rows;
}
const chapters=[
  (a,b,c)=>comparison(a,b,c),
  (a,b,c)=>[a+' owns '+b+'.',b+' contains '+c+'.',a+' holds '+c+'.','Does '+a+' hold '+c+'?',true],
  (a,b,c)=>[a+' watches '+b+'.',b+' chases '+c+'.',a+' does not trust '+c+'.','Does '+a+' trust '+c+'?',false],
  (a,b,c)=>comparison(a,b,c,'flinter')
];
function retention(){
  const m=new Student(),rng=random(1005),result=[];
  function caseAt(i,j,hold){
    const code=String(i)+String(j).padStart(3,'0');
    return hold?chapters[i]('Dee'+code,'Kel'+code,'Mia'+code):chapters[i]('Uma'+code,'Con'+code,'Rae'+code);
  }
  for(let i=0;i<chapters.length;i++)for(let j=0;j<32;j++)
    teach(m,caseAt(i,j,true).slice(0,2).join(' '));
  function evaluate(stage){
    const scores=chapters.map((_,i)=>{
      const score=counts();
      for(let j=0;j<32;j++){
        const [,,,q,expected]=caseAt(i,j,true);
        grade(score,say(m,q),expected);
      }
      return score;
    });
    result.push({stage,scores});
  }
  evaluate('start');
  for(let i=0;i<chapters.length;i++){
    const lesson=Array.from({length:8},(_,j)=>caseAt(i,j,false).slice(0,3)).flat();
    teach(m,shuffle(lesson,rng).join(' '));evaluate(i+1);
  }
  teach(m,comparison('Ald','Bela','Clea','taller',false).slice(0,3).join(' '));
  evaluate('one exception');
  // Save an independent rule snapshot before the second exception.
  const snapshot=m.consolidate().rules;
  const lengths=[];
  for(let d=2;d<=7;d++){
    const score=counts();
    for(let j=0;j<16;j++){
      const tag=k=>'Zeni'+d+'h'+j+'v'+k;
      for(let k=0;k<d;k++)teach(m,tag(k)+' is taller than '+tag(k+1)+'.');
      grade(score,say(m,'Is '+tag(0)+' taller than '+tag(d)+'?'),true);
    }
    lengths.push({d,score});
  }
  teach(m,'Dee0000 is not taller than Mia0000.');
  const directException=say(m,'Is Dee0000 taller than Mia0000?');
  evaluate('two exceptions');
  const afterSecond=say(m,'Is Zeni2h0v0 taller than Zeni2h0v2?');
  const duplicate=new Student();
  for(let i=0;i<100;i++)teach(duplicate,comparison('Zara','Beth','Theo').slice(0,3).join(' '));
  return {result,directException,lengths,afterSecond,snapshot,duplicate:duplicate.consolidate().rules};
}
// Opaque predicate IDs and no language model. Each pattern has one worked
// triangle. Further endpoint labels are kept in a private teacher table.
function lesson(seed){
  const rng=random(seed),names=shuffle(Array.from({length:36},(_,i)=>'r'+i),rng);
  const patterns=shuffle([true,false,true,false,true,false,true,false,null,null,null,null],rng);
  const known=[],teacher=new Map(),test=[],labels=new Map();
  for(const [i,p] of patterns.entries()){
    const [left,right,out]=names.slice(i*3,i*3+3);
    const noise=shuffle(Array.from({length:50},(_,j)=>j%2===0),rng);
    for(let j=0;j<58;j++){
      const a=i+'-'+j,b='b'+a,c='c'+a;
      const pair=[{a,rel:left,b,positive:true},{a:b,rel:right,b:c,positive:true}];
      const z={a,b:c,rel:out,positive:p??noise[j]};
      if(j<50){
        known.push(...pair);
        if(j===0)known.push(z);
        else teacher.set(a,z);
      }else{
        test.push(...pair);
        labels.set(a,{out,c,p});
      }
    }
  }
  return {known,teacher,test:new Evidence(test),labels};
}
function active(seed,policy){
  const {known,teacher,test,labels}=lesson(seed),rng=random(seed+2000);
  const pool=shuffle(known,rng),rows=[];
  // Round robin and random keep all patterns eligible, even after adoption.
  const first=new Evidence(pool);
  const options=shuffle(first.questions(first.consolidate()),rng);
  const cycle=[...new Set(options.map(q=>q.rule.out))];
  let block=0;
  for(let paid=0;paid<=48;paid++){
    const graph=new Evidence(pool),rules=graph.consolidate();
    if([0,12,24,48].includes(paid)){
      const stable=counts(),unreliable={answered:0,abstain:0};
      for(const [a,{out,c,p}] of labels){
        const v=test.infer(a,rules).candidates.find(h=>h.rel===out&&h.b===c)?.positive;
        if(p===null)unreliable[v==null?'abstain':'answered']++;
        else grade(stable,v,p);
      }
      rows.push({paid,stable,unreliable});
    }
    if(paid===48)break;
    // Extra baseline. Teach one pattern at a time for five labels, regardless of feedback.
    if(paid&&paid%5===0)block++;
    const q=policy==='active'?choose(graph.questions(rules)):
      policy==='block'?options.find(x=>x.rule.out===cycle[block]):
      policy==='random'?options[0]:options.find(x=>x.rule.out===cycle[paid%cycle.length]);
    assert.ok(q&&teacher.has(q.a));
    options.splice(options.findIndex(x=>x.a===q.a),1);
    pool.push(teacher.get(q.a));teacher.delete(q.a);
  }
  return rows;
}
// Oracle distances are used only to select and score test pairs.
function distances(map,start){
  const d=map.map(()=>Infinity),queue=[start];d[start]=0;
  for(const i of queue)for(const j of map[i])if(d[j]===Infinity){
    d[j]=d[i]+1;queue.push(j);
  }
  return d;
}
function targets(map,seed){
  const choices=[];
  for(let s=0;s<map.length;s++)for(const [g,dist] of distances(map,s).entries())
    if(dist>=3&&Number.isFinite(dist))choices.push({s,g,dist});
  assert.ok(choices.length>=32);
  return shuffle(choices,random(seed+3000)).slice(0,32);
}
function explore(seed,directed){
  const map=layout(seed),goals=targets(map,seed),agent=new Explorer(seed+987);
  const rows=[];
  function evaluate(world,stage){
    let success=0,shortest=0,unplanned=0;
    for(const {s,g,dist} of goals){
      const path=agent.plan(s,g);
      if(!path){unplanned++;continue}
      if(path.reduce((room,action)=>world[room][action],s)===g){
        success++;
        if(path.length===(world===map?dist:distances(world,s)[g]))shortest++;
      }
    }
    rows.push({stage,coverage:agent.coverage,success,shortest,unplanned});
  }
  let room=0;
  for(let t=0;t<=144;t++){
    if([0,24,72,144].includes(t))evaluate(map,t);
    if(t===144)break;
    const action=agent.select(room,directed),next=map[room][action];
    agent.observe(room,action,next);room=next;
  }
  evaluate(layout(seed+80000),'changed');
  return rows;
}
function run(dev){
  const seeds=(n,start)=>Array.from({length:dev?2:n},(_,i)=>start+i+(dev?20000:0));
  const result={runtime:process.version,platform:process.platform,arch:process.arch,
    plan:require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync(__dirname+'/PLAN.md')).digest('hex'),
    dev,curve:{v3:curve(Mind),v4:curve(Student)},retention:retention(),
    active:seeds(12,41001).map(seed=>({seed,active:active(seed,'active'),random:active(seed,'random'),rotate:active(seed,'rotate'),block:active(seed,'block')})),
    navigation:seeds(32,51001).map(seed=>({seed,directed:explore(seed,true),random:explore(seed,false)}))};
  return result;
}
if(require.main===module)console.log(JSON.stringify(run(process.argv.includes('--dev')),null,2));
module.exports={curve,retention,active,explore,distances,targets};
