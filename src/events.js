'use strict';
const emptyChapter=title=>({title,nodes:[Plot.node('n1')]});
function exportText(filename,content,json=false){
  const blob=new Blob([content],{type:json?'application/json':'text/plain;charset=utf-8'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=filename.replace(/[\\/:*?"<>|]/g,'_');
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function exportJSON(){
  if(!applyScript())return;
  exportText(s.p.name+'.plotnote.json',JSON.stringify(s.p,null,2),true);
}
function changeProject(p,ci=0){
  record();
  s={p,ci,id:p.chapters[ci].nodes[0].id,mi:0,mode:'graph',draft:null};
  openChapter(ci);
}
function replaceProject(p,ci=0){
  confirmBox('「'+p.name+'」を開く','今のプロジェクトの自動保存を置き換えます。「元に戻す」は再読み込みまで使えます。','開く',()=>{close();changeProject(p,ci);});
  $('.dialogBody .row').insertAdjacentHTML('afterbegin',btn('export','download','現在の JSON を保存'));
}
function upload(action){
  const file=$('#upload');
  file.value='';file.dataset.action=action;
  file.accept=action==='import'?'.json,application/json':'.txt,.md,text/plain';
  file.click();
}
$('#upload').addEventListener('change',async e=>{
  const file=e.target.files[0], action=e.target.dataset.action;
  if(!file)return;
  try{
    const text=(await file.text()).replace(/^\uFEFF/,'');
    const title=file.name.replace(/\.[^.]*$/,'');
    if(action==='import') replaceProject(Plot.validate(JSON.parse(text)));
    else if(action==='importNote'){close();newNote(title,text);}
    else {
      const nodes=Plot.parse(text);
      close();record();s.p.chapters.push({title,nodes});openChapter(s.p.chapters.length-1);
    }
  }catch(err){dialog('ファイルを開けません','<p>'+esc(err.message)+'</p><p>現在の原稿を保持しています。</p>');}
});
function addExit(){
  record();
  selected().exits.push(Plot.edge());
  renderPanel();issueCount();persist();
  $$('.exit select').at(-1).focus();
}
function focusEdge(id,i){
  tab='logic';s.id=id;showPanel=true;
  renderPanel();drawNodes();drawLinks();persist();
  const el=$$('.exit')[i];
  el?.scrollIntoView({block:'center'});
  $('input',el||panel)?.focus();
}
function nodeMenu(){
  menu(shortTitle(selected()),[
    ['copyNode','copy','ノードを複製'],['first','flag','ここを開始にする'],
    ['deleteNode','trash','ノードを削除']
  ]);
}
function chapterMenu(){
  if(s.mode==='notes')return menu(shortTitle(note()),[['renameNote','edit','メモ名を変更'],['exportNote','download','テキスト保存'],['deleteNote','trash','メモを削除']]);
  menu(shortTitle(chapter()),[
    ['renameChapter','edit','シナリオ名を変更'],['copyChapter','copy','シナリオを複製'],
    s.ci>0&&['earlier','left','ひとつ前へ移動'],s.ci<s.p.chapters.length-1&&['later','right','ひとつ後へ移動'],
    ['deleteChapter','trash','シナリオを削除']
  ]);
}
function action(key,el){
  const i=Number(el?.dataset.i), id=el?.dataset.id;
  // Keep an unparseable manuscript in the editor until repaired or explicitly discarded.
  const allowDraft=['help','syntax','memoryDemo','close','sidebar','revert','confirm','exportScript','append','undo','redo','files','script','apply'];
  if(!allowDraft.includes(key)&&!applyScript()) {if(modal.open)close();return;}
  const n=selected(), ch=chapter(), nodes=ch.nodes;
  switch(key){
    case 'ledger': openLedger();break;
    case 'plans': openPlans();break;
    case 'audit': openAudit();break;
    case 'sidebar':
      if(small())stage.classList.toggle('openNav');
      else stage.classList.toggle('noNav');
      break;
    case 'close':if(modal.open&&modal.classList.contains('memoryDisplay'))leaveMemory();else if($('[data-do=leaveTimeline]',modal)&&modal.open)emotionAction('leaveTimeline');else close();break;
    case 'confirm':onConfirm();break;
    case 'files':fileMenu();break;
    case 'help':help();break;
    case 'syntax':syntax();break;
    case 'import':case 'importNote':case 'importScript':upload(key);break;
    case 'export':exportJSON();break;
    case 'exportScript':exportText(shortTitle(ch)+'.txt',s.draft??Plot.script(nodes));break;
    case 'exportNote':exportText(shortTitle(note())+'.txt',note().body);break;
    case 'undo':case 'redo':historyMove(key==='redo');break;
    case 'graph':case 'script':case 'notes':changeMode(key);break;
    case 'chapter':openChapter(i);break;
    case 'note':openNote(i);break;
    case 'newNote':newNote();break;
    case 'search':search();break;
    case 'result':
      close();
      if(id){openChapter(i,id);selectNode(id);}
      else openNote(i);
      break;
    case 'chapterMenu':chapterMenu();break;
    case 'nodeMenu':nodeMenu();break;
    case 'sample':replaceProject(example(),2);break;
    case 'newProject':
      ask('新しいプロジェクト','プロジェクト名','',v=>{
        // Confirmation is opened after the naming dialog closes.
        setTimeout(()=>replaceProject({format:'PlotNote/1',name:v,init:'',chapters:[emptyChapter('はじまり')],notes:[]}),0);
      });break;
    case 'renameProject':ask('プロジェクト名','名前',s.p.name,v=>{record();s.p.name=v;header();renderNav();persist();});break;
    case 'newChapter':ask('シナリオを追加','シナリオ名','',v=>{
      record();s.p.chapters.push(emptyChapter(v));openChapter(s.p.chapters.length-1);
      if(small())selectNode('n1');
      $('[data-field=title]')?.focus();
    });break;
    case 'renameChapter':ask('シナリオ名','名前',ch.title,v=>{record();ch.title=v;header();renderNav();persist();});break;
    case 'renameNote':ask('メモ名','名前',note().title,v=>{record();note().title=v;render();persist();});break;
    case 'copyChapter':{
      close();record();
      const copy=structuredClone(ch);delete copy.storyId;copy.title+=' のコピー';
      s.p.chapters.splice(s.ci+1,0,copy);openChapter(s.ci+1);break;
    }
    case 'earlier':case 'later':{
      close();record();
      const next=s.ci+(key==='earlier'?-1:1);
      s.p.chapters.splice(s.ci,1);s.p.chapters.splice(next,0,ch);openChapter(next);break;
    }
    case 'deleteChapter':confirmBox('シナリオを削除','「'+shortTitle(ch)+'」の全ノードを削除します。','削除する',()=>{
      close();record();s.p.chapters.splice(s.ci,1);
      if(!s.p.chapters.length)s.p.chapters.push(emptyChapter('はじまり'));
      openChapter(Math.min(s.ci,s.p.chapters.length-1));
    },true);break;
    case 'deleteNote':confirmBox('メモを削除','「'+shortTitle(note())+'」を削除します。','削除する',()=>{
      close();record();s.p.notes.splice(s.mi,1);s.mi=Math.max(0,s.mi-1);
      if(!s.p.notes.length)openChapter(s.ci,s.id);
      else openNote(s.mi);
    },true);break;
    case 'init':ask('変数の初期値','１行に１つずつ記入　例　時間 = 0',s.p.init,v=>{Plot.apply(v);record();s.p.init=v;persist();},true);break;
    case 'apply':if(applyScript()){renderScript();toast('ノード図に反映しました');}break;
    case 'append':{
      const t=$('#source'),ids=Array.from(t.value.matchAll(/^::\s+(\S+)/gm),m=>({id:m[1]}));
      t.value+='\n\n:: '+Plot.nextId(ids)+' 会話 ';
      t.focus();t.selectionStart=t.selectionEnd=t.value.length;t.scrollTop=t.scrollHeight;
      updateField(t);break;
    }
    case 'revert':
      if(s.draft!==null)confirmBox('未反映の手順を戻す','直前に図に反映した内容へ戻します。','戻す',()=>{close();record();s.draft=null;renderScript();persist();});
      else toast('未反映の変更はありません');
      break;
    case 'noteToNode':{
      const t=$('#notepad'), body=t.value.slice(t.selectionStart,t.selectionEnd)||t.value;
      if(!body.trim()){toast('本文を入力してからノードにできます');t.focus();break;}
      const copy=Plot.node('',note().title||body.split('\n')[0].slice(0,24));copy.body=body;
      record();
      const target=Number($('#noteDestination').value);
      if(target!==s.ci){s.ci=target;s.id=chapter().nodes[0].id;camera=null;}
      insertNode(false,copy);toast('「'+chapter().title+'」にコピーしました。接続先を指定できます');break;
    }
    case 'castMemo':{
      const cast=names(n);record();
      n.memo+=(n.memo?'\n\n':'')+(cast.length?cast:['人物']).map(a=>'【'+a+'】\n知っていること　\n感情　\n目的　').join('\n\n');
      renderPanel();persist();const t=$('[data-field=memo]');t.focus();t.scrollTop=t.scrollHeight;break;
    }
    case 'copyMemo':
      if(n.memo)newNote(shortTitle(n),n.memo);
      else toast('この場面のメモを入力してください');
      break;
    case 'tab':tab=el.dataset.tab;renderPanel();break;
    case 'hidePanel':showPanel=false;renderPanel();break;
    case 'add':record();insertNode();break;
    case 'continue':record();insertNode(true);break;
    case 'jump':selectNode(id);break;
    case 'editEdge':focusEdge(id,i);break;
    case 'addExit':addExit();break;
    case 'upExit':case 'removeExit':{
      record();const [e]=n.exits.splice(i,1);
      if(key==='upExit')n.exits.splice(i-1,0,e);
      renderPanel();drawLinks();issueCount();persist();break;
    }
    case 'copyNode':{
      close();record();const copy=structuredClone(n);
      copy.title+=' のコピー';insertNode(false,copy);break;
    }
    case 'first':
      close();record();nodes.splice(nodes.indexOf(n),1);nodes.unshift(n);
      Plot.layout(nodes);render();fit(true);persist();break;
    case 'deleteNode':{
      const links=nodes.flatMap(t=>t.exits).filter(e=>e.to===n.id).length;
      confirmBox('ノードを削除','「'+shortTitle(n)+'」と、この場面への接続 '+links+' 件を削除します。','削除する',()=>{
        close();record();nodes.splice(nodes.indexOf(n),1);
        for(const t of nodes)t.exits=t.exits.filter(e=>e.to!==n.id);
        if(!nodes.length)nodes.push(Plot.node('n1'));
        s.id=nodes[0].id;tab='content';render();reveal(selected());persist();
      },true);break;
    }
    case 'zoomIn':zoom(Math.round((camera.z+.1)*100)/100);break;
    case 'zoomOut':zoom(Math.round((camera.z-.1)*100)/100);break;
    case 'resetZoom':zoom(1);break;
    case 'fit':fit();break;
    case 'layout':record();Plot.layout(nodes);drawNodes();drawLinks();fit();persist();break;
    case 'diagnose':if(s.mode==='script')renderScript();diagnose();break;
    case 'fix':close();changeMode('graph');selectNode(id);tab=el.dataset.issueTab||'logic';renderPanel();break;
    case 'play':startReading();break;
    case 'readAll':startReading(true,reader.seed);break;
    case 'restart':startReading(reader.all,reader.seed);break;
    case 'seed':startReading(reader.all,Number($('#seed').value));break;
    case 'generate':generateRun(reader.seed);break;
    case 'shuffle':generateRun((generated.seed+123457)>>>0,true);break;
    case 'rerun':generateRun(Number($('#rollSeed').value));break;
    case 'returnRead':readView();break;
    case 'saveRun':exportText(generated.title+'-'+generated.seed+'.txt',generated.text);break;
    case 'debug':reader.details=!reader.details;readView();break;
    case 'forward':case 'nextChapter':{
      const a=reader.stack.at(-1);
      if(key==='forward')step(a.i,a.options[i].to,a.vars,a.seed);
      else step(a.i+1,s.p.chapters[a.i+1].nodes[0].id,a.vars,a.seed);
      break;
    }
    case 'back':if(reader.stack.length>1)reader.stack.pop();readView();break;
    default:if(!memoryAction(key,el))emotionAction(key,el);break;
    case 'editRead':{
      const a=reader.stack.at(-1);close();openChapter(a.i,a.current.id);selectNode(a.current.id);break;
    }
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]');
  if(!el)return;
  action(el.dataset.do,el);
});
document.addEventListener('input',e=>{
  if(e.target.id==='query')results(e.target.value);
  else if(e.target.dataset.field)updateField(e.target);
});
document.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if(modal.open) {
    if(e.key==='Escape'&&modal.classList.contains('memoryDisplay')){
      e.preventDefault();leaveMemory();return;
    }
    if(e.key==='Escape' && modal.classList.contains('emotionDialog') && $('[data-do=leaveTimeline]')){
      e.preventDefault();emotionAction('leaveTimeline');return;
    }
    if(e.key==='Enter'&&e.target.matches('input#answer')){e.preventDefault();onConfirm();}
    return;
  }
  const editing=e.target.matches('input,textarea,select');
  const key=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey) {
    if(key==='s'){e.preventDefault();exportJSON();}
    if(key==='k'){e.preventDefault();action('search');}
    if(!editing&&(key==='z'||key==='y')){e.preventDefault();historyMove(key==='y'||e.shiftKey);}
  }else if(key==='escape'){
    if(stage.classList.contains('openNav'))stage.classList.remove('openNav');
    else if(s.mode==='graph')action('hidePanel');
  }else if(!editing&&key==='delete'&&s.mode==='graph')action('deleteNode');
});
$$('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
evening($('#dusk'));
render();
if(storageError)toast('自動保存を利用できません。ファイルから JSON を保存してください');
let oldWidth=view.clientWidth,oldHeight=view.clientHeight;
new ResizeObserver(()=>{
  if(!$('#canvas'))return;
  if(view.clientWidth!==oldWidth||view.clientHeight!==oldHeight){
    oldWidth=view.clientWidth;oldHeight=view.clientHeight;fit(true);
  }
}).observe(view);
