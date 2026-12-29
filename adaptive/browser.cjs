const {chromium}=require('playwright'), assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
 try{
 for(const [width,height] of [[1380,920],[390,844]]){
 const p=await b.newPage({viewport:{width,height}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
 await p.goto(require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../NeuroGenesis-Adaptive.html')).href);
 const t=id=>p.locator('#'+id).textContent(),click=id=>p.locator('#'+id).click();
 const expect=async(id,value)=>assert.equal(await t(id),value);
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/lab'+width+'.png',fullPage:true});
 assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
 await expect('status','Inferred'); await click('reveal');assert.ok((await t('report')).startsWith('Correct.'));
 await click('flip');await click('reveal');assert.ok((await t('report')).startsWith('Incorrect.'));
 await click('teach');await expect('status','Recalled');await click('reveal');assert.ok((await t('report')).startsWith('Correct.'));
 await click('loop');await expect('status','Context lost');await click('loop');await expect('status','Recalled');
 await click('cap');assert.ok(Number(await t('lost'))>0);await click('clear');await expect('steps','0');
 await p.selectOption('#size','6');await expect('status','Inferred');await click('reveal');assert.ok((await t('report')).startsWith('Correct.'));
 await p.selectOption('#size','8');await expect('status','Uncertain');await click('reveal');assert.ok((await t('report')).startsWith('Uncertain. Top choice'));
 await click('ask1');await expect('status','Recalled');await click('new');assert.ok(!errors.length,errors.join(','));
 console.log('passed',width);await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
