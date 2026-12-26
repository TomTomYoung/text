'use strict';
// The same snapshots drive the inspector, the live reader and the generated path.
function backgroundEditor(p){
  const b=p.background||Knowledge.background('','','');
  return '<div class="row backgroundTabs">'+btn('showTraits','','性格・感情','性格・感情','accent')+
    btn('showBackground','','役割・過去')+'</div>'+
    '<div id="backgroundForm" hidden>'+
    '<label class="field"><span>立場・役割</span><input id="actorRole" value="'+esc(b.role)+'" placeholder="ひなた湯の管理者"></label>'+
    '<label class="field"><span>責任を負う情報名（読点区切り）</span><input id="actorDuties" value="'+esc(b.duties.join('、'))+'" placeholder="女湯の断湯、男湯の断湯"></label>'+
    '<small>反応のきっかけか自動記録の情報名に一致すると、元々強さのある項目に他者の危険＋25、喪失＋5を加えます。役割名は説明用です。</small>'+
    '<label class="field"><span>物語が始まる前の記憶　１行に１件</span><textarea id="actorPrior" rows="5" placeholder="水路の構造 | 裏山から来た水路が二つに分かれる。">'+esc(Knowledge.priorText(b))+'</textarea></label>'+
    '<small>情報名の後に「 | 」で本人の記憶を書けます。先頭に ! を付けるとその情報を否定して覚えます。</small></div>';
}
function backgroundTab(open){
  $('#backgroundForm').hidden=!open;
  $('.profileForm').hidden=open;
  for(const el of $$('.backgroundTabs button'))el.classList.toggle('accent',(el.dataset.do==='showBackground')===open);
}
function captureBackground(){
  try{
    const b=Knowledge.background($('#actorRole').value,$('#actorDuties').value,$('#actorPrior').value);
    if(b.role||b.duties.length||b.prior.length)profileDraft.background=b;
    else delete profileDraft.background;
    return true;
  }catch(e){
    backgroundTab(true);$('#actorError').textContent=e.message;$('#actorPrior').focus();return false;
  }
}
const memorySign=v=>v>0?'成立':v<0?'不成立':'未設定';
const memoryLabel=op=>op.kind==='世界'?'世界 · '+memorySign(op.sign):
  op.kind==='伝達'?op.from+' → '+op.who:op.who+' · '+op.kind+(op.kind==='信念'?'（'+memorySign(op.sign)+'）':'');
function knownTopics(){
  const keys=new Set();
  for(const p of profiles())if(p.background){
    for(const x of p.background.prior)keys.add(x.key);
    for(const k of p.background.duties)keys.add(k);
  }
  for(const ch of s.p.chapters)for(const n of ch.nodes){
    if(n.reaction)keys.add(n.reaction);
    for(const op of n.memory||[])keys.add(op.key);
  }
  const {routes}=previewPaths();
  for(const r of routes)for(const key of Knowledge.topics(r.at(-1).memory))keys.add(key);
  return '<datalist id="memoryTopics">'+[...keys].map(k=>option(k,k)).join('')+'</datalist>';
}
function memoryPanel(n){
  const {routes,errors}=previewPaths(),frame=routes[0]?.at(-1);
  const warnings=new Set([...errors,...routes.flatMap((r,i)=>r.at(-1).memory.warnings.map(w=>routes.length>1?'経路 '+(i+1)+'　'+w:w))]);
  const manual=n.memory!==undefined;
  const list=(n.memory||[]).map((op,i)=>{
    const attr='data-i="'+i+'"';
    return '<div class="row memoryOp">'+btn('editMemory','',memoryLabel(op)+'\n'+op.key,'編集　'+memoryLabel(op)+'　'+op.key,'',attr)+
      btn('raiseMemory','','↑','１つ前へ移動','',attr+(i?'':' disabled'))+
      btn('removeMemory','close','','この記録を外す','',attr)+'</div>';
  }).join('');
  const actor=frame?.memory.log.find(x=>x.who&&x.sign);
  const rule=actor?Knowledge.variable('認識',actor.key,actor.who)+' == '+actor.sign:'認識_澪_男湯の断湯 == 1';
  return '<div class="memoryPanel"><div class="row">'+btn('compareMemory','book','記憶を比較','経路別に記憶を比較','primary')+
    btn('editBackground','user','役割・過去','人物の役割・過去を編集','accent')+'</div>'+
    '<div class="row"><strong>この場面での記録</strong><div class="spacer"></div>'+btn('addMemory','plus','追加','記録を追加','outline')+'</div>'+
    '<label class="field"><select id="memoryMode" aria-label="記録方法">'+option('auto','本文解析から自動で記録',manual?'manual':'auto')+
    option('manual','指定した順に記録',manual?'manual':'auto')+'</select></label>'+
    (manual?list||'<p class="hint">追加するまで記憶は変わりません。</p>':
      '<p class="hint">'+(n.analysis?.enabled?'事実と人物の認識を自動で記録します。':'感情タブで本文解析を有効にすると自動で記録します。')+'追加すると指定した記録のみを使います。</p>')+
    [...warnings].map(w=>'<small class="warning">'+esc(w)+'</small>').join('')+
    '<div class="reactionBox"><span>感情が動くきっかけ</span>'+btn('editReaction','edit',n.reaction||'指定なし','反応のきっかけを設定','outline')+
    '<small>'+(n.reaction?'この情報を新しく得た人、認識を改めた人、思い出した人だけ反応します。':'指定すると、同じ知らせの繰り返しで感情が二重に動くのを防げます。')+'</small></div>'+
    '<small>分岐条件の例</small><code>'+esc(rule)+'</code></div>';
}
function updateMemory(n,fn){
  record();fn(n);persist();refreshEvent();
}
let editingMemory;
function editMemory(index){
  editingMemory=index;
  const op=selected().memory?.[index];
  const kind=op?.kind||'世界';
  dialog(op?'記録の編集':'記録を追加',
    '<label class="field"><span>操作</span><select id="memoryKind">'+Object.keys(Knowledge.fields).map(k=>option(k,k,kind)).join('')+'</select></label>'+
    '<div id="memoryFields"></div>'+knownTopics()+
    '<div class="warning" role="alert" id="memoryError"></div><div class="row end">'+btn('close','','キャンセル')+
    btn('saveMemory','check',op?'変更を保存':'追加','記録を保存','primary')+'</div>','memoryEdit');
  drawMemoryFields(op);
}
function drawMemoryFields(op){
  const kind=$('#memoryKind').value;
  const all=[...new Set([...names(selected()),...Affect.roster(s.p),op?.from,op?.who].filter(Boolean))];
  const values={from:all[0],who:all[kind==='伝達'?1:0],sign:'成立'};
  if(op)Knowledge.fields[op.kind].forEach((f,i)=>values[f]=Knowledge.argsOf(op)[i]);
  for(const el of $$('[data-memory-field]'))values[el.dataset.memoryField]=el.value;
  if(values.who===values.from&&kind==='伝達')values.who=all.find(a=>a!==values.from);
  const label={key:'情報名',sign:'状態',who:kind==='伝達'?'受け取る人':'人物',from:'伝える人',needs:'推論に必要な情報名（読点区切り）'};
  $('#memoryFields').innerHTML='<p class="hint">'+Knowledge.help[kind]+'</p>'+Knowledge.fields[kind].map(f=>{
    const attr=' data-memory-field="'+f+'"';
    const items=f==='sign'?['成立','不成立']:['who','from'].includes(f)?all:null;
    return '<label class="field"><span>'+label[f]+'</span>'+(items?
      '<select'+attr+'>'+items.map(a=>option(a,a,values[f])).join('')+'</select>':
      '<input'+attr+' value="'+esc(values[f])+'" '+(f==='key'?'list="memoryTopics" placeholder="例　男湯の断湯"':'placeholder="水路の構造、女湯の断湯、男湯の断湯"')+'>')+'</label>';
  }).join('');
  $('#memoryError').textContent=!all.length&&kind!=='世界'?'先に登場人物を登録してください。':'';
}
function saveMemory(){
  try{
    const op=Knowledge.parseOp($('#memoryKind').value,$$('[data-memory-field]').map(x=>x.value));
    close();
    updateMemory(selected(),n=>{
      n.memory??=[];
      if(editingMemory<0)n.memory.push(op);else n.memory[editingMemory]=op;
    });
  }catch(e){$('#memoryError').textContent=e.message;}
}
function editReaction(){
  dialog('感情が動くきっかけ','<label class="field"><span>情報名（空欄で解除）</span>'+
    '<input id="memoryReaction" list="memoryTopics" value="'+esc(selected().reaction)+'" placeholder="例　男湯の断湯"></label>'+knownTopics()+
    '<p class="hint">この情報を新しく得た人、認識を改めた人、思い出した人に、その場面の事象を適用します。「知らない」設定の人には適用しません。</p>'+
    '<div id="memoryError" class="warning" role="alert"></div><div class="row end">'+btn('close','','キャンセル')+btn('saveReaction','check','保存','保存','primary')+'</div>');
}
document.addEventListener('change',e=>{
  if(e.target.id==='memoryKind')drawMemoryFields();
  if(e.target.id==='memoryMode'){
    const n=selected();
    if(e.target.value==='manual')updateMemory(n,x=>x.memory=[]);
    else if(!n.memory.length)updateMemory(n,x=>delete x.memory);
    else{
      e.target.value='manual';
      confirmBox('自動記録に戻す','この場面で指定した記録を消し、本文解析から記憶を作ります。','自動に戻す',()=>{
        close();updateMemory(n,x=>delete x.memory);
      });
    }
  }
  if(e.target.id==='memoryVisit'){memoryView.index=+e.target.value;renderMemory();}
  if(e.target.id==='memoryRoute'){memoryView.route=+e.target.value;memoryView.index=memoryPath().length-1;renderMemory();}
});

let memoryView;
const memoryPath=()=>memoryView.routes[memoryView.route];
function openMemory(origin){
  let routes,errors=[],truncated=false,people=profiles();
  if(origin==='demo'){
    const sample=example();people=sample.characters;
    routes=[Plot.generate(sample.chapters[0],sample.init,1,200,people).frames];
  }else if(origin==='read')routes=[reader.stack];
  else if(origin==='run')routes=[generated.frames];
  else ({routes,errors,truncated}=previewPaths());
  if(!routes.length){
    dialog('記憶を比較','<p class="warning">'+esc(errors[0]||'この話の先頭から到達できません。接続や前提となる情報を確認してください。')+'</p>');
    return;
  }
  memoryView={origin,routes,route:0,index:origin==='demo'?0:routes[0].length-1,people,truncated,errors};
  renderMemory();
}
function leaveMemory(){
  if(memoryView.origin==='read')readView();
  else if(memoryView.origin==='run')generateRun(generated.seed);
  else close();
}
function memoryCell(m,name,key){
  const item=Knowledge.stateOf(m,name,key);
  if(!item)return '<td class="unknown">'+(name?'未知':'未設定')+'</td>';
  const conflict=name&&m.world[key]&&m.world[key].sign!==item.sign;
  const fresh=item.turn===m.turn&&item.changed;
  const recalled=m.log.some(e=>e.key===key&&e.who===name&&e.kind==='想起');
  const tag=!name?memorySign(item.sign):item.hypothesis?'仮説':item.sign<0?'否定':item.kind==='伝達'?'伝聞':item.kind;
  const via=!name?'':item.kind==='伝達'?item.via+'から':item.sign<0?item.kind:item.hypothesis?'本人の推論':'';
  return '<td class="'+(conflict?'conflict':fresh||recalled?'fresh':'')+'">'+esc(tag)+
    (via?'<small>'+esc(via)+'</small>':'')+(conflict?'<small>事実と相違</small>':recalled?'<small>想起</small>':'')+'</td>';
}
function showRecord(r){
  const desc=r.kind==='伝達'?r.via+' → '+r.who:(r.who?r.who+' が ':'')+r.kind;
  const detail=r.kind==='推論'?'前提　'+r.via:r.kind==='想起'?r.via:r.kind==='伝達'&&r.hypothesis?'仮説として伝達':
    r.kind==='忘却'?'':!r.sign?'':!r.who||r.sign<0?memorySign(r.sign):'';
  return '<div class="mRecord"><b>'+esc(desc)+'</b><span>'+esc(r.key)+(detail?'<small>'+esc(detail)+'</small>':'')+'</span></div>';
}
function memoryHistory(path,keys,people){
  return '<details class="mHistory"><summary>情報ごとの履歴と分岐条件</summary>'+keys.map(key=>{
    const items=[];
    for(const p of people)for(const prior of p.background?.prior||[])if(prior.key===key)
      items.push('<li>開始前　'+esc(p.name)+' · '+(prior.sign<0?'否定':'肯定')+'　'+esc(prior.note)+'</li>');
    path.forEach((frame,i)=>{
      for(const r of frame.memory.log)if(r.key===key)items.push('<li>'+num(i)+'　'+esc(shortTitle(frame.current))+'　'+
        esc(r.kind==='伝達'?r.via+' → '+r.who:(r.who||'')+' '+r.kind)+'　'+
        (r.hypothesis?'仮説':r.sign<0?'否定':r.sign?'肯定':'忘却')+'</li>');
    });
    const m=path.at(-1).memory;
    const conditions=[Knowledge.variable('世界',key)+' == '+(m.world[key]?.sign||0)];
    for(const name of Object.keys(m.byName)){
      const record=Knowledge.knows(m,name,key);
      conditions.push(Knowledge.variable('認識',key,name)+' == '+(record?.sign||0));
      if(record?.hypothesis)conditions.push(Knowledge.variable('仮説',key,name)+' == 1');
    }
    return '<details><summary>'+esc(key)+'</summary><ol>'+items.join('')+'</ol><pre>'+esc(conditions.join('\n'))+'</pre></details>';
  }).join('')+'</details>';
}
function renderMemory(){
  const {origin,routes,route,index,people,truncated,errors}=memoryView;
  const path=memoryPath(),visited=path.slice(0,index+1),frame=path[index],m=frame.memory;
  const actors=[...new Set([...visited.flatMap(f=>[...names(f.current),...f.changes.map(c=>c.name)]),
    ...Object.keys(m.byName).filter(a=>Object.keys(m.byName[a]).length),...visited.flatMap(f=>f.memory.log.map(r=>r.who).filter(Boolean))])];
  const keys=[...new Set([...Knowledge.topics(m),...visited.flatMap(f=>f.memory.log.map(r=>r.key))])];
  const selector=routes.length<2?'':'<select aria-label="比較する経路" id="memoryRoute">'+routes.map((p,i)=>
    option(i,'経路 '+(i+1)+'　'+p.map(f=>shortTitle(f.current)).join(' → '),route)).join('')+'</select>';
  const tools='<div class="memoryTools">'+selector+'<div class="row">'+btn('memoryPrev','left','','前の場面','outline',index?'':'disabled')+
    '<select id="memoryVisit" aria-label="記憶を見る場面">'+path.map((f,i)=>option(i,num(i)+'　'+shortTitle(f.current),index)).join('')+'</select>'+
    btn('memoryNext','right','','次の場面','outline',index===path.length-1?'disabled':'')+'</div></div>';
  const table=!keys.length?'<p class="hint">ここまでに記録された情報はありません。</p>':
    '<div class="memoryScroll"><table class="memoryTable"><thead><tr><th>情報</th><th>世界</th>'+
    actors.map(a=>'<th>'+esc(a)+'</th>').join('')+'</tr></thead><tbody>'+keys.map(key=>
      '<tr><th>'+esc(key)+'</th>'+['',...actors].map(a=>memoryCell(m,a,key)).join('')+'</tr>').join('')+'</tbody></table></div>';
  const reactions=frame.changes.map(c=>{
    const p=Affect.identity(people,c.name);
    const delta=c.next.map((v,i)=>Math.round(v)-Math.round(c.prev[i]));
    const largest=delta.reduce((best,v,i)=>Math.abs(v)>Math.abs(delta[best])?i:best,0);
    const axis=frame.reading?.people.some(v=>v.seen.some(e=>e.kind==='trouble'))||
      m.log.some(e=>e.who===c.name&&e.hypothesis)&&delta[2]?2:largest;
    const duty=frame.reading?.people.find(v=>v.name===c.name)?.adjustment;
    const change=!delta.some(Boolean)&&axis!==2?'変化なし':Affect.feelings[axis]+' '+Math.round(c.prev[axis])+' → '+Math.round(c.next[axis]);
    return '<div><b>'+esc(c.name)+'</b>　'+change+
      '<small>'+esc([p.background?.role,!c.aware?c.reason||'知らない':duty?'担当　'+duty:c.automatic?'本文解析':'手入力'].filter(Boolean).join(' · '))+'</small></div>';
  }).join('');
  const notes=[...errors,...m.warnings,...(truncated?['探索上限のため経路の一部を表示しています。']:[])];
  const exit=origin==='read'||origin==='run'?btn('leaveMemory','left',origin==='read'?'試し読みに戻る':'生成結果に戻る'):'';
  dialog(origin==='demo'?'澪からの電話　記憶の作例':'人物別の記憶',tools+
    '<div class="memoryContent">'+(origin==='demo'?'<p class="memBody">'+esc(frame.current.body)+'</p>':'')+
    notes.map(w=>'<p class="warning">'+esc(w)+'</p>').join('')+
    '<div class="mReactions">'+reactions+'</div>'+table+'<small>色付きの欄はこの場面で変化・想起した情報です。仮説は未確定です。</small>'+
    '<h3>この場面の記録</h3>'+(m.log.map(showRecord).join('')||'<small>記憶の更新はありません。</small>')+
    (keys.length?memoryHistory(visited,keys,people):'')+'</div>'+exit,'memoryDisplay');
}
function memoryAction(key,el){
  const i=+el?.dataset.i;
  switch(key){
    case 'editBackground':openProfiles(names(selected())[0]);backgroundTab(true);break;
    case 'showBackground':case 'showTraits':backgroundTab(key==='showBackground');break;
    case 'memoryDemo':openMemory('demo');break;
    case 'compareMemory':openMemory('edit');break;
    case 'readMemory':openMemory('read');break;
    case 'generatedMemory':openMemory('run');break;
    case 'leaveMemory':leaveMemory();break;
    case 'memoryNext':case 'memoryPrev':
      memoryView.index+=key==='memoryNext'?1:-1;
      renderMemory();break;
    case 'editMemory':case 'addMemory':editMemory(key==='addMemory'?-1:i);break;
    case 'removeMemory':updateMemory(selected(),n=>n.memory.splice(i,1));break;
    case 'raiseMemory':updateMemory(selected(),n=>n.memory.splice(i-1,0,n.memory.splice(i,1)[0]));break;
    case 'saveMemory':saveMemory();break;
    case 'editReaction':editReaction();break;
    case 'saveReaction':{
      const reaction=$('#memoryReaction').value.trim();
      if(reaction&&!Knowledge.validNode({reaction})){
        $('#memoryError').textContent='情報名を１件だけ入力してください。';break;
      }
      close();updateMemory(selected(),n=>{if(reaction)n.reaction=reaction;else delete n.reaction;});break;
    }
    default:return false;
  }
  return true;
}
