const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
test('UI handlers in a simulated DOM',()=>{
  const elements={};
  const ctx=new Proxy({},{get:()=>()=>{}});
  function register(html) {
    for(const [,id] of html.matchAll(/ id="([^"]+)"/g))
      elements[id]={insertAdjacentHTML:(_,s)=>register(s),value:'42',checkValidity:()=>true,
        clientWidth:340,clientHeight:250,getContext:()=>ctx,selectedIndex:0,
        options:Array(4).fill({text:'object'})};
  }
  register(fs.readFileSync('index.html','utf8'));
  const env=vm.createContext({window:{addEventListener(){}},document:{getElementById:id=>elements[id]},
    structuredClone,confirm:()=>true,requestAnimationFrame(){},cancelAnimationFrame(){},
    clearInterval,setInterval,performance});
  for(const path of ['brain.js','ui.js']) vm.runInContext(fs.readFileSync(path,'utf8'),env);
  for(const id of ['test','train']) elements[id].onclick();
  assert.equal(elements.accuracy.textContent,'100%');
  for(const id of ['sleep','teach','probe','flip','step','run','run']) elements[id].onclick();
  assert.equal(elements.count.textContent,131);
  elements.reset.onclick();assert.equal(elements.count.textContent,0);
});
