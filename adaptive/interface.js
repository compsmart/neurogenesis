'use strict';
const $=id=>document.getElementById(id);
const letter=i=>String.fromCharCode(65+i);
const pct=p=>(100*p).toFixed(1)+'%';
let n, bank, targets, chosen, query, output, evidence, pulse;
function fresh(){
  bank=new Bank(n,$('cap').checked?4:2*n);
}
function report(s){$('report').textContent=s;}
function diagram(){
  const h=46+44*n, y=i=>46+44*i;
  const path=(i,j,hi,dashed=false)=>'<path d="M66 '+y(i)+' C185 '+y(i)+' 226 '+y(j)+' 344 '+y(j)+'" fill="none" stroke="'+(hi?'#adf4da':'#72a5b7')+'" stroke-width="'+(hi?3.5:2)+'" '+(dashed?'stroke-dasharray="6 6"':'')+'/>';
  const badge=(i,x,label,hi)=>'<circle cx="'+x+'" cy="'+y(i)+'" r="15" fill="'+(hi?'#adf4da':'#193a45')+'" stroke="'+(hi?'#95edd0':'#527887')+'"/><text x="'+x+'" y="'+(y(i)+5)+'" text-anchor="middle" fill="'+(hi?'#0c312b':'#d6ecf1')+'" font-size="15" font-weight="600">'+label+'</text>';
  const guess=output.best, confident=output.probs[guess]>=.75;
  let svg='<g font-size="10" letter-spacing="1.5" text-anchor="middle" fill="#a2c2cc"><text x="50" y="13">CUE</text><text x="360" y="13">ACTION</text></g>';
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    if(evidence[i][j])svg+=path(i,j,i===query);
  }
  if(confident&&!evidence[query][guess])svg+=path(query,guess,true,true);
  for(let i=0;i<n;i++)svg+=badge(i,50,i+1,i===query)+badge(i,360,letter(i),confident&&guess===i);
  $('view').setAttribute('viewBox','0 0 410 '+h);
  $('view').innerHTML=svg;
}
function render(){
  const delay=+$('delay').value;
  $('ticks').textContent=delay+' ticks';
  pulse=ring(delay,$('loop').checked);
  evidence=bank.replay(pulse);
  output=predict(weights,evidence,query);
  const known=evidence[query].some(Boolean);
  const best=output.best, sure=output.probs[best]>=.75;
  const empty=!evidence.flat().some(Boolean);
  $('status').textContent=!pulse?'Context lost':empty?'No pairs':known?'Recalled':sure?'Inferred':'Uncertain';
  const unique=output.probs.filter(x=>x===output.probs[best]).length===1;
  $('answer').textContent='Cue '+(query+1)+' → '+(unique?letter(best)+' · '+pct(output.probs[best]):'uncertain');
  $('note').textContent=!pulse?'The cue faded before the object arrived. Re-enable the loop to recover the stored links.':empty?'No complete pairs available for replay.':known?'The solid line follows a pair already in memory.':sure?'The dashed line is a prediction from the other pairs. Check it against the hidden response.':'No action reaches 75%. Teach another pair to supply more evidence.';
  $('steps').textContent=bank.steps;
  $('slots').textContent=bank.rows.length+' / '+bank.slots;
  $('lost').textContent=bank.evicted;
  $('rates').innerHTML=output.cells.map((counts,i)=>'<div class="rates"><span>'+letter(i)+'</span><div class="dots">'+counts.map(c=>'<i title="'+c+' spikes" style="background:rgba(9,113,99,'+(.085+.91*c/8)+')"></i>').join('')+'</div><b>'+pct(output.probs[i])+'</b></div>').join('');
  diagram();
}
function rows(){
  $('pairs').innerHTML=targets.map((v,i)=>'<div class="pair '+(i===query?'query':'')+'"><span class="src">'+(i+1)+'</span> → <select id="target'+i+'" aria-label="Response for cue '+(i+1)+'">'+targets.map((_,j)=>'<option value="'+j+'" '+(j===v?'selected':'')+'>'+letter(j)+'</option>').join('')+'</select><label><input id="use'+i+'" type="checkbox" '+(chosen[i]?'checked':'')+'>Train</label><button class="push check" id="ask'+i+'" aria-pressed="'+(i===query)+'">'+(i===query?'Querying':'Query')+'</button></div>').join('');
  targets.forEach((v,i)=>{
    $('target'+i).onchange=e=>{targets[i]=+e.target.value;report('Response edited. The circuit has received no feedback yet.');};
    $('use'+i).onchange=e=>{chosen[i]=e.target.checked;report('Train selected rebuilds memory using the checked rows.');};
    $('ask'+i).onclick=()=>{query=i;rows();render();report('Reading cue '+(i+1)+' with learning paused.');};
  });
}
function teach(indices){
  const before=bank.steps, wins=bank.wins;
  const active=ring(+$('delay').value,$('loop').checked);
  for(let t=0;t<n;t++)for(const i of indices){
    bank.train(0,i,a=>a===i,active);
    bank.train(1,i,a=>a===targets[i],active);
  }
  render();
  report(!active?'The loop is off and the context faded. No training took place.':!indices.length?'No rows selected.':(bank.wins-wins)+' rewards from '+(bank.steps-before)+' trials. '+(bank.evicted?'Old cells were reused.':'Inspect the solid lines for recalled pairs.'));
}
function train(){
  if(!ring(+$('delay').value,$('loop').checked)){
    report('Context faded. Enable the loop or reduce the delay before training.');return;
  }
  fresh();teach(targets.map((_,i)=>i).filter(i=>chosen[i]));
}
function puzzle(first=false){
  n=+$('size').value;
  query=n-1;
  targets=Array.from({length:n},(_,i)=>i);
  for(let i=n-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [targets[i],targets[j]]=[targets[j],targets[i]];
  }
  if(first)targets=[2,0,3,1];
  chosen=targets.map((_,i)=>i!==query);
  $('loop').checked=true;$('cap').checked=false;
  rows();train();
  report('Cue '+n+' was left out of training. Check its predicted response or introduce an exception.');
}
$('train').onclick=train;
$('new').onclick=$('size').onchange=()=>puzzle();
$('clear').onclick=()=>{fresh();render();report('Binding cells cleared. The shared predictor stays trained.');};
$('teach').onclick=()=>{
  if(pulse){chosen[query]=true;rows();}
  teach([query]);
};
$('flip').onclick=()=>{
  const source=output.best;
  targets[query]=(source+1)%n;chosen[query]=false;
  rows();report('The correct action is now '+letter(targets[query])+'. Check the current answer, then teach the queried pair.');
};
$('reveal').onclick=()=>{
  const p=output.probs[output.best];
  const unique=output.probs.filter(v=>v===p).length===1;
  const verdict=p<.75?(unique?'Uncertain. Top choice '+letter(output.best)+' at '+pct(p)+'.':'Uncertain. Several actions tied.'):output.best===targets[query]?'Correct.':'Incorrect.';
  report(verdict+' The current target for cue '+(query+1)+' is '+letter(targets[query])+'. No weights changed.');
};
$('delay').oninput=$('loop').onchange=()=>{render();report('Frozen replay at the new delay. Training weights are unchanged.');};
$('cap').onchange=()=>{
  if(!pulse){$('cap').checked=!$('cap').checked;report('Restore the context before changing capacity.');return;}
  train();
};
puzzle(true);
