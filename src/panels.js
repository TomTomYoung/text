'use strict';
const names=n=>n.analysis?.enabled&&!n.cast.trim()?Affect.analyze(n,profiles()).people.map(p=>p.name):Affect.cast(n);
function faces(){
  const el=$('#faces');
  if(el)el.innerHTML=names(selected()).slice(0,5).map(name=>face(name)).join('');
}
function renderPanel(){
  panel.hidden=!showPanel;
  if(!showPanel)return;
  const oldScroll=$('.panelBody')?.scrollTop||0;
  const nodes=chapter().nodes,n=selected(),i=nodes.indexOf(n);
  const logic=tab==='logic';
  const info={
    会話:'本文を表示し、次の場面へ進みます。',行動:'行動の結果を本文で表現します。',
    選択:'条件に合う選択肢をすべて表示します。',条件:'上から順に調べ、最初に条件を満たした接続を使います。',
    抽選:'条件に合う接続から、重みの比で１つ選びます。',結末:'ここでこのシナリオを終えます。'
  };
  let html='<div class="panelTop"><strong>ノード編集</strong><small>#'+num(i)+'</small><div class="spacer"></div>'+
    btn('nodeMenu','more','','ノードの操作')+btn('hidePanel','close','','編集欄を閉じる')+'</div>'+
    '<div class="tabs">'+[['content','内容'],['feeling','感情'],['memory','記憶'],['logic','条件・処理'],['memo','メモ']].map(([k,name])=>
      btn('tab','',name,name,tab===k?'on':'','data-tab="'+k+'"')).join('')+'</div><div class="panelBody">';
  if(tab==='content'){
    html+='<div class="row topFields"><label class="field"><span>種類</span><div class="kind '+kindClass(n.kind)+'">'+
      icon(kindIcon(n.kind),16)+'<select aria-label="種類" data-field="kind">'+Plot.kinds.map(k=>option(k,k,n.kind)).join('')+
      '</select>'+icon('down',13)+'</div></label><label class="field"><span>場所</span><div class="place">'+icon('map',15)+
      '<input data-field="place" value="'+esc(n.place)+'" placeholder="場所を入力"></div></label></div>'+
      field('title','タイトル',n.title,'場面のタイトル')+
      '<label class="field"><span>登場人物</span><div class="cast"><div id="faces"></div><input data-field="cast" placeholder="'+(n.analysis?.enabled?'空欄なら本文から推定':'名前を読点で区切る')+'" value="'+esc(n.cast)+'"></div></label>'+
      field('body','本文',n.body,'台詞やト書きを入力…',true,'class="bodyText"')+'<div id="bodyAnalysis">'+textStatus(n)+'</div>';
  }else if(tab==='feeling'){
    html+=analysisSwitch(n)+incidentEditor(n);
  }else if(tab==='memory'){
    html+=memoryPanel(n);
  }else if(logic){
    html+='<div class="row logic">'+icon('sliders')+'<strong>'+esc(shortTitle(n))+'</strong></div>'+
      '<p class="hint">'+info[n.kind]+'</p>'+field('effects','この場面に入ったとき',n.effects,'例　鍵 = 1\n　　信頼 += 1',true,'class="code"')+
      '<div class="row">'+btn('init','sliders','初期値')+btn('syntax','help','書き方')+'</div>';
  }else{
    html+='<div class="hint">ここに書いた内容は試し読みには出ません。人物ごとに、知っていること・感情・目的を記録できます。</div>'+
      field('memo','この場面のメモ',n.memo,'伏線や演出、人物の心情など',true,'class="memoText"')+
      btn('castMemo','plus','人物別の記入欄を追加','登場人物ごとに情報・感情・目的の欄を末尾に追加','outline')+
      btn('copyMemo','note','メモ帳にコピー');
  }
  if(tab==='content'||logic) {
    html+='<div class="exitHead row"><strong>'+(logic?'分岐の設定':'接続先')+'</strong><small>'+n.exits.length+'</small><div class="spacer"></div>'+
      (n.kind!=='結末'?btn('addExit','plus','接続を追加','接続を追加','accent'):'')+'</div>';
    if(!n.exits.length)html+='<p class="hint">'+(n.kind==='結末'?'ここでシナリオが終了します。':'接続先を追加するか、種類を「結末」に変更します。')+'</p>';
    if(logic&&n.exits.length&&names(n).length){
      const variable=Affect.variable(names(n)[0],'恐怖');
      html+='<small class="hint">感情でも分岐できます。例　'+esc(variable)+' &gt;= 50</small>';
    }
    for(const [j,e] of n.exits.entries()) {
      const data=' data-i="'+j+'"', dest=nodes.find(a=>a.id===e.to);
      html+='<div class="exit">'+
        (logic||n.exits.length>1||n.kind==='選択'||e.label?'<input aria-label="接続の表示名" data-field="exit-label" '+data+' value="'+esc(e.label)+'" placeholder="表示名（省略可）">':'')+
        '<div class="row">'+icon('arrow',16)+'<select aria-label="接続先 '+(j+1)+'" data-field="exit-to" '+data+'>'+
        option('', '接続先を選択',e.to)+(!dest&&e.to?option(e.to,'不明　'+e.to,e.to):'')+
        nodes.map((a,k)=>option(a.id,num(k)+'　'+shortTitle(a),e.to)).join('')+'</select>'+
        (dest?btn('jump','right','','接続先を編集','','data-id="'+dest.id+'"'):'')+btn('removeExit','close','','接続を解除','',data)+'</div>';
      if(logic){
        html+=field('exit-when','条件',e.when,'空欄なら常に成立',false,data);
        if(n.kind==='抽選')html+=field('exit-weight','重み',e.weight,'1',false,data+' inputmode="numeric"');
        if(j>0)html+=btn('upExit','', '↑ ひとつ上へ','接続の順序を上げる','accent',data);
      }else if(e.when || n.kind==='抽選')html+='<small>'+esc(e.when)+(n.kind==='抽選'?'　重み '+esc(e.weight):'')+'</small>';
      html+='</div>';
    }
    if(n.kind!=='結末')html+=btn('continue','plus','続きのノードを作成','新しいノードを作り、ここから接続','continue');
  }
  panel.innerHTML=html+'</div>';faces();updatePreview();
  if(panel.dataset.current===s.ci+':'+s.id+tab) $('.panelBody').scrollTop=oldScroll;
  panel.dataset.current=s.ci+':'+s.id+tab;
}
function dialog(title,body='',cls=''){
  modal.className=cls;
  modal.innerHTML='<div class="dialogTitle"><h2>'+esc(title)+'</h2>'+btn('close','close','','閉じる')+'</div><div class="dialogBody">'+body+'</div>';
  if(!modal.open)modal.showModal();
  $('.dialogBody').scrollTop=0;
}
function close(){modal.close();}
function menu(title,items){
  dialog(title,items.filter(Boolean).map(([key,ic,label])=>btn(key,ic,label,label,'menuItem '+(key.startsWith('delete')?'danger':''))).join(''),'menu');
}
let onConfirm;
function confirmBox(title,text,ok,callback,warning=false){
  onConfirm=callback;
  dialog(title,'<p>'+esc(text)+'</p><div class="row end">'+btn('close','','キャンセル')+
    btn('confirm','',ok,ok,warning?'dangerBtn':'primary')+'</div>');
}
function ask(title,label,initial,callback,multi=false,allowEmpty=false){
  onConfirm=()=>{
    const v=$('#answer').value;
    if(!multi&&!allowEmpty&&!v.trim()){ $('#formError').textContent='名前を入力してください';return; }
    try {callback(multi?v:v.trim());close();} catch(e){$('#formError').textContent=e.message;}
  };
  dialog(title,field('',label,initial,'',multi,'id="answer"')+
    '<div id="formError" class="warning"></div><div class="row end">'+btn('close','','キャンセル')+btn('confirm','check','決定','決定','primary')+'</div>');
  $('#answer').select();
}
function fileMenu(){
  menu(s.p.name,[
    ['export','download','プロジェクトを保存（JSON）'],['import','upload','プロジェクトを開く（JSON）'],
    ['renameProject','edit','プロジェクト名を変更'],['init','sliders','変数の初期値'],
    ['exportScript','file','この手順を保存（TXT）'],['importScript','upload','手順を新しいシナリオに読込'],
    ['memoryDemo','book','第１話の記憶を試す'],
    ['perceptionExample','pulse','本文解析の作例「すれ違い」を１話追加'],
    ['newProject','plus','新しいプロジェクト'],['sample','book','湯けむり団地の例を開く']
  ]);
}
function search(){
  dialog('検索','<input id="query" aria-label="検索" placeholder="タイトル、本文、場所、登場人物、メモ…"><div id="results"></div>');
  $('#query').focus();results('');
}
function results(term){
  const q=term.trim().toLowerCase();
  let html='';
  function hit(title,body,iconName,attrs){
    const text=body.toLowerCase(), pos=text.indexOf(q);
    if(!title.toLowerCase().includes(q)&&pos===-1)return;
    html+='<button class="result" data-do="result" '+attrs+'>'+icon(iconName)+'<div><b>'+esc(title)+'</b><p>'+
      esc(body.slice(Math.max(0,pos-15),Math.max(0,pos)+50))+'</p></div></button>';
  }
  s.p.chapters.forEach((a,i)=>a.nodes.forEach(n=>hit(a.title+'　/　'+shortTitle(n),
    [n.place,n.cast,n.incident?.title,n.body,n.memo,n.effects,...n.exits.map(e=>e.label+' '+e.when)].join(' '),kindIcon(n.kind),'data-i="'+i+'" data-id="'+n.id+'"')));
  s.p.notes.forEach((a,i)=>hit(shortTitle(a),a.body,'note','data-i="'+i+'"'));
  $('#results').innerHTML=html||'<p class="hint">該当する場面やメモがありません。</p>';
}
function diagnose(){
  const issues=check();
  let text='';
  try{Plot.apply(s.p.init);}catch(e){text=btn('init','alert',e.message);}
  dialog('シナリオの検査',text+(!issues.length&&!text?'<p class="ok">'+icon('circle')+' 接続と記法に問題はありません。</p>':'')+
    issues.map(a=>btn('fix',a.warning?'alert':'close',shortTitle(chapter().nodes.find(n=>n.id===a.id))+'　'+a.text,a.text,'menuItem '+(a.warning?'warning':'danger'),'data-id="'+a.id+'" data-issue-tab="'+a.tab+'"')).join('')+
    '<p class="hint">開始からの経路、行き先、条件式と代入の記法を確認します。条件の組合せによる行き止まりは試し読みで確かめてください。</p>');
}
function syntax(){
  dialog('手順の書き方',`<p>空行で区切り、１場面ずつ書きます。最初の場面が開始点です。ID は半角英字で始め、英数字と - _ が使えます。</p>
<pre>:: n1 選択 渓流で
@場所 裏山
@人物 澪、管理人
どちらの橋を渡る？
! 時間 += 5
-> n2 | 吊り橋 | 時間 &lt; 20
-> n3 | 木橋
@メモ ここは作者だけが読む。

:: n2 結末 道具箱
革手袋を見つけた。

:: n3 結末 対岸
石段が見える。</pre>
<h3>本文の自動解析</h3>
<pre>@人物 澪、管理人、史郎
@解析 自動
@認識 史郎 | 別の内容を認識 | 管理人が澪を殴った
管理人が澪を助けた。</pre>
<p>新しい場面は自動で解析します。「感情」タブで訂正すると @事実 と @認識 を記録します。@認識 の指定は「本文から推定」「事実を知る」「別の内容を認識」「知らない」です。補正欄の * は自動値です。@解析 手動 で以前の手入力に戻せます。</p>
<h3>人物ごとの感情</h3><pre>@人物 澪、管理人
@事象 右腕が澪を狙う | 20,100,55,0,0,0,0,0,80
@視点 澪 | 知らない
@視点 管理人 | 知る | 24,100,55,0,0,0,0,0,80</pre>
<p>事象の数値は自分の危険、他者の危険、理不尽さ、喪失、危険の解消、目標の達成、受けた助け、自分の落ち度、相手との親しさの順に 0〜100。視点を省略した登場人物は共通の数値を使います。感情は代入の後、分岐の前に更新します。例　感情_管理人_心配 &gt;= 50</p>
<h3>接続の書式</h3><pre>-&gt; 行き先ID | 表示名 | 条件 | 重み</pre>
<p>末尾は省略できます。表示名で | を使うときは \\| と書きます。行頭の ::、@、!、-&gt;、\\ を本文に使う場合は前に \\ を付けます。</p>
<h3>場面の種類</h3>
<p>会話・行動・選択では、条件を満たす全ての行き先を提示します。条件は上から最初に成立した行、抽選は成立した行から重みに比例した１行を使います。結末で終了します。</p>
<pre>:: n4 抽選 物音
-&gt; n2 | 近い | | 3
-&gt; n3 | 遠い | | 1</pre>
<h3>知識と記憶</h3>
<pre>@記憶 世界 | 男湯の断湯 | 成立
@記憶 確認 | 管理人 | 男湯の断湯
@記憶 伝達 | 管理人 | 澪 | 男湯の断湯
@反応 男湯の断湯</pre>
<p>指定した順に記録します。世界_男湯の断湯 と 認識_澪_男湯の断湯 は別の変数です。肯定は 1、否定は -1、未知は 0。仮説_澪_共通水路の異常 は仮説の間だけ 1 になります。</p>
<h3>変数と条件</h3>
<p>開始時に初期値を設定し、各ノードで ! の行を上から実行してから接続を判定します。未設定は 0。整数の =、+=、-= が使えます。変数名は文字か _ で始めます。</p>
<pre>! 鍵 = 1
! 時間 -= 2
-&gt; n3 | 開ける | 鍵 == 1 &amp;&amp; 時間 &gt;= 0</pre>
<p>本文に {{時間}} と書くと、その場面で代入した後の値を表示します。</p><p>比較には ==、!=、&gt;、&lt;、&gt;=、&lt;= を使います。複数の条件は &amp;&amp; でつなぎます。</p>`,'wide');
}
function help(){
  dialog('PlotNote の使い方',`<h3>書き始める</h3><p>左の「シナリオ」の ＋ で新しい話を作れます。「メモ帳」の ＋ ならすぐに自由記述。メモを選択して「ノードにする」で、今のシナリオに独立した場面をコピーします。</p>
<h3>つなぐ</h3><p>カードを選んで内容を編集します。下の丸から次のカードへドラッグして接続。丸をクリックすると続きの場面ができます。「接続を追加」で一覧からも選べます。ノード編集の … から開始点を変更できます。</p>
<p>空白をドラッグして移動、ホイールで拡大縮小。左下の枠は全体表示、四角４つは自動整列です。</p>
<h3>手順を書く・試す</h3><p>「手順」で直接書いた変更は、反映または表示切替で図に戻ります。条件・処理タブで変数を設定し、「試し読み」で結果を確認します。「経路生成」で選択と抽選を自動で進めた１本の原稿を出力できます。作者メモは試し読みや生成原稿には出ません。</p>
<h3>本文から事象を計算する</h3><p>登場人物を登録して、本文に「管理人が澪をかばった」と入力します。本文の下から「感情」を開くと、事実の候補と、各人物に見えたことを分けて確認できます。名前を選び、誤解や見落としを直してください。数値は項目ごとに固定できます。</p>
<p>日本語の語句・助詞・役割を使った推定です。主語を省略した長文では誤る場合があります。「全員を比較」で根拠を確認できます。作例は「ファイル → 本文解析の作例」で追加できます。</p>
<h3>誰が何を知っているか</h3>
<p>「ファイル → 第１話の記憶を試す」で、断湯の確認から報告までを追えます。今の原稿は変わりません。</p>
<p>「登場人物 → 役割・過去」で開始前の記憶を登録できます。各場面の「記憶」で、世界の事実、本人の確認、伝達、信念、推論、想起、忘却を指定します。記録を指定すると本文からの自動記録に優先します。感情の自動計算は併用できます。</p>
<p>「記憶を比較」で、経路を切り替えて情報の出どころと分岐条件を確認できます。試し読みの「記憶」では通った道だけが表示されます。</p>
<h3>人物の感情を動かす</h3><p>上の「登場人物」で性格と感情の初期値を登録します。カードの「感情 → 手入力」で登場人物を指定し、事象を選びます。共通の数値を使うか、人物別に数値を変えるか、まだ知らない人を指定できます。事象がない場面では感情を保持します。</p>
<p>「経路別の感情」で今の話の先頭からの推移を比較できます。試し読みでは実際に選んだ道だけが「感情の履歴」に残ります。条件には 感情_澪_恐怖 &gt;= 60 のように書けます。値は創作用の目安です。</p>
<h3>保存と復元</h3><p>自動保存先はこのブラウザの１プロジェクト分です。別の端末に移すとき、プロジェクトを替えるときは「ファイル」から JSON を保存してください。Ctrl + S で JSON 保存、Ctrl + K で全文検索。</p>
<p class="hint">収録例は『湯けむり団地』澪編のゲーム版を再構成したものです。橋の抽選、数値条件、巨人が同行しない場合の台詞は編集用の例です。</p>`+
  btn('syntax','list','手順の書き方','手順の書き方','outline'),'wide');
}
let reader;
function startReading(all=false,seed=1234){
  reader={first:all?0:s.ci,all,seed:seed>>>0,stack:[],details:false};
  try {
    const init=Plot.apply(s.p.init), i=reader.first;
    step(i,s.p.chapters[i].nodes[0].id,init,reader.seed);
  }catch(e){dialog('初期値を確認してください','<p>'+esc(e.message)+'</p>'+btn('init','edit','初期値を編集'));}
}
function step(i,id,vars,seed){
  try{
    const state=Plot.enter(s.p.chapters[i],id,vars,seed,
      {people:profiles(),before:reader.stack.at(-1)?.moods});
    reader.stack.push({...state,i});readView();
  }catch(e){
    if(reader.stack.length) {
      $('#readerError').textContent=e.message;
    }else dialog('試し読みを開始できません','<p>'+esc(e.message)+'</p>');
  }
}
function readView(){
  const {i,current:n,vars,options}=reader.stack.at(-1);
  const ended=n.kind==='結末',more=!!s.p.chapters[i+1];
  const entries=Object.entries(vars).filter(([name])=>!/^(?:感情|世界|認識|仮説)_/.test(name));
  const variables=entries.map(([k,v])=>'<span>'+esc(k)+' = '+v+'</span>').join('');
  const buttons=options.map((e,j)=>{
    const auto=['条件','抽選'].includes(n.kind);
    const label=auto?'次へ':e.label||(options.length>1?s.p.chapters[i].nodes.find(a=>a.id===e.to)?.title:'')||'次へ';
    return btn('forward','arrow',label,label,'choice','data-i="'+j+'"');
  }).join('');
  dialog('試し読み','<div class="row runTools">'+btn('readAll','book','第１話から','最初のシナリオから読む')+btn('restart','restart','やり直す')+btn('generate','dice','経路生成')+
    '<div class="spacer"></div>'+btn('debug','sliders','変数','変数と抽選シードを確認',reader.details?'accent':'')+'</div>'+
    (reader.details?'<div class="runDebug"><div>'+(variables||'変数なし')+'</div><div class="row">抽選シード<input type="number" id="seed" aria-label="抽選シード" value="'+reader.seed+'">'+btn('seed','restart','再開','指定したシードで最初から')+'</div></div>':'')+
    '<div class="reading"><small>'+esc(s.p.chapters[i].title)+(n.place?'　/　'+esc(n.place):'')+'</small>'+
    '<h2>'+esc(shortTitle(n))+'</h2><div class="prose">'+esc(Plot.interpolate(n.body,vars))+'</div></div>'+
    '<div class="readState">'+moodBadge(reader.stack.at(-1))+btn('readMemory','book','記憶','この時点の記憶を確認','accent')+'</div>'+
    '<div id="readerError" class="warning"></div>'+buttons+
    (!options.length&&ended?'<p class="endText">このシナリオはここまでです</p>'+(more?btn('nextChapter','arrow','続けて読む　'+s.p.chapters[i+1].title,'次のシナリオへ','choice'):''):
      !options.length?'<p class="warning">進める接続がありません。接続先と条件を確認してください。</p>':'')+
    '<div class="row readFoot">'+btn('back','left','ひとつ戻る','ひとつ戻る','',reader.stack.length===1?'disabled':'')+'<div class="spacer"></div>'+
    btn('editRead','edit','この場面を編集')+'</div>','reader');
}

// Produce a linear manuscript from the actual execution path, leaving author notes out.
let generated;
function generateRun(seed,tryOther=false) {
  const {i}=reader.stack.at(-1);
  const ch=s.p.chapters[i];
  seed=seed>>>0;
  try{
    let result=Plot.generate(ch,s.p.init,seed,200,profiles());
    const ids=r=>r.frames.map(f=>f.current.id).join('/');
    const previous=generated?.route;
    if(tryOther && !result.error && previous===ids(result)) {
      for(let j=1;j<=20;j++) {
        const candidate=(seed+Math.imul(j,314159))>>>0;
        const test=Plot.generate(ch,s.p.init,candidate,200,profiles());
        if(ids(test)!==previous){result=test;seed=candidate;break;}
      }
    }
    const {frames,error}=result;
    const text=frames.map(({current:n,vars,taken,options})=>{
      const choice=options.length>1&&taken?.label?'\n▶ '+taken.label:'';
      return Plot.interpolate(n.body,vars)+choice;
    }).join('\n\n');
    generated={text,seed,frames,title:ch.title,route:ids(result)};
    const route=frames.map(f=>esc(shortTitle(f.current))).join(' → ');
    dialog('経路生成　'+ch.title,
      '<p class="hint">この話の先頭から初期値で開始。選択肢は等確率、抽選は重みに従います。同じシードで同じ経路を再現できます。</p>'+
      '<div class="row runTools">シード<input id="rollSeed" type="number" aria-label="生成シード" value="'+seed+'">'+
      btn('rerun','restart','生成')+btn('shuffle','dice','別の経路を試す','シードを変えて生成','outline')+'</div>'+
      '<div class="route">'+route+'</div>'+'<div class="row">'+btn('generatedTimeline','pulse','感情の履歴')+btn('generatedMemory','book','記憶')+'</div>'+(error?'<p class="warning">'+esc(error)+'</p>':
        tryOther&&previous===generated.route?'<p class="hint">今回試したシードでは経路が変わりませんでした。</p>':'')+
      '<div class="prose">'+esc(text)+'</div><div class="row end">'+btn('returnRead','left','試し読みに戻る')+
      '<div class="spacer"></div>'+btn('saveRun','download','本文を保存','生成した本文を TXT で保存','primary')+'</div>','reader generated');
  }catch(e){
    dialog('経路を生成できません','<p>'+esc(e.message)+'</p>'+btn('returnRead','left','試し読みに戻る'));
  }
}
