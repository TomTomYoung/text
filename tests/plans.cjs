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
   await click('[data-do=plans]');await click('#examplePlan');await click('#combine');
   await click('[data-variant="1"]');await p.locator('#chosen textarea').first().fill('現場を見た管理人からの報告');
   await click('[data-variant="0"]');await click('[data-variant="1"]');
   assert.equal(await p.evaluate(()=>s.p.chapters.length),6);
   await click('#adoptPlan');await p.reload();
   assert.deepEqual(await p.evaluate(()=>[Plot.validate(s.p).chapters.length,chapter().nodes.length,selected().body,selected().exits[0].to]),[7,4,'現場を見た管理人からの報告','n2']);
   assert.deepEqual(errors,[]);
   await p.close();
  }
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
