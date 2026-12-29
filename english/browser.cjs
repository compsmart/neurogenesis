const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    for(const [width,height] of [[1370,910],[390,844]]){
      const page=await browser.newPage({viewport:{width,height}}),errors=[];
      page.setDefaultTimeout(5000);
      page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
      page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Network request');});
      page.on('dialog',async d=>d.accept());
      const click=id=>page.locator('#'+id).click(),text=id=>page.locator('#'+id).textContent();
      const last=()=>page.locator('.body p').last().textContent();
      const say=async q=>{await page.fill('#input',q);await click('send');};
      const shot=async label=>{if(process.env.SHOTS)await page.screenshot({path:path.join(process.env.SHOTS,label+width+'.png')});};
      await page.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../NeuroGenesis-English.html')).href);
      assert.equal(await page.evaluate(()=>document.body.scrollWidth),width);
      await shot('start');
      assert.equal(await text('facts'),'0');
      await click('demo');await page.locator('#choices button').first().click();
      assert.equal(await last(),'Yes, Max needs food.');await page.locator('summary').first().click();await shot('answer');
      assert.equal(await text('facts'),'3');
      await page.reload();await say('Does Max need food?');assert.equal(await last(),'Yes, Max needs food.');
      await click('open');
      const books=['If someone has a ticket, they can board the train.','If someone can board the train, they can travel.','Mina has a ticket. Mina lives in London.','Mina lives in Paris.'];
      await page.setInputFiles('#files',books.map((s,i)=>({name:'Book'+i+'.txt',mimeType:'text/plain',buffer:Buffer.from(s)})));
      await click('read');await page.waitForSelector('#reader',{state:'hidden'});
      assert.ok((await text('conversation')).includes('4 reading workers'));
      assert.ok((await text('conversation')).includes('Conflicts or full memory'));
      await say('Can Mina travel?');assert.equal(await last(),'Yes, Mina can travel.');
      await say('Where does Mina live?');assert.equal(await last(),'Mina lives in London.');
      await say('Actually, Mina lives in Paris.');await say('Where does Mina live?');assert.equal(await last(),'Mina lives in Paris.');
      await click('voice');console.log('Speech',await text('voice'),await text('status'));
      await click('reset');assert.equal(await text('facts'),'0');assert.equal(await text('rules'),'0');
      await page.reload();await say('Does Max need food?');assert.ok((await last()).includes('don’t know'));
      assert.equal(errors.length,0);console.log('Passed',width);await page.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
