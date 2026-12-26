'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const url=pathToFileURL(require.resolve('../index.html')).href;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
  try{
    const problems=[];
    async function open(mobile){
      const viewport=mobile?{width:390,height:844}:{width:1280,height:800};
      const p=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile});
      p.setDefaultTimeout(4000);
      p.on('pageerror',e=>problems.push(e.message));
      p.on('request',r=>{if(!/^(file|blob):/.test(r.url()))problems.push(r.url());});
      await p.goto(url);
      await p.waitForSelector('[data-node=n1]');
      const go=async q=>p.locator(q.startsWith('#')||q.startsWith('[')?q:'[data-do='+q+']').first()[mobile?'tap':'click']();
      const size=async()=>p.locator('#modal').boundingBox();
      const measure=async(label,steps)=>{
        if(!mobile)await p.mouse.move(640,400);
        await p.evaluate(()=>{
          window.events={press:0,scroll:0,x:640,y:400,distance:0};
          if(window.trackingMemory)return;
          window.trackingMemory=true;
          document.addEventListener('pointerdown',()=>events.press++,true);
          document.addEventListener('scroll',()=>events.scroll++,true);
          document.addEventListener('pointermove',e=>{
            events.distance+=Math.hypot(e.clientX-events.x,e.clientY-events.y);
            events.x=e.clientX;events.y=e.clientY;
          });
        });
        await steps();
        await p.waitForTimeout(120);
        const trace=await p.evaluate(()=>events);
        console.log(viewport.width,label,trace.press,mobile?'taps':'clicks',Math.round(trace.distance),'CSS px',trace.scroll,'scrolls');
        return trace;
      };
      return {p,go,size,measure};
    }
    console.log('Chromium',browser.version());
    for(const phone of [false,true]){
      const {p,go,size,measure}=await open(phone);
      const initial=await p.evaluate(()=>localStorage.getItem('plotnote.workspace.v1'));
      const t=await measure('ファイルから第１話の記憶を開く',async()=>{
        if(phone)await go('#showNav');
        await go('files');await go('memoryDemo');
      });
      assert.equal(t.press,phone?3:2);assert.equal(t.scroll,0);
      const bounds=await size();
      assert.match(await p.textContent('.mReactions'),/心配 0 → 4.*心配 0 → 10/);
      const bath=()=>p.locator('.memoryTable tr').filter({hasText:'男湯の断湯'}).locator('td').allTextContents();
      assert.deepEqual(await bath(),['成立','未知','未知']);
      await go('memoryNext');await go('memoryNext');
      assert.deepEqual(await bath(),['成立','確認','未知']);
      assert.match(await p.textContent('.mReactions'),/心配 4 → 8.*心配 6 → 6/);
      await go('memoryNext');assert.deepEqual(await bath(),['成立','確認','伝聞管理人から']);
      assert.match(await p.textContent('.mReactions'),/心配 8 → 8.*心配 6 → 14/);
      await go('memoryNext');
      assert.deepEqual(await size(),bounds);
      assert.equal(await p.locator('.memoryTable td').filter({hasText:'仮説'}).count(),2);
      assert.ok(await p.locator('.memoryScroll').evaluate(el=>el.scrollWidth<=el.clientWidth));
      await go('memoryPrev');assert.equal(await p.locator('.memoryTable td').filter({hasText:'仮説'}).count(),0);
      await go('close');
      assert.equal(await p.evaluate(()=>localStorage.getItem('plotnote.workspace.v1')),initial);
      if(phone){
        await go('[data-do=chapter][data-i="0"]');await go('[data-node=n1]');await go('[data-tab=memory]');
        await go('editBackground');await p.fill('#actorRole','新人');await go('saveProfile');
        await go('compareMemory');assert.match(await p.textContent('.mReactions'),/新人/);
        assert.ok(await p.locator('#modal').evaluate(el=>el.scrollWidth<=el.clientWidth));
        await go('close');await go('play');await go('readMemory');await go('leaveMemory');
        assert.match(await p.textContent('.reading'),/初日の朝/);
      }
      await p.close();
    }
    const {p,go,size,measure}=await open(false);
    const tab='[data-tab=memory]';
    const store=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('plotnote.workspace.v1')).p);
    await measure('第１話で男湯の確認直後を比較',async()=>{
      await go('[data-do=chapter][data-i="0"]');await go('[data-node=n3]');await go(tab);await go('compareMemory');
    });
    assert.equal(await p.inputValue('#memoryVisit'),'2');
    await p.click('.mHistory>summary');await p.locator('.mHistory details').filter({hasText:'男湯の断湯'}).first().locator('summary').click();
    assert.match(await p.textContent('.mHistory'),/認識_澪_男湯の断湯 == 0/);
    await go('close');await go('[data-node=n4]');await go('removeMemory');await go('play');
    for(let i=0;i<3;i++)await go('forward');
    assert.match(await p.textContent('.dialogBody'),/進める接続がありません/);
    await go('close');await go('undo');await go('play');await go('forward');await go('forward');
    await go('readMemory');assert.equal(await p.locator('#memoryVisit option').count(),3);
    assert.doesNotMatch(await p.textContent('.memoryContent'),/共通水路の異常/);
    await p.keyboard.press('Escape');await go('forward');await go('readMemory');
    assert.match(await p.textContent('.memoryTable'),/管理人から/);
    await go('close');await go('back');await go('readMemory');
    assert.doesNotMatch(await p.textContent('.memoryTable'),/管理人から/);
    await go('leaveMemory');await go('generate');await go('generatedMemory');
    assert.match(await p.textContent('.memoryTable'),/仮説/);
    await go('leaveMemory');
    const next=p.waitForEvent('download');await go('saveRun');
    const text=await fs.readFile(await (await next).path(),'utf8');
    assert.match(text,/一滴も出てません/);
    assert.doesNotMatch(text,/@記憶|@反応|認識_|水路の構造|伝聞|昨夜の異音|今思い出してもおかしい/);
    await go('close');await go('[data-node=n1]');await go(tab);await go('editBackground');
    const profileBounds=await size();await go('showTraits');assert.deepEqual(await size(),profileBounds);await go('showBackground');
    await p.fill('#actorPrior','雨 | 昨夜の雨\n雨');
    await go('saveProfile');assert.match(await p.textContent('#actorError'),/重複/);
    await p.fill('#actorPrior','雨 | 昨夜の雨');
    await p.selectOption('[data-mood-menu=profile]','澪');
    assert.equal(await p.inputValue('#actorRole'),'ひなた湯の管理者・大家');
    await p.fill('#actorDuties','男湯の断湯');await go('saveProfile');
    assert.equal((await store()).characters.find(a=>a.name==='管理人').background.prior[0].key,'雨');
    await go('compareMemory');assert.doesNotMatch(await p.textContent('.mReactions'),/担当/);await go('close');
    await go('addMemory');const opSize=await size();
    await p.selectOption('#memoryKind','伝達');assert.deepEqual(await size(),opSize);
    await p.selectOption('[data-memory-field=from]','管理人');
    await p.selectOption('[data-memory-field=who]','澪');
    await p.fill('[data-memory-field=key]','雨');await go('saveMemory');
    await p.locator('[data-do=raiseMemory]').last().click();
    await go('editReaction');await p.fill('#memoryReaction','雨');await go('saveReaction');
    await p.reload();await go('[data-node=n1]');await go(tab);
    await go('compareMemory');assert.match(await p.textContent('.memoryTable'),/雨.*過去.*管理人から/);await go('close');
    assert.equal((await store()).chapters[0].nodes[0].memory.at(-2).key,'雨');
    await go('script');assert.match(await p.inputValue('#source'),/@反応 雨/);
    await go('graph');await go('files');await go('perceptionExample');await go('[data-node=n5]');await go(tab);
    await go('compareMemory');assert.equal(await p.locator('#memoryRoute option').count(),2);
    const row=p.locator('.memoryTable tr').filter({hasText:'管理人が澪を攻撃した'});
    assert.match(await row.textContent(),/否定/);await p.selectOption('#memoryRoute','1');
    assert.match(await row.textContent(),/信念/);assert.doesNotMatch(await row.textContent(),/否定/);
    await go('close');await go('play');await go('forward');await go('forward');await go('forward');await go('readMemory');
    assert.match(await row.textContent(),/否定/);
    await go('leaveMemory');await go('back');await go('back');await go('[data-do=forward][data-i="1"]');await go('forward');await go('readMemory');
    assert.match(await row.textContent(),/信念/);assert.doesNotMatch(await row.textContent(),/否定/);
    assert.deepEqual(problems,[]);
    console.log('編集・保存・分岐・巻き戻し・原稿・作例・タッチ操作 OK。通信と実行エラーなし');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
