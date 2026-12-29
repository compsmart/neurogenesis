'use strict';
const $=id=>document.getElementById(id);
const names=['Left','Stay','Right'], shapes=['●','▲','■','◆'], contexts=['Day','Night'];
let lab=new NG.Lab(), timer, animation, selected=-1, active=[], points=[];
const percent=x=>Math.round(100*x)+'%';
const settings=[
  ['rate','Learning',.1,.001],['explore','Exploration',1,.01],
  ['noise','Dropout',1,.01],['delay','Cue delay',64,1],['lag','Reward lag',64,1]
];
for(const [id,label,max,step] of settings) {
  $('params').insertAdjacentHTML('beforeend','<label class="field">'+label+'<input type="range" id="'+id+'" min="0" max="'+max+'" step="'+step+'"><output id="'+id+'V"></output></label>');
  $(id).oninput=()=>{
    lab.options[id]=+$(id).value;
    $(id+'V').value=$(id).value;
    $('accuracy').textContent='—';
  };
}
for(const id of ['memory','trace']) $(id).onchange=()=>{
  lab.options[id]=$(id).checked; $('accuracy').textContent='—';
};
function canvas(id) {
  const el=$(id), w=el.clientWidth,h=el.clientHeight,d=window.devicePixelRatio||1;
  el.width=w*d; el.height=h*d;
  const g=el.getContext('2d'); g.scale(d,d);
  return {g,w,h};
}
function network() {
  const {g,w,h}=canvas('net');
  points=[];
  for(const [start,n,x,columns,colour,title] of [
    [0,48,.12,4,'#f9bb77','Sensory'],[48,64,.43,8,'#6ae1ca','Binding'],
    [112,8,.655,1,'#ff8493','Inhibit'],[120,30,.89,5,'#bca7ff','Motor']
  ]) {
    g.font='12px system-ui';g.textAlign='center';g.fillStyle=colour;g.fillText(title,x*w,25);
    for(let i=0;i<n;i++) {
      const col=i%columns, row=Math.floor(i/columns);
      const y=start===120 ? (Math.floor(i/10)+.42+.16*(row%2))/3 : (row+.5)/(n/columns);
      points.push({x:x*w+(col-(columns-1)/2)*Math.min(14,w*.031),
        y:45+(h-65)*y+Math.sin(i*17)*3,colour});
    }
  }
  let links=0,sum=0;
  lab.brain.edges.forEach((s,k)=>{
    const focus=selected===s.from||selected===s.to;
    if(focus){links++;sum+=s.w;}
    if(selected>=0?!focus:k%13!==0) return;
    const a=points[s.from],b=points[s.to];
    g.globalAlpha=focus?.8:active[s.from]?.44:.085;
    g.lineWidth=focus?1+Math.abs(s.w)*3:.8;
    g.strokeStyle=a.colour;g.beginPath();g.moveTo(a.x,a.y);
    g.bezierCurveTo(a.x+30,a.y,b.x-30,b.y,b.x,b.y);g.stroke();
  });
  points.forEach((p,i)=>{
    g.globalAlpha=active[i]||selected===i?1:.78;
    g.fillStyle=active[i]?'white':p.colour;
    g.shadowColor=p.colour;g.shadowBlur=active[i]?14:0;
    g.beginPath();g.arc(p.x,p.y,active[i]?5:3.3,0,Math.PI*2);g.fill();
    if(i===selected){g.lineWidth=2;g.strokeStyle='white';g.stroke();}
  });
  $('inspect').textContent=selected<0?'150 cells · '+lab.brain.edges.length+' synapses · Select a cell to inspect its links. White dots show spikes.':
    'Cell '+selected+' · '+links+' links · summed weight '+sum.toFixed(3)+' · '+(active[selected]?'firing':'quiet');
}
$('net').onclick=e=>{
  let best=16, id=-1;
  points.forEach((p,i)=>{const d=Math.hypot(e.offsetX-p.x,e.offsetY-p.y);if(d<best){best=d;id=i;}});
  selected=selected===id?-1:id; network();
};
function chart(){
  const {g,w,h}=canvas('chart');
  const y=v=>h-20-(h-38)*v;
  for(const v of [0,1/3,1]){
    g.strokeStyle=v===1/3?'#dc995a':'#dce3df';g.fillStyle='#617573';
    g.fillText(percent(v),0,y(v)+4);g.beginPath();g.moveTo(36,y(v));g.lineTo(w,y(v));g.stroke();
  }
  g.strokeStyle='#10745e';g.lineWidth=2.5;g.beginPath();
  lab.log.forEach((r,i)=>{
    const block=lab.log.slice(Math.max(0,i-31),i+1);
    g.lineTo(36+i*(w-38)/Math.max(31,lab.log.length-1),y(block.filter(a=>a.reward>0).length/block.length));
  });g.stroke();
  if(!lab.log.length) g.fillText('Train to plot rewards',50,y(.65));
}
function show(r){
  cancelAnimationFrame(animation); active=[];
  const block=lab.log.slice(-32);
  $('count').textContent=lab.trials;
  $('total').textContent=lab.brain.spikes.toLocaleString();
  $('wins').textContent=block.length?percent(block.filter(a=>a.reward>0).length/block.length):'—';
  $('symbol').textContent=r?shapes[r.symbol]:'◇';
  $('event').textContent=r?contexts[r.context]+' → '+$('shape').options[r.symbol].text:'Waiting for a trial';
  $('votes').innerHTML=names.map((name,k)=>{
    const v=r?.votes[k]||0;
    return '<div class="vote '+(k===r?.action?'win':'')+'">'+name+'<div class="track"><i style="width:'+percent(v/Math.max(1,...(r?.votes||[])))+'"></i></div>'+v+'</div>';
  }).join('');
  $('result').textContent=r?names[r.action]+(r.reward==null?' · Probe only':r.reward>0?' · Reward +1':' · Reward −1'):'No action yet';
  $('history').textContent=lab.log.slice(-10).reverse().map(e=>[e.trial,contexts[e.context],shapes[e.symbol],names[e.action],e.reward].join('  ')).join('\n');
  chart(); network();
  if(r?.frames?.length) {
    const start=performance.now();
    function play(t){
      const i=Math.floor((t-start)/24);
      active=r.frames[i]||[];network();
      if(i<r.frames.length) animation=requestAnimationFrame(play);
    }
    animation=requestAnimationFrame(play);
  }
}
function stop(){
  clearInterval(timer);timer=null;$('run').textContent='Run live';$('badge').textContent='Ready';
}
function sync(){
  stop();selected=-1;
  for(const [id] of settings){$(id).value=lab.options[id];$(id+'V').value=lab.options[id];}
  for(const id of ['memory','trace']) $(id).checked=lab.options[id];
  $('seed').value=lab.seed;$('accuracy').textContent='—';$('note').textContent='';
  show(lab.log.at(-1));
}
function advance(n){
  for(let i=1;i<n;i++) lab.trial();
  show(lab.trial(undefined,null,true));
  $('accuracy').textContent='—';$('note').textContent='Rule '+(lab.world.shift+1)+' · Reward prediction error '+lab.error.toFixed(2);
}
$('step').onclick=()=>{stop();advance(1);};
$('run').onclick=()=>{
  if(timer) return stop();
  $('run').textContent='Pause';$('badge').textContent='Running';advance(1);timer=setInterval(()=>advance(1),780);
};
$('train').onclick=()=>{stop();advance(128);test();};
function test(){
  stop();const score=lab.evaluate();
  $('accuracy').textContent=percent(score);
  $('note').textContent=Math.round(score*24)+' / 24 correct · held-out background · frozen weights';
}
$('test').onclick=test;
$('flip').onclick=()=>{stop();lab.reverse();sync();test();};
$('sleep').onclick=()=>{
  stop();const before=lab.replays;lab.replay();show(lab.log.at(-1));test();
  $('note').textContent+=' · '+(lab.replays-before)+' replays';
};
function manual(teach){
  stop();
  const o={symbol:$('shape').selectedIndex,context:$('context').selectedIndex,texture:0};
  if(teach){
    const target=$('target').selectedIndex;
    const r=lab.trial(o,action=>action===target?1:-1,true);
    show(r);$('accuracy').textContent='—';$('note').textContent='Manual reward applied';
  } else {
    const b=NG.Lab.load(lab.save()).brain;
    show({...o,...b.decide(o,{...lab.options,record:true,explore:0})});
    $('note').textContent='Probe only · learning paused';
  }
}
$('teach').onclick=()=>manual(true);$('probe').onclick=()=>manual(false);
$('reset').onclick=$('new').onclick=()=>{
  stop();
  if(!$('seed').value||!$('seed').checkValidity()) return $('seed').reportValidity();
  if(!lab.trials||confirm('Discard the current brain and restore default settings?')){
    lab=new NG.Lab(+$('seed').value);sync();
  }
};
$('save').onclick=()=>{
  stop();const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([lab.save()],{type:'application/json'}));
  a.download='brain-'+lab.seed+'-'+lab.trials+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
$('load').onclick=()=>{stop();$('file').click();};
$('file').onchange=async()=>{
  const f=$('file').files[0];if(!f)return;
  try {
    if(f.size>1500000) throw Error('File too large');
    const next=NG.Lab.load(await f.text());
    if(!lab.trials||confirm('Replace the current brain with this snapshot?')){lab=next;sync();}
  } catch { $('note').textContent='Invalid snapshot. The current brain was kept.'; }
  $('file').value='';
};
window.addEventListener('resize',()=>{network();chart();});sync();
