// Generate a self-contained, trained demonstration without changing the research defaults.
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');
const html=read('index.html')
  .replace(/<script src="(brain|ui).js"><\/script>/g,(_,name)=>'<script>'+read(name+'.js')+'</script>')
  .replace('legacy/neurogenesis_brain_lab.html','https://github.com/compsmart/neurogenesis/tree/main/legacy')
  .replace('</body>',"<script>advance(128); test();</script></body>");
fs.writeFileSync('NeuroGenesis.html',html);
