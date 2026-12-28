'use strict';
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:url').pathToFileURL(require.resolve('../index.html')).href;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
 try{
  for(const width of [1366,390]){
   const p=await browser.newPage({viewport:{width,height:850},hasTouch:width<500});
   p.setDefaultTimeout(3000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(path);
   const click=q=>p.locator(q).first().click();
   if(width<500)await click('#showNav');
   await click('[data-do=ledger]');
   await p.selectOption('#ls','0');
   const bg=p.getByLabel('背景のファイル名');
   assert.equal(await bg.inputValue(),'assets/office.webp');
   await p.selectOption('#ls','1');
   await bg.fill('assets/office.webp');
   await p.locator('.asset .use').nth(2).click();
   assert.equal(await p.locator('[data-hit]').count(),2);
   await p.fill('#newPath','new.webp');await click('#substitute');
   assert.equal(await p.locator('[data-hit]').count(),2);
   assert.equal(await p.evaluate(()=>document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth),true);
   await p.reload();
   assert.deepEqual(await p.evaluate(()=>s.p.chapters[0].nodes.filter(n=>n.assets?.some(a=>a.name==='new.webp')).map(n=>n.id)),['n1','n2']);
   assert.deepEqual(errors,[]);
   await p.close();
  }
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
