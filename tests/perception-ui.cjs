'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const url=pathToFileURL(require.resolve('../index.html')).href;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
  try{
    const errors=[];
    const action=k=>'[data-do="'+k+'"]';
    const page=async options=>{
      const p=await browser.newPage(options);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('request',r=>{if(!/^(file:|blob:)/.test(r.url()))errors.push(r.url());});
      p.setDefaultTimeout(4000);await p.goto(url);return p;
    };
    const p=await page({viewport:{width:1280,height:800}});
    const click=k=>p.locator(action(k)).first().click();
    const tab=k=>p.click('[data-tab='+k+']');
    const person=name=>p.click('[data-do=watchActor][data-name="'+name+'"]');
    const storage=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('plotnote.workspace.v1')).p);
    const reset=async()=>{
      await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForSelector('[data-node=n1]');
    };
    const demo=async()=>{await click('files');await click('perceptionExample');};
    const axis=async i=>Number(await p.inputValue('#axis'+i));
    const measure=async(name,steps)=>{
      await reset();await p.mouse.move(640,400);
      await p.evaluate(()=>{
        window.trace={x:640,y:400,d:0,press:0,scrolls:0};
        document.addEventListener('pointerdown',()=>trace.press++,true);
        document.addEventListener('scroll',()=>trace.scrolls++,true);
        document.addEventListener('pointermove',e=>{
          trace.d+=Math.hypot(e.clientX-trace.x,e.clientY-trace.y);trace.x=e.clientX;trace.y=e.clientY;
        });
      });
      await steps();await p.waitForTimeout(100);
      const trace=await p.evaluate(()=>trace);
      console.log(name,trace.press,'clicks',Math.round(trace.d),'CSS px',trace.scrolls,'scrolls');
    };
    console.log('Chromium '+browser.version());
    await measure('作例を追加し、全員の認識を比較する',async()=>{
      await demo();
      assert.match(await p.textContent('#perceived'),/思い込み.*管理人が澪を攻撃/);
      assert.match(await p.textContent('.worldBox'),/巨人が澪を攻撃/);
      await click('analysisTable');
      assert.equal(await p.locator('.inputTable tbody tr').count(),4);
      assert.equal(await p.locator('.inputTable tbody td').count(),36);
      assert.equal(await p.textContent('.inputTable tbody tr:nth-child(2) td:nth-child(8) b'),'98');
    });
    await p.click('[data-do=reviewPerson][data-name=史郎]');
    assert.equal(await axis(1),78);
    await p.selectOption('[data-recognition]','truth');
    assert.match(await p.textContent('#perceived'),/巨人が澪を攻撃/);
    await p.selectOption('[data-recognition]','off');
    assert.equal(await p.locator('[data-axis]').count(),0);assert.match(await p.textContent('#perceived'),/直前/);
    await p.selectOption('[data-recognition]','belief');
    await p.keyboard.insertText('管理人が史郎を助けた。');
    assert.equal(await axis(6),98);
    await p.fill('#axis0','71');await p.fill('#ownBelief','管理人が史郎を殴った。');
    assert.equal(await axis(0),71);assert.equal(await axis(6),0);
    await p.reload();await tab('feeling');await person('史郎');
    assert.equal(await axis(0),71);await p.click('[data-do=unpin][data-i="0"]');assert.equal(await axis(0),92);
    await click('correctFact');await p.fill('#answer','巨人が管理人を助けた。');await click('confirm');
    assert.match(await p.textContent('.worldBox'),/巨人が管理人を助けた/);
    assert.match(await p.textContent('#perceived'),/管理人が史郎を攻撃した/);
    await click('correctFact');await p.fill('#answer','');await click('confirm');
    assert.match(await p.textContent('.worldBox'),/巨人が澪を攻撃/);
    await click('script');assert.match(await p.inputValue('#source'),/@認識 史郎 \| 別の内容を認識 \| 管理人が史郎を殴った/);
    console.log('訂正、人物別の信念、項目固定、再読込、解除、手順 OK');

    await measure('既存の本文を自動算出に切り替え、全員を表示',async()=>{
      await click('useText');await click('analysisTable');
      assert.equal(await p.locator('.inputTable tbody tr').count(),3);
    });
    await click('close');
    const previous=(await storage()).chapters[2].nodes[0].incident;
    await click('useManual');
    assert.equal(await p.inputValue('#incidentTitle'),previous.title);
    assert.deepEqual((await storage()).chapters[2].nodes[0].incident,previous);
    await click('undo');await tab('feeling');assert.equal(await p.locator('.automatic').count(),1);
    console.log('手入力値の復帰と切替の取り消し OK');

    await measure('新規ノードに本文を入力し登録人物の９項目を確認',async()=>{
      await click('add');
      await p.click('[data-field=body]');await p.keyboard.insertText('管理人が澪を助けた。');
      assert.match(await p.textContent('#bodyAnalysis'),/2人に反映/);
      await click('useText');assert.equal(await p.locator('[data-axis]').count(),9);
      assert.equal(await p.locator('[data-do=watchActor]').count(),2);
    });
    await person('澪');assert.equal(await axis(6),98);
    await tab('content');await p.fill('[data-field=body]','管理人が澪を殴った。');
    await tab('feeling');assert.equal(await axis(6),0);assert.equal(await axis(0),92);
    await p.fill('#axis2','44');
    const download=p.waitForEvent('download');await p.keyboard.press('Control+s');
    const json=JSON.parse(await fs.readFile(await (await download).path(),'utf8'));
    assert.equal(json.chapters[2].nodes.at(-1).analysis.views[0].pins[2],44);

    await reset();await demo();await p.click('[data-node=n5]');await p.click('.previewButton');
    await p.selectOption('[data-mood-menu=compareActor]','史郎');
    assert.deepEqual(await p.locator('.moodTable').first().locator('tbody tr td:nth-child(4) b').allTextContents(),['13','32']);
    await click('close');await click('play');
    await click('timeline');await p.selectOption('[data-mood-menu=timeline]','史郎');
    assert.match(await p.textContent('.dialogBody'),/思い込み/);
    await click('leaveTimeline');await click('forward');await click('forward');await click('forward');
    await click('timeline');assert.match(await p.textContent('.moodBar:nth-child(3)'),/13 → 13/);
    await click('leaveTimeline');await click('back');await click('back');
    await p.click('[data-do=forward][data-i="1"]');await click('forward');await click('timeline');
    assert.match(await p.textContent('.moodBar:nth-child(3)'),/32 → 32/);
    await click('leaveTimeline');await click('generate');
    const read=p.waitForEvent('download');await click('saveRun');
    const manuscript=await fs.readFile(await (await read).path(),'utf8');
    assert.match(manuscript,/すりガラス/);assert.doesNotMatch(manuscript,/@認識|@事実|@解析|試し読みで/);
    console.log('自動算出、分岐、巻き戻し、感情履歴、配布用原稿 OK');

    const m=await page({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await m.evaluate(()=>{
      window.steps={taps:0,scrolls:0};
      document.addEventListener('pointerdown',()=>steps.taps++,true);
      document.addEventListener('scroll',()=>steps.scrolls++,true);
    });
    await m.tap('#showNav');await m.tap('#sidebar footer [data-do=files]');
    await m.tap(action('perceptionExample'));await m.tap(action('analysisTable'));
    assert.equal(await m.locator('.inputTable tbody tr').count(),4);
    console.log('390×844 作例から比較表',await m.evaluate(()=>steps));
    assert.ok(await m.evaluate(()=>document.querySelector('.analysisDialog').scrollWidth<=document.querySelector('.analysisDialog').clientWidth));
    await m.tap(action('close'));await m.tap('[data-do=watchActor][data-name=澪]');
    assert.equal(await m.inputValue('#axis6'),'98');
    await m.fill('#axis6','61');await m.reload();await m.tap('[data-node=n1]');await m.tap('[data-tab=feeling]');
    await m.tap('[data-do=watchActor][data-name=澪]');assert.equal(await m.inputValue('#axis6'),'61');
    assert.deepEqual(errors,[]);
    console.log('モバイル補正と復元 OK。外部通信・実行エラーなし');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
