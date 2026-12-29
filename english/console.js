'use strict';
// Run with Node 24. Optional audio output uses FFmpeg built with Flite.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const readline=require('node:readline/promises');
const {Mind,merge}=require('./mind.js');
const readBooks=require('./parallel.js');
function collect(dir,depth=0,files=[]){
  if(depth>8)throw Error('Choose a smaller folder (maximum depth 8).');
  for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const p=path.join(dir,entry.name);
    if(entry.isSymbolicLink()||entry.name.startsWith('.'))continue;
    if(entry.isDirectory())collect(p,depth+1,files);
    else if(entry.isFile()&&/\.txt$/i.test(entry.name)){
      if(files.length===24||fs.statSync(p).size>400000)throw Error('Use up to 24 short .txt files per import.');
      files.push(p);
    }
  }
  return files;
}
function speak(text,output){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'english-lab-'));
  try{
    fs.writeFileSync(path.join(dir,'utterance.txt'),text.slice(0,2000));
    const r=spawnSync('ffmpeg',['-nostdin','-v','error','-n','-f','lavfi','-i',
      'flite=textfile=utterance.txt:voice=slt','-ar','16000','-c:a','pcm_s16le','-f','wav',path.resolve(output)],
      {cwd:dir,encoding:'utf8'});
    if(r.error||r.status!==0)throw Error(r.error?.message||r.stderr||'Voice generation failed');
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
async function main(){
  const argv=process.argv.slice(2);
  const arg=name=>{const i=argv.indexOf(name);return i<0?null:argv[i+1];};
  const from=arg('--load'),out=arg('--save'),dir=arg('--read'),ask=arg('--ask'),wav=arg('--wav');
  const m=from?Mind.load(fs.readFileSync(from,'utf8')):new Mind();
  if(dir){
    const files=collect(dir);
    const docs=files.map(p=>({name:path.relative(dir,p),text:fs.readFileSync(p,'utf8')}));
    const batch=await readBooks(docs,null);
    const report=merge(m,batch.pages);
    console.log(JSON.stringify({workers:batch.workers,files:files.length,...report}));
  }
  function respond(line){
    const a=m.send(line);
    console.log(a.text);
    for(const entry of a.sources)console.log('  •',entry);
    for(const item of a.skipped)console.log('  Skipped',item);
    return a;
  }
  if(ask){
    const answer=respond(ask);
    if(wav)speak(answer.text,wav);
  }else if(!dir||argv.includes('--chat')){
    const rl=readline.createInterface({input:process.stdin,output:process.stdout});
    console.log('Teach a fact or ask a question. Enter /quit to finish.');
    try{
      while(true){
        const line=await rl.question('> ');
        if(line.trim()==='/quit')break;
        respond(line);
      }
    }finally{rl.close();}
  }
  if(out)fs.writeFileSync(out,m.save(),{flag:'wx'});
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={collect,speak};
