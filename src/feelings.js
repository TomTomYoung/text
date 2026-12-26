'use strict';
// Character settings are shared across a project. Incidents and perceptions belong to nodes.
const personalityExamples=[
  ['標準',[50,50,50,50,50,50]],['慎重で警戒心が強い',[95,8,55,18,65,80]],
  ['理不尽に強く反発する',[18,95,55,60,36,35]],['周囲を気遣う',[50,35,100,45,98,72]],
  ['楽観的で切り替えが早い',[15,25,54,98,46,8]]
];
const incidentExamples=[
  ['突然襲われる',[95,10,85,0,0,0,0,0,0]],
  ['仲間が自分をかばって倒れる',[24,100,12,35,15,0,95,40,85]],
  ['仲間が助かる',[0,5,0,0,100,80,80,0,90]],
  ['目標を達成する',[0,0,0,0,25,100,0,0,0]],
  ['信じていた相手に裏切られる',[15,0,100,80,0,0,0,0,100]],
  ['大事な約束を破ってしまう',[0,30,0,48,0,0,0,100,85]],
  ['何事もなく時間が過ぎる',[0,0,0,0,0,0,0,0,0]]
];
const emotionColors=['#7654da','#d95a57','#c47b10','#5279cb','#248c83','#62973b','#3285ad','#a36fb3'];
const profiles=()=>s.p.characters||[];
const viewFor=(incident,name)=>incident?.views.find(v=>v.name===name);
const moodName=(name)=>face(name)||'<i class="actorInitial">'+esc(Array.from(name)[0])+'</i>';
const strongest=values=>values.map((v,i)=>({i,v:Math.round(v)})).sort((a,b)=>b.v-a.v).filter(a=>a.v>0).slice(0,2);
function peaks(values){
  return strongest(values).map(({i,v})=>'<span class="peak" style="--mood:'+emotionColors[i]+'">'+Affect.feelings[i]+' <b>'+v+'</b></span>').join('')||'<small>すべて 0</small>';
}
function sliderRows(key,labels,values){
  return '<div class="sliders '+key+'">'+labels.map((label,i)=>{
    const attrs=' data-affect="'+key+'" data-i="'+i+'" min="0" max="100" value="'+values[i]+'"';
    return '<div class="sliderLine"><span>'+label+'</span><input type="range" aria-label="'+label+'"'+attrs+'>'+
      '<input type="number" aria-label="'+label+'の数値"'+attrs+' inputmode="numeric"></div>';
  }).join('')+'</div>';
}
function examplesMenu(type,label,list){
  return '<select aria-label="'+label+'" data-mood-menu="'+type+'">'+option('',label,'')+
    list.map(([name],i)=>option(i,name)).join('')+'</select>';
}

let profileDraft, profileEdits, watched='', personalActor='', comparedActor='', inspectedVisit=0;
function openProfiles(name,add=false){
  const keepBackground=modal.open&&modal.classList.contains('profileDialog')&&!$('#backgroundForm').hidden;
  const roster=Affect.roster(s.p), n=selected();
  if(!modal.open || !modal.classList.contains('profileDialog'))profileEdits=new Map();
  else if(profileDraft.name){
    if(!captureBackground()){$('[data-mood-menu=profile]').value=profileDraft.name;return;}
    const data=profileDraft, join=!!$('#addHere')?.checked;
    if(join||JSON.stringify(data)!==JSON.stringify(Affect.identity(profiles(),data.name)))
      profileEdits.set(data.name,{data,join});
    else profileEdits.delete(data.name);
  }
  if(!add&&!roster.length)add=true;
  if(!add&&!roster.includes(name))name=names(n)[0]||roster[0];
  profileDraft=add?Affect.person(''):profileEdits.get(name)?.data||structuredClone(Affect.identity(profiles(),name));
  const p=profileDraft;
  const picker=add?'<input id="newActor" placeholder="名前を入力" aria-label="新しい人物の名前" maxlength="80">':
    '<select aria-label="設定する人物" data-mood-menu="profile">'+roster.map(a=>option(a,a,name)).join('')+'</select>';
  const here=!add && names(n).includes(name);
  const assign=s.mode==='graph'&&!here?'<label class="assignHere"><input type="checkbox" id="addHere" '+(add||profileEdits.get(name)?.join?'checked':'')+
    '>「'+esc(shortTitle(n))+'」に登場させる</label>':'';
  dialog(add?'登場人物を追加':'登場人物の設定',
    '<div class="row actorPick">'+(add?'':moodName(name))+picker+
    (add&&roster.length?btn('profiles','left','追加をやめる'):add?'':btn('newActor','plus','新規','新しい人物を追加','outline'))+'</div>'+
    assign+backgroundEditor(p)+'<div class="profileForm"><section><h3>性格</h3>'+examplesMenu('traitPreset','性格の例から選ぶ',personalityExamples)+
    '<div id="traitList">'+sliderRows('traits',Affect.traits,p.traits)+'</div></section>'+
    '<section><h3>感情の初期値</h3>'+sliderRows('initial',Affect.feelings,p.initial)+'</section></div>'+
    '<div id="actorError" class="warning" role="alert"></div><div class="actorFooter row"><small>'+
    (profileEdits.size?'編集中の設定をまとめて保存します。<br>'+esc([...profileEdits.keys()].join('、')):'同じ名前の人物には全話で共通の設定が使われます。')+'</small>'+
    btn('saveProfile','check',profileEdits.size?'まとめて保存':add?'登録する':'設定を保存','人物の設定を保存','primary')+'</div>','profileDialog');
  if(keepBackground)backgroundTab(true);
  if(add)$('#newActor').focus();
}
function saveProfile(){
  const name=$('#newActor')?$('#newActor').value.trim():profileDraft.name;
  if(!Affect.validName(name)){
    $('#actorError').textContent='名前を１人分入力してください。空白・読点・スラッシュは区切り文字です。';return;
  }
  if($('#newActor')&&Affect.roster(s.p).includes(name)){
    $('#actorError').textContent='同名の人物がいます。一覧から選んでください。';return;
  }
  if(!captureBackground())return;
  record();
  profileDraft.name=name;
  profileEdits.set(name,{data:profileDraft,join:!!$('#addHere')?.checked});
  const people=s.p.characters??=[];
  for(const [key,{data,join}] of profileEdits){
    const pos=people.findIndex(a=>a.name===key);
    if(pos<0)people.push(data);
    else people[pos]=data;
    if(join)selected().cast=[...names(selected()),key].join('、');
  }
  if(names(selected()).includes(name))watched=name;
  close();persist();refreshEvent();
  toast((profileEdits.size>1?profileEdits.size+' 人':name)+' の設定を保存しました');
}
function refreshEvent(){
  if(s.mode==='graph'){renderPanel();drawNodes();issueCount();}
}
function participantControls(n){
  const roster=Affect.roster(s.p), here=names(n);
  const unused=roster.filter(a=>!here.includes(a));
  return '<div class="row participantTitle"><strong>この場面の人物</strong><div class="spacer"></div>'+
    (unused.length?'<select data-mood-menu="join" aria-label="場面に人物を追加">'+option('','＋ 登場', '')+unused.map(a=>option(a,a)).join('')+'</select>':'')+
    btn('newActor','plus','新規','新しい人物を追加','accent')+'</div>'+
    (here.length?'<div class="actorChips">'+here.map(name=>{
      const v=n.analysis?.enabled?null:viewFor(n.incident,name);
      return '<button data-do="watchActor" data-name="'+esc(name)+'" class="'+(watched===name?'current':'')+'">'+moodName(name)+
        '<span>'+esc(name)+'</span>'+(v?'<small>'+(!v.aware?'知らない':v.values?'個別':'')+'</small>':'')+'</button>';
    }).join('')+'</div>':'<p class="hint">登場する人物を選んでください。登場しない人は直前の感情を保ちます。</p>');
}
function incidentEditor(n){
  const people=names(n), e=n.incident;
  if(!people.includes(watched))watched=people[0]||'';
  if(n.analysis?.enabled)return analysisPanel(n);
  const v=viewFor(e,watched);
  const mode=v?.aware===false?'off':v?.values?'personal':'shared';
  const menu=examplesMenu('incidentPreset',e?'共通の事象を例から設定':'例から事象を追加',incidentExamples);
  let html='<div class="incidentBox"><div class="row eventTop"><strong>事象</strong>'+
    (e?'<small>数値で反応を調整</small>':'')+'<div class="spacer"></div>'+
    (e?btn('clearIncident','trash','','事象と個別設定を解除'):btn('addIncident','plus','事象を追加','新しい事象を入力','accent'))+'</div>'+
    (e?'<input id="incidentTitle" aria-label="事象の名前" placeholder="事象の名前（記録用）" value="'+esc(e.title)+'">':'')+menu+
    participantControls(n);
  if(watched)html+='<div class="row personMode">'+(e?'<select aria-label="本人の受け取り方" data-mood-menu="view">'+
    option('shared','共通の事象を使う',mode)+option('personal','個別に設定',mode)+option('off','知らない',mode)+'</select>':'')+
    btn('profileHere','user','性格',watched+' の性格を設定','outline')+'</div>';
  html+='<div id="moodPreview"></div>';
  if(e){
    // Edit either the shared vector or a copy local to the chosen participant.
    const individual=mode==='personal';
    if(mode!=='off'){
      html+='<div class="scaleLegend"><strong>'+(individual?esc(watched)+' の視点':'共通の数値')+'</strong><small>弱 0 〜 100 強</small></div>'+
        (individual?examplesMenu('personalPreset',watched+' の数値を例から設定',incidentExamples):'')+
        sliderRows('eventValues',Affect.events,individual?v.values:e.values)+
        '<p class="microHint">'+(individual?'この人物にだけ反映します。':'「共通の事象を使う」に設定した全員に反映します。')+' 事象名は計算に使いません。</p>';
    }else html+='<p class="hint">この場面で '+esc(watched)+' の感情は変化しません。</p>';
    if(mode!=='shared' && people.every(name=>viewFor(e,name)?.values||viewFor(e,name)?.aware===false))
      html+='<details><summary>共通の数値を編集</summary>'+sliderRows('sharedValues',Affect.events,e.values)+
        '<small>現在、共通の事象を使う人物はいません。</small></details>';
    const unused=e.views.filter(v=>!people.includes(v.name));
    for(const u of unused)html+=btn('forgetView','close',u.name+' の未使用の視点を削除','未使用の視点を削除','warning','data-name="'+esc(u.name)+'"');
  }else html+='<p class="hint">事象がない場面では、全員の感情を引き継ぎます。時間の経過だけを表す場合も、事象の例から選べます。</p>';
  return html+'</div>';
}
function previewPaths(){
  try {return Plot.pathsTo(chapter(),s.id,s.p.init,profiles());}
  catch(e){return {routes:[],truncated:false,errors:[e.message]};}
}
let previewTimer;
function updatePreview(){
  clearTimeout(previewTimer);
  const spot=$('#moodPreview');
  if(!spot)return;
  const {routes,errors,truncated}=previewPaths();
  const path=routes[0], frame=path?.at(-1);
  const lead=watched&&frame?'<div class="moodPeaks">'+peaks(frame.moods[watched]||Affect.zeros())+'</div>':'';
  spot.innerHTML='<button data-do="compareMoods" class="previewButton"><span class="row"><b>'+
    (routes.length?'経路を比較　'+routes.length+(truncated?'＋':'')+'件':'経路を確認')+'</b><span class="spacer"></span>'+icon('right',16)+'</span>'+
    (lead?'<small>'+esc(watched)+'　'+(routes.length>1?'経路 1 の':'到達時の')+'感情</small>'+lead:'')+'</button>'+
    (errors.length?'<p class="warning">'+esc(errors[0])+'</p>':'');
}

function setView(mode){
  const e=selected().incident;
  record();
  let v=viewFor(e,watched);
  if(mode==='shared')e.views=e.views.filter(x=>x.name!==watched);
  else{
    if(!v){v={name:watched,aware:true};e.views.push(v);}
    v.aware=mode!=='off';
    if(mode==='personal')v.values??=[...e.values];
  }
  refreshEvent();persist();
}
function chooseIncident(i){
  record();
  const [title,values]=incidentExamples[i]||['',Array(9).fill(0)];
  const n=selected();
  n.incident={title,values:[...values],views:n.incident?.views||[]};
  // Switch to a shared participant if available so choosing an example previews the edited values.
  watched=names(n).find(a=>!viewFor(n.incident,a))||watched;
  refreshEvent();persist();
  if(i<0)$('#incidentTitle')?.focus();
}
function handleMoodInput(el){
  const key=el.dataset.affect, n=selected();
  if(el.id==='incidentTitle'){
    record('incident:'+s.ci+':'+s.id);n.incident.title=el.value;
    const mark=$('.card.selected .eventMark');
    if(mark)mark.title=el.value||'事象あり';
    persist();return;
  }
  if(!key)return;
  const row=el.closest('.sliderLine'), i=+el.dataset.i;
  if(el.value==='')return;
  const value=Math.min(100,Math.max(0,Math.round(+el.value)));
  for(const input of $$('input',row))input.value=value;
  if(key==='eventValues'||key==='sharedValues'){
    const v=key==='eventValues'?viewFor(n.incident,watched):null;
    record(['mood',s.ci,s.id,watched,key,i].join(':'));
    (v?.values||n.incident.values)[i]=value;
    persist();
    // Coalesce slider input on long chapters. Opening the comparison always runs immediately.
    if(chapter().nodes.length>40){
      clearTimeout(previewTimer);
      previewTimer=setTimeout(updatePreview,90);
    }else updatePreview();
  }else{
    profileDraft[key][i]=value;
    if(key==='traits')$('[data-mood-menu=traitPreset]').value='';
  }
}
document.addEventListener('input',e=>handleMoodInput(e.target));
document.addEventListener('focusout',e=>{
  if(e.target.dataset.affect&&e.target.value==='')e.target.value=$('input[type=range]',e.target.parentNode).value;
});
document.addEventListener('change',e=>{
  const type=e.target.dataset.moodMenu, value=e.target.value;
  if(!type||value==='')return;
  switch(type){
    case 'profile':openProfiles(value);break;
    case 'traitPreset':
      profileDraft.traits=[...personalityExamples[+value][1]];
      $('#traitList').innerHTML=sliderRows('traits',Affect.traits,profileDraft.traits);break;
    case 'view':setView(value);break;
    case 'incidentPreset':chooseIncident(+value);break;
    case 'personalPreset':
      record();viewFor(selected().incident,watched).values=[...incidentExamples[+value][1]];
      refreshEvent();persist();break;
    case 'join':
      record();selected().cast=[...names(selected()),value].join('、');watched=value;
      refreshEvent();persist();break;
    case 'compareActor':comparedActor=value;compareMoods();break;
    case 'timeline':personalActor=value;showTimeline();break;
  }
});

// All three displays read snapshots produced by Plot.enter, never a cached value on a node.
function moodBadge(frame){
  const active=frame.changes.filter(c=>c.aware);
  const lead=active[0];
  const fragment=lead?'<span class="badgeName">'+moodName(lead.name)+esc(lead.name)+'</span>'+peaks(lead.next):'<small>直前の感情を維持</small>';
  return '<button class="moodBadge" data-do="timeline" title="人物ごとの変化と履歴を見る">'+icon('pulse')+fragment+
    '<span class="spacer"></span><span>感情の履歴</span>'+icon('right',15)+'</button>';
}
function labelsForPaths(paths){
  return [...new Set(paths.flatMap(path=>path.flatMap(f=>names(f.current))))];
}
function actorMenu(type,all,name){
  return '<label class="whoMenu">人物<select data-mood-menu="'+type+'" aria-label="感情を見る人物">'+
    all.map(a=>option(a,a,name)).join('')+'</select></label>';
}
function frameValues(f,name){return f.moods[name]||Affect.zeros();}
function moodTable(rows,heading){
  return '<div class="moodTable"><table><thead><tr><th>'+heading+'</th>'+
    Affect.feelings.map((a,i)=>'<th style="--mood:'+emotionColors[i]+'">'+a+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(({label,values,previous,emphasis})=>'<tr class="'+(emphasis?'focusRow':'')+'"><th>'+esc(label)+'</th>'+
      values.map((v,i)=>{
        const n=Math.round(v),d=previous?n-Math.round(previous[i]):0;
        return '<td style="--mood:'+emotionColors[i]+';--amount:'+n+'%"><b>'+n+'</b>'+
          (d?'<small class="'+(d>0?'increase':'decrease')+'">'+(d>0?'+':'')+d+'</small>':'')+'</td>';
      }).join('')+'</tr>').join('')+'</tbody></table></div>';
}
function historyFor(path,name){
  const initial=Affect.identity(profiles(),name).initial;
  return moodTable([{label:'初期値',values:initial},...path.map((f,i)=>{
    const change=f.changes.find(c=>c.name===name);
    return {label:num(i)+'　'+shortTitle(f.current)+(change&&!change.aware?'（'+(change.reason||'知らない')+'）':''),
      values:frameValues(f,name),previous:i?frameValues(path[i-1],name):initial,emphasis:i===path.length-1};
  })],'通過した場面');
}
function compareMoods(){
  const {routes,errors,truncated}=previewPaths();
  const all=[...new Set([...names(selected()),...labelsForPaths(routes)])];
  if(!all.includes(comparedActor))comparedActor=all[0]||'';
  const name=comparedActor;
  const pathButtons=routes.map((path,i)=>'<button data-do="chooseVisit" data-i="'+i+'" class="routePick '+(i===inspectedVisit?'chosenPath':'')+'">'+
    '<b>経路 '+(i+1)+'</b><span>'+path.map(f=>esc(shortTitle(f.current))).join(' → ')+'</span></button>').join('');
  let body='<div class="row compareIntro"><strong>'+esc(shortTitle(selected()))+'</strong><div class="spacer"></div>'+
    (name?actorMenu('compareActor',all,name):'')+'</div>';
  if(!routes.length)body+='<p>この話の先頭から到達できる経路が見つかりません。接続と条件を確認してください。</p>';
  if(!name)body+='<p>「登場人物」で、この場面に登場する人を設定してください。</p>';
  if(name&&routes.length){
    const rows=routes.map((path,i)=>({label:'経路 '+(i+1),values:frameValues(path.at(-1),name),emphasis:i===inspectedVisit}));
    body+='<small>この話の先頭から計算した到達時の強さ（0〜100）</small>'+
      moodTable(rows,'到達時')+'<div class="pathPicks">'+pathButtons+'</div>'+
      '<h3>経路 '+(inspectedVisit+1)+' の推移</h3>'+historyFor(routes[inspectedVisit],name)+
      '<p class="hint">小さい数字は直前の場面からの増減です。別の話から引き継いだ結果は、通しの試し読みで確認できます。</p>';
  }
  if(truncated)body='<p class="warning">探索の上限に達しました。最大８経路、同じ場面は１経路３回、合計600場面までの例です。</p>'+body;
  body+=errors.map(msg=>'<p class="warning">'+esc(msg)+'</p>').join('');
  dialog('経路別の感情',body,'emotionDialog');
}
let timelineOrigin='read';
function showTimeline(){
  const path=timelineOrigin==='run'?generated.frames:reader.stack;
  const frame=path.at(-1);
  const all=[...new Set([...names(frame.current),...labelsForPaths([path])])];
  if(!all.includes(personalActor))personalActor=all[0]||'';
  const name=personalActor;
  const previous=name?(path.length>1?frameValues(path.at(-2),name):Affect.identity(profiles(),name).initial):[];
  const values=name?frameValues(frame,name):[];
  const c=frame.changes.find(a=>a.name===name);
  const rows=all.map(a=>({label:a,values:frameValues(frame,a),emphasis:a===name}));
  const bars=values.map((v,i)=>{
    const old=Math.round(previous[i]), now=Math.round(v);
    return '<div class="moodBar" style="--mood:'+emotionColors[i]+'"><span>'+Affect.feelings[i]+'</span>'+
      '<div><i style="width:'+now+'%"></i><em style="left:'+old+'%"></em></div><small>'+old+' → <b>'+now+'</b></small></div>';
  }).join('');
  const perceived=frame.reading?.people.find(p=>p.name===name);
  const cue=c?.reason==='新しい情報なし'?'新しい情報なし・感情を維持':perceived?'本文解析・'+perceived.reason:!c?'この人物の感情を維持':!c.aware?'本人はまだ知らないため、感情を維持':c.personal?'個別の視点で計算':'共通の事象で計算';
  dialog('感情の履歴',
    '<div class="row">'+btn('leaveTimeline','left',timelineOrigin==='run'?'経路生成に戻る':'試し読みに戻る','直前の画面に戻る','outline')+
    '<div class="spacer"></div>'+(name?actorMenu('timeline',all,name):'')+'</div>'+
    (name?'<div><h3>'+esc(shortTitle(frame.current))+'</h3><small>'+esc(perceived?perceptionText(perceived):frame.reading?'登場なし':frame.current.incident?.title||'事象なし')+'　／　'+cue+'</small></div>'+
    '<div class="moodBars">'+bars+'</div><h3>人物ごとの現在値</h3>'+moodTable(rows,'人物')+
    '<h3>'+esc(name)+' の推移</h3>'+historyFor(path,name)+
    '<small>小さい数字は直前からの増減です。登場しない人と事象を知らない人は前の値を保ちます。</small>':
    '<p>通過した場面にまだ登場人物がいません。</p>'),'emotionDialog');
}
function emotionAction(key,el){
  switch(key){
    default:analysisAction(key,el);break;
    case 'profiles':openProfiles(names(selected())[0]);break;
    case 'newActor':openProfiles('',true);break;
    case 'profileHere':openProfiles(watched);break;
    case 'saveProfile':saveProfile();break;
    case 'watchActor':watched=el.dataset.name;renderPanel();break;
    case 'addIncident':chooseIncident(-1);break;
    case 'clearIncident':
      confirmBox('事象を解除','この場面の共通の事象と個別の視点を解除します。人物の性格は残ります。','解除する',()=>{
        close();record();delete selected().incident;refreshEvent();persist();
      },true);break;
    case 'forgetView':{
      record();const e=selected().incident;e.views=e.views.filter(x=>x.name!==el.dataset.name);refreshEvent();persist();break;
    }
    case 'compareMoods':comparedActor=tab==='feeling'?watched:'';inspectedVisit=0;compareMoods();break;
    case 'chooseVisit':inspectedVisit=+el.dataset.i;compareMoods();break;
    case 'timeline':case 'generatedTimeline':
      timelineOrigin=key==='timeline'?'read':'run';showTimeline();break;
    case 'leaveTimeline':
      if(timelineOrigin==='run')generateRun(generated.seed);
      else readView();
      break;
  }
}
