'use strict';
const $=id=>document.getElementById(id);
const {Mind,merge}=NGEnglish;
const sample=[
  ['Classes and needs','A dog is an animal. Animals need food. Max is a dog.',['Does Max need food?','What is Max?','Why?']],
  ['Following a rule','If someone has a pass, they can enter the library. If someone can enter the library, they can borrow books. Maya has a pass.',['Can Maya borrow books?','How can Tim borrow books?','Why?']],
  ['Reading a story','Tess lives in Lisbon. She likes oranges. Lisbon is in Portugal.',['Where does Tess live?','Who likes oranges?','Is Tess in Portugal?']],
  ['Learn a comparison','Example: Ali is taller than Tim, Tim is taller than Kay, so Ali is taller than Kay. Noa is taller than Fenn. Fenn is taller than Joe.',['Is Noa taller than Joe?','Why?']],
  ['Exceptions','Birds can fly. Penguins are birds. Penguins cannot fly. Pip is a penguin.',['Can Pip fly?','Can birds fly?','Why?']]
];
const storageKey='ng.english.v3.memory';
let brain=new Mind(),current=0,voiceOn=false,reading=false;
function status(s){$('status').textContent=s;}
function el(tag,txt='',cls=''){const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e;}
function btn(text,fn,cls=''){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
function updateStorage(){
  try{
    if(brain.facts.size+brain.rules.size)localStorage.setItem(storageKey,brain.save());
    else localStorage.removeItem(storageKey);
    $('stored').textContent='Saved in this browser. Export a copy to keep or move it.';
  }catch{$('stored').textContent='Browser saving unavailable. Use Save memory to keep a copy.';}
}
function showMemory(){
  $('facts').textContent=brain.facts.size;
  $('rules').textContent=brain.rules.size;
  const feed=$('feed');feed.replaceChildren();
  const search=$('filter').value.toLowerCase();
  const facts=[...brain.facts.values(),...brain.rules.values()].reverse();
  const matches=facts.filter(f=>(f.line||f.source).toLowerCase().includes(search));
  for(const f of matches.slice(0,200)){
    const row=el('div','','item');
    const remove=btn('×',()=>{
      if(f.line){
        brain.rules.delete(f.id);
        if(f.skill)brain.skills.rows=brain.skills.rows.filter(row=>row.obj!==f.skill);
      }else brain.drop(f.id);
      brain.previous=null;
      updateStorage();showMemory();status('Memory removed. Earlier chat messages are unchanged.');
    },'bare');
    remove.setAttribute('aria-label','Forget '+(f.line||f.source));
    const label=el('span',f.line?(f.origin?f.origin+' · ':'')+f.line:f.source);
    row.append(label,remove);feed.append(row);
  }
  if(matches.length>200)feed.append(el('small','Showing 200 matching entries. Narrow your search to see others.'));
  if(!matches.length){
    const p=el('p',search?'No matching entries.':'Your first lesson will appear here. You can inspect each sentence or forget it later.','small');p.id='empty';feed.append(p);
  }
}
function refresh(){showMemory();updateStorage();}
function speech(s){
  if(!('speechSynthesis' in window)){status('Speech is unavailable in this browser.');return false;}
  const synth=window.speechSynthesis;synth.cancel();
  const voiced=synth.getVoices().filter(v=>v.localService&&/^en(?:$|[-_])/i.test(v.lang));
  const voice=voiced.find(v=>v.lang==='en-GB')||voiced[0];
  if(!voice){status('No local English voice found. Install an English voice or try another browser.');return false;}
  const u=new SpeechSynthesisUtterance(s.slice(0,900));u.lang=voice.lang;u.voice=voice;u.rate=.97;
  u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))status('Speech failed. Check your device’s English voice.');};
  synth.speak(u);return true;
}
if('speechSynthesis' in window)window.speechSynthesis.getVoices();
$('voice').onclick=()=>{
  if(voiceOn){window.speechSynthesis.cancel();voiceOn=false;}
  else voiceOn=speech('Hello! I am ready to learn.');
  $('voiceText').textContent=voiceOn?'Voice on':'Voice off';$('voice').setAttribute('aria-pressed',String(voiceOn));
};
function scroll(){
  const c=$('conversation');c.scrollTop=c.scrollHeight;
  while(c.children.length>90)c.children[1].remove();
}
function message(text){
  $('start').hidden=true;$('conversation').append(el('div',text.length>1100?text.slice(0,1100)+'…':text,'msg mine'));
}
function details(container,label,items){
  if(!items?.length)return;
  const d=el('details');d.append(el('summary',label+' ('+items.length+')'));
  const list=el('ol');for(const line of items.slice(0,100))list.append(el('li',line));
  d.append(list);if(items.length>100)d.append(el('small','Showing the first 100.'));
  container.append(d);
}
function reply(r){
  const outer=el('div','','msg theirs'),body=el('div','','body');
  outer.append(document.querySelector('.brand .icon').cloneNode(true),body);
  body.append(el('p',r.text));
  details(body,'Evidence',r.sources);
  details(body,'Skipped sentences',r.skipped);
  details(body,'Conflicts or full memory',r.conflicts);
  const controls=el('div','','row');
  controls.append(btn('Listen',()=>speech(r.text),'bare'));
  if(r.inferred)controls.append(el('small','Inferred from memory'));
  if(r.workers!=null)controls.append(el('small',r.workers===0?'Local reader':r.workers+' reading worker'+(r.workers===1?'':'s')));
  body.append(controls);$('conversation').append(outer);
  $('spikes').textContent=(r.spikes||0).toLocaleString('en-GB');
  if(voiceOn)speech(r.text);
  scroll();
}
function choices(items){
  $('choices').replaceChildren();
  for(const q of items)$('choices').append(btn(q,()=>submit(q)));
}
function submit(value){
  const text=value.trim();
  if(!text||reading)return;
  const r=brain.send(text);
  message(text);reply(r);refresh();$('input').value='';$('input').style.height='';
  if(r.inferred||r.sources.length)choices(['Why?','What can you do?']);
  else if(r.accepted.length&&brain.focus)choices(['Tell me about '+brain.focus+'.','What can you do?']);
  else choices([]);
  scroll();
}
$('composer').onsubmit=e=>{e.preventDefault();submit($('input').value);};
$('input').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit(e.target.value);}};
$('input').oninput=e=>{const t=e.target;t.style.height='auto';t.style.height=Math.min(130,t.scrollHeight)+'px';};
function example(){
  $('topic').textContent=sample[current][0];$('quote').textContent=sample[current][1];
}
$('next').onclick=()=>{current=(current+1)%sample.length;example();};
$('demo').onclick=()=>{
  const [,text,prompts]=sample[current];submit(text);choices(prompts);scroll();
};
$('help').onclick=()=>$('manual').showModal();
$('ok').onclick=()=>$('manual').close();
$('filter').oninput=showMemory;
$('memoryOpen').onclick=()=>$('memory').scrollIntoView({behavior:'smooth'});
function clearChat(){
  if('speechSynthesis' in window)window.speechSynthesis.cancel();
  brain.focus='';brain.previous=null;$('conversation').replaceChildren($('start'));
  $('start').hidden=false;$('input').value='';$('filter').value='';$('spikes').textContent=0;
  choices([]);showMemory();window.scrollTo(0,0);
}
$('back').onclick=()=>{clearChat();status('New conversation. Your memory is still here.');};
$('reset').onclick=()=>{
  if(confirm('Forget every fact, rule and conversation on this page?')){
    brain=new Mind();clearChat();refresh();status('Memory cleared.');
  }
};
$('save').onclick=()=>{
  const a=el('a');a.href=URL.createObjectURL(new Blob([brain.save()],{type:'application/json'}));
  a.download='neurogenesis-english-memory.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
$('load').onclick=()=>$('upload').click();
$('upload').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    if(f.size>4000000)throw Error('Size');
    const candidate=Mind.load(await f.text());
    if(brain.facts.size+brain.rules.size&&!confirm('Replace this memory with the saved copy?'))return;
    brain=candidate;clearChat();refresh();status('Memory loaded.');
  }catch{status('Invalid memory file. I kept your current memory.');}
  finally{e.target.value='';}
};
$('open').onclick=()=>$('reader').showModal();
$('close').onclick=()=>$('reader').close();
$('example').onclick=()=>$('book').value=sample[2][1];
$('reader').oncancel=e=>{if(reading)e.preventDefault();};
$('read').onclick=async()=>{
  if(reading)return;
  const files=Array.from($('files').files),typed=$('book').value.trim();
  if(!files.length&&!typed){$('fileinfo').textContent='Paste a passage or choose a text file first.';return;}
  if(files.length+Number(!!typed)>24||files.some(f=>!f.name.toLowerCase().endsWith('.txt')||f.size>400000)){
    $('fileinfo').textContent='Use up to 24 short .txt documents, including a pasted passage.';return;
  }
  reading=true;$('read').disabled=$('close').disabled=true;
  $('fileinfo').textContent='Reading documents…';
  let url;
  try{
    const docs=await Promise.all(files.map(async f=>({name:f.name,text:await f.text()})));
    if(typed)docs.unshift({name:'',text:typed});
    if(docs.some(d=>d.text.length>100000))throw Error('Please split texts longer than 100,000 characters.');
    const src=$('engine').textContent+'\nself.onmessage=e=>{try{self.postMessage(NGEnglish.scan(e.data))}catch(err){self.postMessage({error:err.message})}}';
    url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
    let batch;
    try{batch=await readBooks(docs,url);}catch{batch=await readBooks(docs,null);}
    const next=Mind.load(brain.save());
    const report=merge(next,batch.pages);
    brain=next;refresh();
    $('reader').close();$('book').value='';$('files').value='';
    message('Read '+docs.length+' document'+(docs.length===1?'':'s')+(typed?'\n'+typed.slice(0,240):''));
    reply({...report,workers:batch.workers,text:'I accepted '+report.count+' fact or rule '+(report.count===1?'entry':'entries')+'. '+(report.count?'Ask me about the text.':'Try shorter sentences.')});
    choices([]);scroll();
    $('fileinfo').textContent='Each text can have up to 100,000 characters.';
  }catch(err){$('fileinfo').textContent='Couldn’t read these files. '+err.message;}
  finally{if(url)URL.revokeObjectURL(url);reading=false;$('read').disabled=$('close').disabled=false;}
};
try{
  const saved=localStorage.getItem(storageKey);
  if(saved)brain=Mind.load(saved);
  $('stored').textContent='Local browser memory. Save a copy before moving devices.';
}catch{$('stored').textContent='No saved memory loaded. Export a copy to keep it.';}
example();showMemory();
