const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const key='five-stars-warsaw-v1';
async function runBrowserIntegrity(browser,site,records){
  const read=(page)=>page.evaluate(k=>localStorage.getItem(k),key);
  const phase=(page)=>page.locator('#decision-panel').getAttribute('data-phase');
  const action=(page,name)=>page.locator(`[data-action="${name}"]`).click();
  const context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1440,height:900},acceptDownloads:true});
  const errors=[];
  const open=async(ctx=context)=>{
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(String(e)));
    p.setDefaultTimeout(7500);
    return p;
  };
  const page=await open();
  await page.goto(site);
  assert.equal(await page.locator('#storage-status').isVisible(),false);
  assert.equal(await read(page),null);
  const broken='{"version":1,"state":oops}\n';
  await page.evaluate(({key,broken})=>localStorage.setItem(key,broken),{key,broken});
  await page.reload();
  await page.locator('#storage-review').waitFor();
  assert.equal(await read(page),broken);
  await page.locator('#weather-select').selectOption('clear');
  assert.equal(await read(page),broken);
  await page.locator('#storage-review').click();
  const download=page.waitForEvent('download');
  await page.locator('#storage-backup').click();
  assert.deepEqual(await fs.readFile(await (await download).path()),Buffer.from(broken));
  const other=await open();
  await other.goto(site);
  await other.evaluate(k=>localStorage.setItem(k,'{"version":2}'),key);
  await page.locator('#storage-confirm').click();
  assert.equal(await read(page),'{"version":2}');
  await page.locator('#storage-review').click();
  await page.locator('#storage-confirm').click();
  assert.equal(JSON.parse(await read(page)).version,1);

  await page.evaluate(({key,data})=>localStorage.setItem(key,JSON.stringify(data)),{key,data:records.offer});
  await page.reload();
  const stale=await open();
  await stale.goto(site);
  await action(page,'accept');
  await stale.locator('#storage-review').waitFor();
  await stale.locator('[data-lang="pl"]').click();
  assert.equal(JSON.parse(await read(stale)).state.phase,'pickup');
  await page.evaluate(k=>localStorage.removeItem(k),key);
  await stale.locator('[data-lang="ru"]').click();
  assert.equal(await read(stale),null);

  const mobile=await browser.newContext({reducedMotion:'reduce',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const recovery=await open(mobile);
  await recovery.addInitScript(({key,record})=>{
    if(!sessionStorage.getItem('seed')){
      localStorage.setItem(key,JSON.stringify(record));
      sessionStorage.setItem('seed','yes');
    }
    const original=Storage.prototype.getItem;
    let fail=true;
    Storage.prototype.getItem=function(k){
      if(fail&&k===key){fail=false;throw new DOMException('temporary test read','SecurityError');}
      return original.call(this,k);
    };
  },{key,record:records.validPickup});
  await recovery.goto(site);
  await recovery.locator('#storage-retry').waitFor();
  await recovery.locator('[data-lang="pl"]').tap();
  assert.equal(JSON.parse(await read(recovery)).state.phase,'pickup');
  await recovery.locator('#storage-retry').tap();
  assert.equal(await phase(recovery),'pickup');
  assert(await recovery.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  const load=async(p,data)=>{
    await p.evaluate(({key,data})=>localStorage.setItem(key,JSON.stringify(data)),{key,data});
    await p.reload();
  };
  await load(page,records.negativeAccess);
  await action(page,'accept');
  const checkpoint=JSON.parse(await read(page)).state;
  assert.equal(checkpoint.minute,0);
  assert.equal(checkpoint.ledger.unpaid,0);
  await page.reload();
  assert.deepEqual(JSON.parse(await read(page)).state,checkpoint);
  await load(page,records.overtime);
  for(const name of ['meet','fast','explain','next'])await action(page,name);
  assert.equal(JSON.parse(await read(page)).state.phase,'end');
  await page.locator('#shift-overtime').waitFor();
  await page.locator('#compare').click();
  await page.locator('#decision-match').waitFor();
  await load(page,records.incomplete);
  await page.locator('#replay-unavailable').waitFor();
  assert.equal(await page.locator('#compare').isDisabled(),true);
  for(const lang of ['en','pl','ru']){
    await page.locator(`[data-lang="${lang}"]`).click();
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    await page.locator('#replay-unavailable').waitFor();
  }
  assert.deepEqual(errors,[]);
  await mobile.close();await context.close();
}
module.exports={runBrowserIntegrity};
