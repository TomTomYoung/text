'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const url=pathToFileURL(require.resolve('../index.html')).href;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']});
  try{
    const p=await browser.newPage({viewport:{width:1280,height:800}});
    p.setDefaultTimeout(3500);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('blob:'))errors.push(r.url());});
    const doIt=k=>'[data-do="'+k+'"]';
    const click=k=>p.locator(doIt(k)).first().click();
    const field=k=>'[data-field="'+k+'"]';
    const card=n=>'[data-node="n'+n+'"]';
    const scene=i=>p.click(doIt('chapter')+'[data-i="'+i+'"]');
    const visible=async selector=>assert.equal(await p.isVisible(selector),true,selector);
    async function reset(){
      await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForSelector(card(1));
    }
    await p.goto(url);
    await visible(card(5));
    console.log('Chromium '+browser.version());
    // Record actual synthetic pointer events. Do not infer distance from button centers.
    async function measure(name,fn) {
      await reset();await p.mouse.move(640,400);
      await p.evaluate(()=>{
        window.trace={x:640,y:400,length:0,scrolls:0,actions:[]};
        document.addEventListener('pointermove',e=>{
          trace.length+=Math.hypot(e.clientX-trace.x,e.clientY-trace.y);
          trace.x=e.clientX;trace.y=e.clientY;
        });
        document.addEventListener('scroll',()=>trace.scrolls++,true);
        document.addEventListener('click',e=>trace.actions.push(e.target.closest('button')?.dataset.do||e.target.dataset.field),true);
      });
      await fn();await p.waitForTimeout(80);
      const m=await p.evaluate(()=>trace);
      console.log(name,m.actions.length,Math.round(m.length)+' CSS px',m.scrolls+' scrolls',m.actions);
    }
    await measure('分岐の試し読み',async()=>{
      await click('play');await click('forward');await click('forward');await click('forward');
      assert.match(await p.textContent('.reading h2'),/栓/);
    });
    await measure('メモ追加',async()=>{
      await click('newNote');await p.keyboard.insertText('右腕だけが湯に触れる');
      assert.match(await p.inputValue('#notepad'),/右腕/);
    });
    await measure('本文の追記',async()=>{
      await p.click(field('body'));await p.keyboard.press('Control+End');await p.keyboard.insertText('湯が動いた。');
      assert.match(await p.inputValue(field('body')),/湯が動いた/);
    });
    await measure('手順を編集して図へ',async()=>{
      await click('script');await p.click('#source');await p.keyboard.press('Control+Home');await p.keyboard.press('End');await p.keyboard.insertText('（仮）');
      await click('graph');assert.match(await p.textContent(card(1)),/（仮）/);
    });
    await reset();
    for(let i=0;i<6;i++){
      await scene(i);
      const overlaps=await p.evaluate(()=>{
        const boxes=q=>[...document.querySelectorAll(q)].map(el=>el.getBoundingClientRect());
        const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.bottom>b.top&&a.top<b.bottom;
        return boxes('.edgeLabel').some((a,i)=>[...boxes('.card'),...boxes('.edgeLabel').slice(i+1)].some(b=>overlap(a,b)));
      });
      assert.equal(overlaps,false,'接続のラベルが重複 '+i);
    }
    await scene(2);
    await click('play');await click('forward');await p.click('[data-do=forward][data-i="1"]');
    assert.match(await p.textContent('.reading h2'),/円盤/);
    await click('back');await click('forward');await click('forward');await click('debug');
    assert.match(await p.textContent('.runDebug'),/西岸 = 1/);
    await click('nextChapter');await click('forward');await click('forward');
    assert.match(await p.textContent('.reading h2'),/史郎/);
    await click('forward');await click('forward');
    assert.match(await p.textContent('.reading h2'),/片手/);
    await click('generate');await visible('.route');
    const download=async task=>{
      const event=p.waitForEvent('download');
      await task();
      const file=await event;
      return fs.readFile(await file.path(),'utf8');
    };
    const run=await download(()=>click('saveRun'));
    assert.match(run,/僕、今/);assert.doesNotMatch(run,/変化は能力名/);
    await click('returnRead');await click('editRead');
    assert.match(await p.inputValue(field('title')),/片手/);
    console.log('両経路・巻戻し・章をまたぐ実行・生成原稿 OK');

    await reset();
    const xy=async q=>{const b=await p.locator(q).first().boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
    const drag=async(a,b)=>{
      await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:8});await p.mouse.up();
    };
    const at=await xy(card(2));
    await drag(at,[at[0]+50,at[1]]);
    assert.ok((await xy(card(2)))[0]>at[0]+47);
    await click('undo');await click('redo');await click('layout');
    await drag(await xy(card(1)+' .out'),await xy(card(4)));
    assert.equal(await p.locator('.exit').count(),2);
    await p.locator(doIt('removeExit')).last().click();
    assert.equal(await p.locator('.exit').count(),1);
    await p.click(card(3)+' .out');await visible(card(6));
    await p.fill(field('title'),'新しいノード');await p.fill(field('body'),'追加本文');
    await p.selectOption(field('kind'),'結末');
    await click('script');assert.match(await p.inputValue('#source'),/n6 結末 新しいノード/);
    await p.fill('#source',':: n1 会話 あ\n:: n1 会話 重複');
    await click('graph');await visible('#source');await p.reload();
    assert.match(await p.inputValue('#source'),/重複/);
    await click('revert');await click('confirm');
    assert.match(await p.inputValue('#source'),/新しいノード/);
    await click('graph');await click('nodeMenu');await click('deleteNode');await click('confirm');
    assert.equal(await p.locator('.card').count(),5);
    await click('undo');assert.equal(await p.locator('.card').count(),6);
    console.log('移動・接続・解除・削除・履歴・下書き再開 OK');

    await reset();await click('newNote');
    await p.fill(field('note-title'),'テスト原稿');
    await p.fill('#notepad','選択した本文\nここは下書きです');
    await p.evaluate(()=>document.querySelector('#notepad').setSelectionRange(0,6));
    await click('noteToNode');assert.equal(await p.inputValue(field('body')),'選択した本文');
    await p.click('[data-tab=memo]');await click('castMemo');assert.match(await p.inputValue(field('memo')),/目的/);
    await p.keyboard.press('Control+k');await p.fill('#query','ここは下書きです');
    await click('result');assert.match(await p.inputValue('#notepad'),/下書き/);
    const data=await download(()=>p.keyboard.press('Control+s'));
    assert.equal(JSON.parse(data).chapters[2].nodes.length,6);
    await p.reload();assert.match(await p.inputValue('#notepad'),/下書き/);
    await click('files');await click('newProject');await p.fill('#answer','新規');await click('confirm');await p.waitForSelector('[data-do=export]');await click('confirm');
    await visible(card(1));assert.equal(await p.locator('.card').count(),1);
    await click('continue');await visible(card(2));
    await p.fill(field('title'),'鍵を拾う');await p.click('[data-tab=logic]');await p.fill(field('effects'),'鍵 = 1');
    await click('files');
    const importFile=async text=>{
      const fc=p.waitForEvent('filechooser');await click('import');
      await (await fc).setFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(text)});
    };
    await importFile('{}');await p.waitForSelector('text=ファイルを開けません');await click('close');
    await visible(card(2));await click('files');await importFile(data);await click('confirm');
    const round=await download(()=>p.keyboard.press('Control+s'));
    assert.deepEqual(JSON.parse(round),JSON.parse(data));
    console.log('メモから場面へ・検索・新規プロジェクト・不正ファイル保護・JSON 往復 OK');
    await reset();await click('newChapter');await p.fill('#answer','分岐試験');await p.keyboard.press('Enter');
    await click('script');await p.fill('#source',':: a 条件 結果\n! 信頼 += 1\n信頼 {{信頼}}\n-> b | 進む | 信頼 >= 1\n-> c\n\n:: b 結末 成功\nよかった\n\n:: c 結末 失敗');
    await click('graph');await visible('[data-node=b]');
    await click('play');assert.match(await p.textContent('.prose'),/信頼 1/);
    await click('forward');assert.equal(await p.textContent('.reading h2'),'成功');
    await click('close');await click('diagnose');await visible('.ok');
    console.log('手順から条件分岐を作成・実行 OK');

    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    mobile.on('pageerror',e=>errors.push(e.message));
    mobile.setDefaultTimeout(3000);await mobile.goto(url);
    await mobile.tap(card(3));await mobile.fill(field('title'),'タッチで編集');await mobile.tap(doIt('hidePanel'));
    assert.match(await mobile.textContent(card(3)),/タッチで編集/);
    await mobile.tap('#showNav');await mobile.tap(doIt('newNote'));await mobile.fill('#notepad','モバイル');
    await mobile.reload();assert.equal(await mobile.inputValue('#notepad'),'モバイル');
    assert.deepEqual(errors,[]);
    console.log('390×844 タッチ編集とメモの再開 OK。実行エラー・外部リクエストなし');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
