'use strict';
(()=>{
const $=id=>document.getElementById(id);
const set=(id,txt)=>{$(id).textContent=txt};
const el=(tag,txt='')=>{const n=document.createElement(tag);n.textContent=txt;return n};
function on(id,fn){
  $(id).onclick=()=>{try{fn()}catch(e){set('feedback',e.message)}};
}
function tab(reading){
  $('reading').hidden=!reading;$('navigation').hidden=reading;
  $('readingTab').setAttribute('aria-pressed',reading);
  $('worldTab').setAttribute('aria-pressed',!reading);
}
on('readingTab',()=>tab(true));on('worldTab',()=>tab(false));
const {Student,describe}=NGGrowth;
const initial='Nova is taller than Fern. Fern is taller than Reed.';
let reader,current,qIndex=0,starter;
const names=['Ari Ben Jen','Mira Leo Ray','Ella June Kit','Noa Jade Ivy','Finn Eve Vera','Zoe Max Ada','Eli Jo Oli','Esme Lou Lara'];
function answer(){
  const line=$('question').value.trim();
  const f=NGEnglish.parse(line,reader.terms,reader.words);
  const r=f&&f.act!=='say'?reader.answer(f):{text:'Try a short question like “Where does Sam live?”',unknown:true,sources:[]};
  set('answer',r.text);set('mode',r.unknown?'Unknown':r.inferred?'Inferred':'Direct');
  $('sources').replaceChildren(...r.sources.map(s=>el('li',s)));
}
function refresh(status){
  set('feedback',status);
  set('facts',reader.facts.size);set('factLabel',reader.facts.size===1?'fact':'facts');
  const facts=[...reader.facts.values()];
  set('starting',starter?initial:facts.slice(-2).map(f=>f.source).join(' ')||'Memory is empty.');
  set('memoryHeading',starter?'Starting facts':'Latest facts');
  $('memory').replaceChildren(...facts.map(f=>el('li',f.source)));
  $('verify').hidden=true;
  $('rules').replaceChildren();set('active','–');set('candidates','–');
  set('mode','Paused');set('answer','The lesson is too dense. Reset the reader to continue.');
  $('sources').replaceChildren();
  const {rules}=reader.consolidate();
  set('active',rules.filter(r=>r.active).length);set('candidates',rules.length);
  set('patternLabel',rules.length===1?'pattern':'patterns');
  for(const r of rules){
    const box=el('div');box.className='rule';
    const meter=el('div');meter.className='track';
    const bar=el('div');bar.style.width=(100*r.weight)+'%';
    if(!r.active)bar.style.background='#ce8b33';
    meter.append(bar);
    box.append(el('strong',describe(r)),meter,el('span',
      (r.active?'Active':'Collecting evidence')+' · '+r.yes+' yes / '+r.no+' no · '+(100*r.weight).toFixed(1)+'%'));
    $('rules').append(box);
  }
  current=reader.nextQuestion();
  if(current){$('verify').hidden=false;set('verifyText',current.text)}
  answer();
}
function reset(example){
  reader=new Student();qIndex=0;starter=example;
  if(example)reader.read(initial);
  $('question').value='Is Nova taller than Reed?';
  $('lesson').value='';refresh(example?'Waiting for a complete example.':'Reader cleared.');
}
function read(text){
  const r=reader.read(text);
  const skips=r.skipped.length?' Skipped '+r.skipped.length+' including “'+r.skipped[0].slice(0,95)+'”.':'';
  refresh('Accepted '+r.accepted.length+' statements.'+skips);
}
function cases(n,negative=false){
  const lesson=[];
  for(let i=0;i<n;i++){
    let group;
    do{
      const k=qIndex++,suffix=k<names.length?'':String(Math.floor(k/names.length));
      group=names[k%names.length].split(' ').map(t=>t+suffix);
    }while(group.some(t=>reader.terms.has(NGEnglish.key(t))));
    const [a,b,c]=group;
    lesson.push(a+' is taller than '+b+'. '+b+' is taller than '+c+'. '+a+' is '+(negative?'not ':'')+'taller than '+c+'.');
  }
  $('lesson').value=lesson.join('\n');read($('lesson').value);
}
$('ask').onsubmit=e=>{e.preventDefault();try{answer()}catch(e){set('feedback',e.message)}};
on('six',()=>cases(6));on('one',()=>cases(1));on('counter',()=>cases(1,true));
on('yes',()=>{if(reader.verify(current,true))refresh('Recorded a positive example.')});
on('no',()=>{if(reader.verify(current,false))refresh('Recorded a negative example.')});
on('read',()=>read($('lesson').value));
on('reset',()=>{if(confirm('Replace this memory with the starting facts?'))reset(true)});
on('empty',()=>{if(confirm('Clear all facts from this tab?'))reset(false)});
on('save',()=>{
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([reader.save()],{type:'application/json'}));
  a.download='neurogenesis-growth-memory.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
});
on('load',()=>$('file').click());
$('file').onchange=async()=>{
  try{
    const file=$('file').files[0];if(!file)return;
    if(file.size>4000000)throw Error('Memory file too large.');
    const candidate=Student.load(await file.text());
    candidate.nextQuestion();
    if(!reader.facts.size||confirm('Replace this tab’s memory with the loaded file?')){
      reader=candidate;starter=false;refresh('Loaded memory.');
    }
  }catch(e){set('feedback','Could not load memory. '+e.message)}
  $('file').value='';
};
reset(true);

const {Explorer,layout}=NGWorld;
let seed=740,map,agent,room;
for(let i=0;i<24;i++)$('goal').add(new Option(i,i));
$('goal').value='17';
const doors=['A','B','C'];
function paint(note=''){
  const goal=Number($('goal').value),path=agent.plan(room,goal);
  const proposed=[],known=new Set([room]);
  let i=room;
  for(const a of path||[]){const next=agent.rows.get(i)[a];proposed.push([i,next]);i=next}
  // Draw only observed transitions. The visual arrangement is independent of the world.
  const point=n=>[46+(n%6)*74,46+Math.floor(n/6)*82];
  function link(from,to,route){
    const [x,y]=point(from),[u,v]=point(to);
    return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+(route?'#ffd484':'#a2daca')+'" stroke-width="'+(route?4:1.2)+'" opacity="'+(route?1:.24)+'"/>';
  }
  let lines='',dots='';
  for(const [x,row] of agent.rows){
    known.add(x);
    for(const y of row)if(y!==null){known.add(y);lines+=link(x,y,false)}
  }
  for(const [a,b] of proposed)lines+=link(a,b,true);
  for(let n=0;n<24;n++){
    const [x,y]=point(n),color=n===room?'#baf6d1':n===goal?'#ffd484':known.has(n)?'#6b938c':'#224845';
    dots+='<circle cx="'+x+'" cy="'+y+'" r="19" fill="'+color+'"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" font-size="14" font-family="monospace" fill="'+(known.has(n)||n===goal?'#072c2a':'#adcec2')+'">'+n+'</text>';
  }
  $('world').innerHTML='<svg viewBox="0 0 462 338" role="img" aria-label="Learned connections between numbered rooms">'+lines+dots+'</svg>';
  set('worldID','Map '+seed);set('steps',agent.steps);set('coverage',agent.coverage);
  set('routeText',!path?'No known route from '+room+' to '+goal+'.':!path.length?'Already in room '+room+'.':
    [room,...proposed.map(x=>x[1])].join(' → ')+' · Doors '+path.map(x=>doors[x]).join(' '));
  $('travel').disabled=!path?.length;
  set('state',note);
}
function start(){agent=new Explorer(seed+987);map=layout(seed);room=0;paint()}
function move(a){
  const next=map[room][a];
  agent.observe(room,a,next);room=next;
}
function steps(n){
  let last='';
  for(let j=0;j<n;j++){
    const a=agent.select(room,$('strategy').value==='directed');
    last='Room '+room+' · Door '+doors[a];move(a);
  }
  paint(last+' led to room '+room+'.');
}
on('travel',()=>{
  const path=agent.plan(room,Number($('goal').value));
  for(const a of path||[]){
    const expected=agent.rows.get(room)[a];move(a);
    if(room!==expected){paint('The door moved. Learned its new destination and stopped.');return}
  }
  paint('Reached the goal in '+path.length+' steps.');
});
$('goal').onchange=()=>paint();$('strategy').onchange=start;
on('again',start);on('new',()=>{seed++;start()});
on('change',()=>{map=layout(++seed);paint('The doors have moved. Predictions still use the previous map.')});
on('step',()=>steps(1));on('many',()=>steps(24));on('fast',()=>steps(144));
start();
})();
