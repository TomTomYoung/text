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
   await p.evaluate(()=>{
     const ch=chapter(),nodes=ch.nodes=['分岐','聞く','聞かない','合流'].map((t,k)=>Plot.node('n'+(k+1),t,['選択','行動','行動','結末'][k]));
     nodes[0].exits=['n2','n3'].map(to=>Plot.edge(to,to));
     for(const k of [1,2])nodes[k].exits=[Plot.edge('n4')];
     nodes[1].memory=[{kind:'世界',key:'断湯',sign:1},{kind:'確認',who:'澪',key:'断湯'}];
     nodes[3].body='澪「止まったの」';nodes[3].memory=[];s.id='n4';
   });
   await click('[data-do=audit]');await p.fill('#fact','断湯');await click('#applyCheck');
   const results=await p.textContent('#auditResults');
   assert.match(results,/まだ知らない.*聞かない/);assert.match(results,/認識あり.*聞く/);
   await click('article button');await p.selectOption('#intent','嘘');await click('#applyCheck');
   assert.match(await p.textContent('#auditError'),/理由/);await p.fill('#reason','相手の反応を探る');await click('#applyCheck');
   assert.match(await p.textContent('#auditResults'),/例外として記録/);
   await p.reload();assert.equal(await p.evaluate(()=>Plot.parse(Plot.script(chapter().nodes)).at(-1).checks[0].reason),'相手の反応を探る');
   assert.deepEqual(errors,[]);
   await p.close();
  }
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
