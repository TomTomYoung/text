'use strict';
const $ = (q,el=document)=>el.querySelector(q);
const $$ = (q,el=document)=>[...el.querySelectorAll(q)];
const esc = s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const num = i=>String(i+1).padStart(2,'0');
const shortTitle = n=>n.title.trim()||(!n.kind && n.body?.trim().split('\n')[0].slice(0,28))||'無題';
const btn = (action,symbol,label='',title=label,cls='',extra='')=>
  '<button class="'+cls+'" data-do="'+action+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" '+extra+'>'+
  (symbol?icon(symbol):'')+(label?'<span>'+esc(label)+'</span>':'')+'</button>';
const field = (name,label,value,placeholder='',multi=false,extra='')=>
  '<label class="field"><span>'+label+'</span>'+(multi?
  '<textarea data-field="'+name+'" placeholder="'+esc(placeholder)+'" '+extra+'>'+esc(value)+'</textarea>':
  '<input data-field="'+name+'" placeholder="'+esc(placeholder)+'" value="'+esc(value)+'" '+extra+'>')+'</label>';
const option = (id,name,key)=>'<option value="'+esc(id)+'" '+(key===id?'selected':'')+'>'+esc(name)+'</option>';
const kindIcon = k=>['chat','action','branch','diamond','dice','flag'][Plot.kinds.indexOf(k)];
const kindClass = k=>'k'+Plot.kinds.indexOf(k);
const count = s=>Array.from(s).length.toLocaleString()+' 文字';
const stage=$('#app'), view=$('#view'), panel=$('#inspector'), modal=$('#modal');
const small=()=>matchMedia('(max-width: 850px)').matches;
const key='plotnote.workspace.v1';
const sampleState=()=>({p:example(),ci:2,id:'n1',mi:0,mode:'graph',draft:null});
let s=sampleState(), lastStored, storageError=false, writeConflict=false;
let tab='content', showPanel=!small(), camera=null, lastMode='graph', toastTimer;
let undoStack=[], redoStack=[], batch=null, lastEdit=0;
const chapter=()=>s.p.chapters[s.ci];
const selected=()=>chapter().nodes.find(n=>n.id===s.id);
const note=()=>s.p.notes[s.mi];
const check=()=>Plot.inspect(chapter(),profiles());
try {
  lastStored=localStorage.getItem(key);
  if(lastStored){
    const v=JSON.parse(lastStored);
    Plot.validate(v.p);
    if(!v.p.chapters[v.ci]?.nodes.some(n=>n.id===v.id) || !['graph','script','notes'].includes(v.mode) ||
       (v.mode==='notes' && !v.p.notes[v.mi])) throw Error('invalid selection');
    s=v;
  }
} catch { storageError=true; }
function toast(msg) {
  $('#toast').textContent=msg;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3400);
}
function saved() {
  $('#save').classList.toggle('warning',storageError||writeConflict);
  $('#save').innerHTML=storageError||writeConflict?icon('alert')+(writeConflict?'別タブで変更・未保存':'自動保存不可'):
    icon('circle',15)+(s.draft!==null?'下書き保存済み':'保存済み');
  $('#save').title='このブラウザに自動保存。ファイルから JSON を保存できます';
  $('[data-do=undo]').disabled=!undoStack.length;
  $('[data-do=redo]').disabled=!redoStack.length;
}
function persist(){
  try {
    if (!writeConflict && !storageError) {
      const json=JSON.stringify(s);
      if(localStorage.getItem(key)!==lastStored) writeConflict=true;
      else if(json!==lastStored) {
        localStorage.setItem(key,json);
        lastStored=json;
      }
    }
  } catch {storageError=true; toast('自動保存ができません。「ファイル」から JSON を保存してください');}
  saved();
}
window.addEventListener('storage',e=>{
  if((e.key===key || e.key===null) && e.newValue!==lastStored) {
    writeConflict=true;
    saved();
    toast('別のタブで変更がありました。このタブの変更は JSON で保存してください');
  }
});
window.addEventListener('beforeunload',e=>{ if((writeConflict||storageError)&&undoStack.length){e.preventDefault();e.returnValue=true;} });
function record(group=null){
  const now=Date.now();
  if(!group || batch!==group || now-lastEdit>900) {
    undoStack.push(JSON.stringify(s));
    if(undoStack.length>60) undoStack.shift();
  }
  batch=group; lastEdit=now;
  redoStack=[];
}
function historyMove(reverse){
  const from=reverse?redoStack:undoStack;
  if(!from.length)return;
  (reverse?undoStack:redoStack).push(JSON.stringify(s));
  s=JSON.parse(from.pop());
  batch=null; camera=null; tab='content';
  render(); persist();
}
function renderNav(){
  $('#nav').innerHTML=[['chapters','シナリオ','newChapter','シナリオを追加'],['notes','メモ帳','newNote','メモを追加']].map(([key,name,action,help])=>
    '<div class="sectionTitle">'+name+'<small>'+s.p[key].length+'</small>'+btn(action,'plus','',help)+'</div>'+
    s.p[key].map((entry,i)=>{
      const scene=key==='chapters', active=scene?s.ci===i&&s.mode!=='notes':s.mi===i&&s.mode==='notes';
      return '<button data-do="'+(scene?'chapter':'note')+'" data-i="'+i+'" class="navItem '+(active?'chosen':'')+'" title="'+esc(shortTitle(entry))+'">'+
        (scene?'<small>'+num(i)+'</small>':icon('note',15))+'<span>'+esc(shortTitle(entry))+'</span></button>';
    }).join('')).join('');
  $('#dusk').hidden=s.p.name!=='湯けむり団地';
  $('#sidebar').classList.toggle('plain',$('#dusk').hidden);
}
function header(){
  $('#project').innerHTML=icon('book',18)+'<span>'+esc(s.p.name||'無題')+'</span>';
  $('#heading').innerHTML='<span>'+esc(shortTitle(s.mode==='notes'?note():chapter()))+'</span>'+icon('down',15);
  document.title=shortTitle(s.mode==='notes'?note():chapter())+' — PlotNote';
  $('#play').hidden=s.mode==='notes';
  $('#play').title='このシナリオの先頭から試し読み';
}
function toolbar(){
  const actions=s.mode==='graph'?btn('add','plus','ノード追加','新しいノードを追加','outline add'):
    s.mode==='script'?btn('syntax','help','書き方')+btn('apply','check','反映','手順をノード図に反映','outline add'):
      btn('noteToNode','graph','ノードにする','選択範囲または全文を新しいノードにコピー','outline add');
  $('#toolbar').innerHTML=[['graph','graph','ノード図'],['script','list','手順'],['notes','note','メモ帳']].map(([mode,ic,label])=>
    btn(mode,ic,label,label,s.mode===mode?'active':'')).join('')+'<div class="spacer"></div>'+actions;
}
function render(){
  header();renderNav();toolbar();
  if (s.mode==='graph') { renderPanel(); renderGraph(); }
  else {
    panel.hidden=true;
    if(s.mode==='script') renderScript();
    else renderNote();
  }
  lastMode=s.mode;
  saved();
}
function renderNote(){
  view.innerHTML='<div class="paper"><div class="writing"><div class="row">'+
    '<input class="big" aria-label="メモのタイトル" data-field="note-title" value="'+esc(note().title)+'" placeholder="無題のメモ">'+
    btn('exportNote','download','','テキスト保存')+btn('deleteNote','trash','','メモを削除')+'</div>'+
    '<textarea id="notepad" aria-label="メモの本文" data-field="note-body" placeholder="思いついたことを自由に書く…"></textarea>'+
    '<div class="row foot"><span id="chars"></span><div class="spacer"></div><label class="noteDestination">追加先<select id="noteDestination" aria-label="ノードの追加先">'+
    s.p.chapters.map((ch,i)=>option(i,num(i)+'　'+shortTitle(ch),s.ci)).join('')+'</select></label>'+
    btn('importNote','upload','テキスト読込','テキストファイルを新しいメモに読み込む')+'</div></div></div>';
  $('#notepad').value=note().body;
  $('#chars').textContent=count(note().body);
}
function renderScript(){
  view.innerHTML='<div class="script"><div class="row hint">'+icon('link',16)+'図と同じ内容を編集できます。最初のブロックから開始します。</div>'+
    '<textarea id="source" data-field="source" spellcheck="false" aria-label="手順の原稿"></textarea>'+
    '<div class="row foot"><button data-do="diagnose" id="status"></button><div class="spacer"></div>'+
    btn('append','plus','追記','末尾にノードを追加')+btn('exportScript','download','','手順をテキスト保存')+
    btn('revert','restart','','未反映の手順を戻す')+'</div></div>';
  const el=$('#source');
  el.value=s.draft??Plot.script(chapter().nodes);
  if(lastMode==='graph' && s.draft===null) {
    const line=el.value.split('\n').findIndex(l=>l.startsWith(':: '+s.id+' '));
    el.scrollTop=line<6?0:(line-2)*parseFloat(getComputedStyle(el).lineHeight);
  }
  scriptStatus();
}
function scriptStatus(){
  const status=$('#status');
  if(!status)return;
  try {
    const nodes=Plot.parse($('#source').value);
    const issues=Plot.inspect({nodes},profiles());
    status.className=issues.length?'warning':'';
    status.textContent=nodes.length+' ノード　'+(issues.length?'要確認 '+issues.length+' 件':s.draft===null?'反映済み':'切替時に反映');
  }catch(e){status.className='warning';status.textContent=e.message;}
}
function applyScript(){
  if(s.draft===null)return true;
  try {
    const nodes=Plot.parse(s.draft,chapter().nodes);
    record();chapter().nodes=nodes;
    if(!selected())s.id=nodes[0].id;
    s.draft=null;camera=null;scriptStatus();
    persist();
    return true;
  }catch(e){toast(e.message); return false;}
}
function openChapter(i, id=null, mode='graph') {
  s.ci=i;s.id=id||chapter().nodes[0].id;
  s.mode=mode;tab='content';camera=null;batch=null;showPanel=!small();
  stage.classList.remove('openNav');
  render();persist();
  if(id && mode==='graph') reveal(selected());
  $('.navItem.chosen')?.scrollIntoView({block:'nearest'});
}
function openNote(i,focus=false){
  if(!s.p.notes.length){newNote();return;}
  s.mi=Math.max(0,Math.min(i,s.p.notes.length-1));
  s.mode='notes';batch=null;
  stage.classList.remove('openNav');render();persist();
  $('.navItem.chosen')?.scrollIntoView({block:'nearest'});
  if(focus) $('#notepad').focus();
}
function newNote(title='',body='') {
  record();
  s.p.notes.push({title,body});
  openNote(s.p.notes.length-1,true);
}
function changeMode(mode){
  if(mode===s.mode)return;
  if(mode==='notes') {openNote(s.mi,true);return;}
  s.mode=mode;batch=null;render();persist();
}
function updateField(el){
  const k=el.dataset.field, v=el.value;
  if(!k)return;
  record([s.mode,s.ci,s.mi,s.id,k,el.dataset.i].join(':'));
  if(k==='source'){s.draft=v; scriptStatus();}
  else if(k.startsWith('note-')){
    note()[k.slice(5)]=v;
    if(k==='note-body'){
      $('#chars').textContent=count(v);
      if(!note().title.trim()){
        const title=shortTitle(note());
        $('.chosen span').textContent=title;
        $('.chosen').title=title;
        header();
      }
    }
    else {renderNav();header();}
  }else{
    const n=selected();
    if(k.startsWith('exit-')) n.exits[+el.dataset.i][k.slice(5)]=v;
    else n[k]=v;
    if(k==='kind'||k==='exit-to') renderPanel();
    if(k==='cast'||k==='body'&&!n.cast.trim()) faces();
    if((k==='cast'||k==='body')&&$('#bodyAnalysis'))$('#bodyAnalysis').innerHTML=textStatus(n);
    if(k==='title') {
      for(const opt of $$('select[data-field=exit-to] option')) if(opt.value===n.id)
        opt.textContent=num(chapter().nodes.indexOf(n))+'　'+shortTitle(n);
    }
    drawNodes();drawLinks();issueCount();
  }
  persist();
}
