'use strict';
// Keep authored events intact. This switch only selects which source is evaluated.
function analysisSwitch(n){
  const auto=n.analysis?.enabled;
  return '<div class="analysisSwitch">'+btn('useText','list','本文から自動','本文から人物別に９項目を算出。手入力は保持します',auto?'activeSource':'')+
    btn('useManual','sliders','手入力','手入力の事象を使う。自動解析の補正は保持します',!auto?'activeSource':'')+'</div>';
}
function textStatus(n){
  const auto=n.analysis?.enabled;
  let label=auto?'本文から自動':'本文から算出';
  if(auto){
    const result=Affect.analyze(n,profiles());
    label+='　'+(!n.body.trim()?'本文を入力':!result.people.length?'人物を指定':
      result.people.some(p=>p.aware)?result.people.filter(p=>p.aware).length+(n.reaction?'人分の候補':'人に反映'):'感情を維持');
  }
  return '<button data-do="useText" class="textStatus" title="人物ごとの事象と認識を確認。手入力データは残ります">'+icon('pulse',15)+
    '<b>'+label+'</b><div class="spacer"></div>'+(!auto?'<small>手入力を保持</small>':'')+icon('right',14)+'</button>';
}
const factLabel=e=>e.state==='fact'?Perception.wording(e):Perception.describe(e);
function reportText(r){
  const end={lie:'という嘘',dream:'という夢',report:'という伝聞',speech:'という発言',belief:'という思い込み'}[r.state];
  const who=r.name||(r.state==='speech'?r.speaker:'');
  return (who||'人物未特定')+'　「'+r.content+'」'+end;
}
function objective(result,n){
  const facts=result.facts.map(e=>'<div title="'+esc(e.source)+'">'+esc(factLabel(e))+'</div>').join('');
  const reports=result.reports.map(r=>'<div class="reportLine">'+esc(reportText(r))+'</div>').join('');
  const note=result.notices.map(t=>'<div class="attention">'+esc(t)+'</div>').join('');
  return '<div class="worldBox"><div class="row"><b>実際の事象</b><small>'+(n.analysis.fact?'作者の訂正':'本文から推定')+'</small>'+
    '<div class="spacer"></div>'+btn('correctFact','edit','訂正','事実の記述を訂正','accent')+'</div>'+
    (facts||'<small>'+(!n.body.trim()&&!n.analysis.fact?'「内容」に本文を入力してください。':reports?'伝聞や思い込みの内容は事実に含めません。':result.excluded.length?'成立した事象はありません。':'該当する事象を特定できません。')+'</small>')+
    (reports?'<div class="indirectHead">伝聞・認識など</div>'+reports:'')+note+'</div>';
}
function perceptionText(person){
  if(person.hidden)return 'この場面では直前の感情を保ちます。';
  if(person.seen.length)return person.seen.map(factLabel).join(' ／ ')+(person.duty?'　担当「'+person.duty+'」で'+person.adjustment:'');
  return person.fixed?'補正値で計算します。':'認識できる事象がないため、感情を保ちます。';
}
function axisList(n,person){
  if(person.hidden)return '';
  const pins=Perception.view(n.analysis,person.name)?.pins||[];
  return '<div class="axisHeading row"><strong>感情AIへの入力</strong><div class="spacer"></div><small>0 〜 100</small></div>'+
    '<div class="axisRows">'+Affect.events.map((label,i)=>{
      const value=person.values[i],pinned=pins[i]!=null;
      return '<div class="axisRow'+(pinned?' fixed':'')+'"><label for="axis'+i+'">'+label+'</label>'+
        '<div class="axisTrack"><i style="width:'+value+'%"></i></div>'+
        '<input type="number" inputmode="numeric" min="0" max="100" id="axis'+i+'" data-axis="'+i+'" aria-label="'+label+'の補正値" value="'+value+'">'+
        '<button data-do="unpin" data-i="'+i+'" title="自動値 '+person.estimate[i]+' に戻す" aria-label="'+label+'を自動に戻す">'+icon('restart',14)+'</button></div>';
    }).join('')+'</div><small class="axisHelp">数字を変えると、その項目だけ固定します。矢印で自動に戻せます。親しさは手掛かりがなければ 0 としています。</small>';
}
function analysisPanel(n){
  const result=Affect.analyze(n,profiles()),a=n.analysis;
  const p=result.people.find(p=>p.name===watched);
  const person=p?Perception.view(a,p.name):null;
  let html='<div class="incidentBox automatic">'+objective(result,n)+participantControls(n);
  if(n.reaction)html+='<small>「'+esc(n.reaction)+'」の記憶に応じて適用します。実際の変化は「記憶を比較」で確認できます。</small>';
  if(!n.cast.trim()&&p)html+='<small>登録済みの人物を本文から推定中。「内容」の登場人物欄で変更できます。</small>';
  if(p){
    html+='<div class="row personMode"><select data-recognition aria-label="本人が認識した事象">'+
      Object.entries(Perception.modes).map(([k,v])=>option(k,v,p.mode)).join('')+'</select>'+
      btn('profileHere','user','性格',p.name+' の性格を設定','outline')+'</div>'+
      (p.mode==='belief'?'<input id="ownBelief" value="'+esc(person.text)+'" aria-label="本人が信じる内容" placeholder="例　管理人が澪を殴った">':'')+
      '<div class="personalBox"><div class="row"><b>'+esc(p.name)+' の認識</b><div class="spacer"></div>'+
      btn('analysisTable','list','全員を比較','全員の認識と９項目を比較','accent')+'</div><div id="perceived">'+esc(perceptionText(p))+'</div></div>'+
      '<div id="axisEditor">'+axisList(n,p)+'</div>';
  }
  html+='<div id="moodPreview"></div>';
  for(const v of a.views)if(!names(n).includes(v.name))
    html+=btn('removeBelief','close',v.name+' の未使用の認識を解除','未使用の認識を解除','warning','data-name="'+esc(v.name)+'"');
  return html+'</div>';
}
function analysisTable(){
  const n=selected(), result=Affect.analyze(n,profiles());
  const people=result.people;
  const intro='<div class="analysisCaption"><b>'+esc(shortTitle(n))+'</b><small>事象の強さ　0〜100</small></div>';
  const rows=people.map(p=>'<tr class="'+(watched===p.name?'focusRow':'')+'"><th>'+esc(p.name)+'<small>'+esc(p.reason)+'</small></th>'+
    p.values.map((v,i)=>'<td class="'+(Perception.view(n.analysis,p.name)?.pins?.[i]!=null&&!p.hidden?'pinned':'')+'" style="--amount:'+v+'%;--mood:#278e86">'+
      (p.aware?'<b>'+v+'</b>':'—')+'</td>').join('')+'</tr>').join('');
  const table='<div class="moodTable inputTable"><table><thead><tr><th>人物</th>'+
    Affect.events.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
  const detail=people.map(p=>'<div class="personExplanation"><div class="row">'+moodName(p.name)+'<strong>'+esc(p.name)+'</strong>'+
    '<small>'+esc(p.reason)+'</small><div class="spacer"></div>'+btn('reviewPerson','edit','調整',p.name+' を調整','accent','data-name="'+esc(p.name)+'"')+'</div>'+
    (p.duty?'<small>担当「'+esc(p.duty)+'」で'+esc(p.adjustment)+'</small>':'')+
    (p.evidence.length?p.evidence.map(({event:e,role,contribution})=>'<div class="evidence"><b>'+esc(factLabel(e))+'</b>　'+role+
      '<div>'+contribution.map((x,i)=>x?Affect.events[i]+' '+x:'').filter(Boolean).join('　')+'</div></div>').join(''):
      '<small>'+esc(perceptionText(p))+'</small>')+'</div>').join('');
  dialog('事実と人物ごとの認識',intro+table+
    '<small>「—」は感情を維持します。紫の数値は作者の補正です。表の下は補正前の事象ごとの計算です。</small>'+
    '<div class="originalText">'+esc(n.body)+'</div>'+objective(result,n)+
    (result.inferred.length?'<small>意図の候補（計算対象外）　'+esc(result.inferred.map(factLabel).join(' ／ '))+'</small>':'')+
    (result.excluded.length?'<small>計算対象外　'+esc(result.excluded.map(factLabel).join(' ／ '))+'</small>':'')+detail+
    '<small>複数の事象は各項目の最大値を採用します。後で危険が解消した場合は、先に生じた危険を弱めます。</small>','emotionDialog analysisDialog');
}
function getView(){
  const x=selected().analysis;
  let row=Perception.view(x,watched);
  if(!row){row={name:watched,mode:'auto'};x.views.push(row);}
  return row;
}
function changeSource(on){
  const n=selected();
  if(!!n.analysis?.enabled!==on){
    record();
    n.analysis??=Perception.blank();
    n.analysis.enabled=on;
    persist();
  }
  tab='feeling';refreshEvent();
}
function analysisAction(key,el){
  switch(key){
    case 'useText':changeSource(true);break;
    case 'useManual':changeSource(false);break;
    case 'analysisTable':analysisTable();break;
    case 'reviewPerson':close();watched=el.dataset.name;renderPanel();break;
    case 'correctFact':{
      const x=selected().analysis;
      ask('実際の事象を訂正','事実を１行で記入。空欄で本文の推定に戻ります。人物別の認識は別に設定できます。',x.fact||'',v=>{
        record();
        if(v)x.fact=v;
        else delete x.fact;
        refreshEvent();persist();
      },false,true);
      break;
    }
    case 'unpin':{
      record();const v=getView();
      if(v.pins){
        v.pins[+el.dataset.i]=null;
        if(v.pins.every(x=>x===null))delete v.pins;
      }
      renderPanel();persist();break;
    }
    case 'removeBelief':{
      const opt=selected().analysis;
      record();opt.views=opt.views.filter(v=>v.name!==el.dataset.name);
      renderPanel();issueCount();persist();break;
    }
    case 'perceptionExample':{
      close();record();
      s.p.chapters.push(perceptionExample());
      openChapter(s.p.chapters.length-1);
      showPanel=true;watched='史郎';tab='feeling';renderPanel();
      break;
    }
  }
}
document.addEventListener('change',e=>{
  if(!e.target.matches('[data-recognition]'))return;
  record();
  getView().mode=e.target.value;
  renderPanel();persist();
  $('#ownBelief')?.focus();
});
document.addEventListener('input',e=>{
  const input=e.target;
  if(input.id==='ownBelief'){
    record(['belief',s.ci,s.id,watched].join(':'));
    const v=getView();
    if(input.value.trim())v.text=input.value.trim();
    else delete v.text;
    const p=Affect.analyze(selected(),profiles()).people.find(a=>a.name===watched);
    $('#perceived').textContent=perceptionText(p);
    $('#axisEditor').innerHTML=axisList(selected(),p);
    persist();updatePreview();
  }else if(input.dataset.axis!==undefined&&input.value!==''){
    const i=+input.dataset.axis,x=Math.min(100,Math.max(0,Math.round(+input.value)));
    record(['pin',s.ci,s.id,watched,i].join(':'));
    const v=getView();v.pins??=Array(9).fill(null);v.pins[i]=x;
    input.value=x;
    const row=input.closest('.axisRow');
    row.classList.add('fixed');
    $('.axisTrack i',row).style.width=x+'%';
    const p=Affect.analyze(selected(),profiles()).people.find(a=>a.name===watched);
    $('#perceived').textContent=perceptionText(p);
    persist();updatePreview();
  }
});
document.addEventListener('focusout',e=>{
  const el=e.target;
  if(el.dataset.axis!==undefined&&el.value===''){
    const p=Affect.analyze(selected(),profiles()).people.find(a=>a.name===watched);
    if(p)el.value=p.values[+el.dataset.axis];
  }
});
