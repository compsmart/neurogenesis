const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    for(const [width,height] of [[1360,900],[390,844]]){
      const p=await browser.newPage({viewport:{width,height}}),issues=[];
      p.setDefaultTimeout(4000);
      p.on('pageerror',e=>issues.push(e.message));
      p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())});
      p.on('dialog',d=>d.accept());
      const click=id=>p.locator('#'+id).click(),text=id=>p.locator('#'+id).textContent();
      async function shot(stage){
        assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
        if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,stage+width+'.png'),fullPage:true});
      }
      await p.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'../NeuroGenesis-Growth.html')).href);
      assert.equal(await text('mode'),'Unknown');
      await click('one');await click('no');assert.match(await text('answer'),/^No,/);
      await p.reload();await click('six');assert.match(await text('answer'),/^Yes,/);
      assert.equal(await text('mode'),'Inferred');await shot('reader');
      await click('counter');assert.equal(await text('mode'),'Unknown');
      await click('one');assert.equal(await text('mode'),'Inferred');
      await click('one');await click('counter');assert.equal(await text('active'),'0');
      await p.locator('#custom summary').click();await click('empty');
      await p.fill('#lesson','Ada lives in York.');await click('read');
      await p.fill('#question','Where does Ada live?');await p.press('#question','Enter');
      assert.equal(await text('answer'),'Ada lives in York.');
      await p.locator('details').last().locator('summary').click();
      const downloading=p.waitForEvent('download');await click('save');const download=await downloading;
      await click('reset');
      await p.setInputFiles('#file',await download.path());
      await p.waitForFunction(()=>document.querySelector('#facts').textContent==='1');
      await click('worldTab');await click('step');await click('many');assert.equal(await text('steps'),'25');
      await click('again');await click('fast');assert.equal(await text('coverage'),'72');
      await shot('world');
      await click('travel');assert.match(await text('state'),/Reached/);
      await click('change');assert.equal(await text('coverage'),'72');
      await p.selectOption('#strategy','random');assert.equal(await text('steps'),'0');
      await click('readingTab');assert.equal(await text('facts'),'1');
      assert.deepEqual(issues,[]);console.log(width,'OK');await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
