'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const url=pathToFileURL(require.resolve('../index.html')).href;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
  try{
    const errors=[];
    const watch=async opts=>{
      const page=await browser.newPage(opts);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(!/^(file|blob):/.test(r.url()))errors.push(r.url());});
      page.setDefaultTimeout(4000);
      await page.goto(url);
      return page;
    };
    const p=await watch({viewport:{width:1280,height:800}});
    const doIt=k=>'[data-do="'+k+'"]';
    const click=k=>p.locator(doIt(k)).first().click();
    const menu=k=>'[data-mood-menu="'+k+'"]';
    const num=(k,i=0)=>'input[type=number][data-affect="'+k+'"][data-i="'+i+'"]';
    const select=(k,v)=>p.selectOption(menu(k),v);
    const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('plotnote.workspace.v1')).p);
    const table=()=>p.locator('.moodTable').first();
    const fear=()=>table().locator('tbody tr td:first-of-type b').allTextContents();
    const trail=()=>p.locator('.moodTable').last().textContent();
    const reset=async()=>{
      await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForSelector('[data-node=n5]');
    };
    // Start from the exact same initial selection and pointer for each walk.
    async function measure(name,fn){
      await reset();await p.mouse.move(640,400);
      await p.evaluate(()=>{
        window.trace={x:640,y:400,length:0,scrolls:0,clicks:0};
        document.addEventListener('pointermove',e=>{
          trace.length+=Math.hypot(e.clientX-trace.x,e.clientY-trace.y);
          trace.x=e.clientX;trace.y=e.clientY;
        });
        document.addEventListener('scroll',()=>trace.scrolls++,true);
        document.addEventListener('pointerdown',()=>trace.clicks++,true);
      });
      await fn();await p.waitForTimeout(100);
      const m=await p.evaluate(()=>trace);
      console.log(name,m.clicks+' clicks',Math.round(m.length)+' CSS px',m.scrolls+' scrolls');
    }
    console.log('Chromium '+browser.version());
    await measure('澪の警戒心を変更して保存',async()=>{
      await p.click('#characters');
      assert.equal(await p.inputValue(menu('profile')),'澪');
      await p.click(num('traits'));await p.keyboard.press('Control+a');await p.keyboard.type('97');
      await click('saveProfile');
      assert.equal((await stored()).characters[0].traits[0],97);
    });
    await measure('２番目のノードで事象を追加し自分の危険を入力',async()=>{
      await p.click('[data-node=n2]');await p.click('[data-tab=feeling]');
      await click('addIncident');await p.keyboard.insertText('背後から物音');
      await p.click(num('eventValues'));await p.keyboard.press('Control+a');await p.keyboard.type('88');
      const e=(await stored()).chapters[2].nodes[1].incident;
      assert.equal(e.title,'背後から物音');assert.equal(e.values[0],88);
      assert.match(await p.textContent('#moodPreview'),/恐怖/);
      assert.equal(await p.getAttribute('.selected .eventMark','title'),e.title);
    });
    await measure('合流点で両経路を比較',async()=>{
      await p.click('[data-node=n5]');await p.click('.compareBtn');
      assert.equal(await p.locator('.routePick').count(),2);
      assert.equal(await p.inputValue(menu('compareActor')),'澪');
      assert.deepEqual(await fear(),['6','5']);
    });
    await select('compareActor','管理人');
    assert.deepEqual(await fear(),['20','8']);
    await p.click('.routePick[data-i="1"]');
    assert.match(await trail(),/円盤を押す/);assert.doesNotMatch(await trail(),/挑発/);
    await click('close');
    await measure('試し読みで西岸から合流し感情の履歴を開く',async()=>{
      await click('play');await click('forward');await click('forward');await click('forward');await click('timeline');
      assert.equal((await fear())[1],'20');assert.match(await trail(),/挑発/);
    });
    await select('timeline','管理人');
    assert.match(await p.textContent('.moodBar:first-child'),/85 → 20/);
    await p.keyboard.press('Escape');
    await click('back');await click('back');await p.click('[data-do=forward][data-i="1"]');
    await click('forward');await click('timeline');assert.equal((await fear())[1],'8');
    assert.match(await trail(),/円盤を押す/);assert.doesNotMatch(await trail(),/挑発/);
    await select('timeline','澪');
    const mio=await table().locator('tbody tr').first().locator('b').allTextContents();
    await click('close');await click('nextChapter');await click('timeline');
    assert.match(await p.textContent('.dialogBody'),/本人はまだ知らない/);
    assert.deepEqual(await table().locator('tbody tr.focusRow b').allTextContents(),mio);
    await click('leaveTimeline');await click('generate');await click('generatedTimeline');
    assert.equal(await p.locator('.moodTable').last().locator('tbody tr').count(),6);
    assert.equal((await trail()).match(/同じ一撃/g).length,2);
    await click('leaveTimeline');await click('returnRead');await click('restart');await click('timeline');
    assert.equal(await p.locator('.moodTable').last().locator('tbody tr').count(),2);
    console.log('経路比較、巻き戻し、話の持ち越し、知らない人物、生成経路と再開 OK');

    await reset();await click('profiles');await select('traitPreset','1');
    await p.fill(num('initial',5),'79');await select('profile','管理人');
    await p.fill(num('traits',2),'11');await select('profile','澪');
    assert.equal(await p.inputValue(num('traits')),'95');
    assert.equal(await p.inputValue(num('initial',5)),'79');
    await click('saveProfile');
    let project=await stored();
    assert.equal(project.characters[0].initial[5],79);assert.equal(project.characters[1].traits[2],11);
    await click('undo');assert.equal((await stored()).characters[0].initial[5],0);
    await click('redo');assert.equal((await stored()).characters[1].traits[2],11);
    await p.click('[data-node=n2]');await p.click('[data-tab=feeling]');await click('newActor');
    await p.fill('#newActor','澪');await click('saveProfile');assert.match(await p.textContent('#actorError'),/同名/);
    await p.fill('#newActor','茜');await select('traitPreset','3');await click('saveProfile');
    await select('incidentPreset','0');await select('view','off');
    await p.click('[data-do=watchActor][data-name=茜]');await select('view','personal');
    await select('personalPreset','1');assert.equal(await p.inputValue(num('eventValues')),'24');
    await p.fill(num('eventValues'),'14');await p.fill(num('eventValues',1),'99');
    await click('script');const source=await p.inputValue('#source');
    assert.match(source,/@事象 突然襲われる \| 95,10,/);
    assert.match(source,/@視点 管理人 \| 知らない/);
    assert.match(source,/@視点 茜 \| 知る \| 14,99,/);
    await p.fill('#source',source.replace('突然襲われる','襲撃に気づく'));
    await click('graph');await p.reload();await p.click('[data-tab=feeling]');
    assert.equal(await p.inputValue('#incidentTitle'),'襲撃に気づく');
    await p.click('[data-do=watchActor][data-name=茜]');assert.equal(await p.inputValue(num('eventValues')),'14');
    project=await stored();
    assert.equal(project.characters.at(-1).name,'茜');
    const download=p.waitForEvent('download');await p.keyboard.press('Control+s');
    const data=await fs.readFile(await (await download).path(),'utf8');
    assert.deepEqual(JSON.parse(data),project);
    await click('clearIncident');await click('confirm');
    assert.equal((await stored()).chapters[2].nodes[1].incident,undefined);
    await click('files');const fc=p.waitForEvent('filechooser');await click('import');
    await (await fc).setFiles({name:'feelings.json',mimeType:'application/json',buffer:Buffer.from(data)});
    await click('confirm');assert.deepEqual(await stored(),project);
    console.log('複数人の設定、取り消し、追加、視点編集、手順と JSON の往復 OK');

    const mobile=await watch({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    await mobile.tap('[data-node=n5]');await mobile.tap('[data-tab=feeling]');
    await mobile.tap('[data-do=watchActor][data-name=管理人]');await mobile.tap('.previewButton');
    assert.deepEqual(await mobile.locator('.moodTable').first().locator('tbody tr td:first-of-type b').allTextContents(),['20','8']);
    await mobile.tap(doIt('close'));await mobile.tap(doIt('profileHere'));
    await mobile.fill(num('initial',7),'65');await mobile.tap(doIt('saveProfile'));
    await mobile.tap(doIt('profileHere'));assert.equal(await mobile.inputValue(num('initial',7)),'65');
    await mobile.tap(doIt('close'));await mobile.tap(doIt('hidePanel'));
    await mobile.tap('#play');await mobile.tap(doIt('timeline'));
    assert.equal(await mobile.locator('.moodBar').count(),8);
    assert.equal(await mobile.evaluate(()=>document.querySelector('.emotionDialog').scrollWidth>document.querySelector('.emotionDialog').clientWidth),false);
    assert.deepEqual(errors,[]);
    console.log('390×844 タッチでの経路比較、人物設定、感情履歴 OK。外部通信と実行エラーなし');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
