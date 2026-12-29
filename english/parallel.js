'use strict';
// Each worker reads one whole document at a time. Merge only in input order.
async function readBooks(docs, workerURL, limit=4){
  const node=typeof module!=='undefined'&&module.exports;
  if(!docs.length||docs.length>24||docs.some(d=>typeof d.text!=='string'||d.text.length>100000))
    throw Error('Choose 1 to 24 texts up to 100,000 characters each.');
  const WorkerClass=node?require('node:worker_threads').Worker:globalThis.Worker;
  let next=0;
  const pages=new Array(docs.length);
  const count=Math.max(1,Math.min(4,limit,docs.length));
  if(!WorkerClass||!node&&!workerURL){
    const engine=node?require('./mind.js'):NGEnglish;
    return {pages:docs.map(d=>({name:d.name,result:engine.scan(d.text)})),workers:0};
  }
  async function run(){
    const w=node?new WorkerClass(__filename):new WorkerClass(workerURL);
    try{
      while(next<docs.length){
        const index=next++,doc=docs[index];
        const result=await new Promise((resolve,reject)=>{
          if(node){w.once('message',resolve);w.once('error',reject);}
          else{w.onmessage=e=>resolve(e.data);w.onerror=()=>reject(Error('Reading worker failed'));}
          w.postMessage(doc.text);
        });
        if(node)w.removeAllListeners('error');
        if(result.error)throw Error(result.error);
        pages[index]={name:doc.name,result};
      }
    }finally{await w.terminate();}
  }
  await Promise.all(Array.from({length:count},run));
  return {pages,workers:count};
}
if(typeof module!=='undefined'&&module.exports){
  const {isMainThread,parentPort}=require('node:worker_threads');
  if(!isMainThread){
    const {scan}=require('./mind.js');
    parentPort.on('message',text=>parentPort.postMessage(scan(text)));
  }
  module.exports=readBooks;
}
