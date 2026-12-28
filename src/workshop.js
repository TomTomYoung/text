'use strict';
const assetTypes=['顔絵','立ち絵','背景','BGM','SE','確認先'];
const assetStates=['未制作','使わない','素材あり・未設定','設定済み'];
function sceneRows(){
  return s.p.chapters.flatMap((ch,i)=>ch.nodes.map((node,k)=>({ch,node,i,k,title:num(i)+' '+shortTitle(ch)+' ／ '+num(k)+' '+shortTitle(node)})));
}
function sceneId(ch){
  return ch.storyId ||= 'ch-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));
}
function assetsOf(node){
  const rows=structuredClone(node.assets||[]);
  for(const type of assetTypes)if(!rows.some(a=>a.type===type))rows.push({type,name:'',status:'未制作'});
  return rows;
}
function assetUses(name){
  return name?sceneRows().filter(r=>r.node.assets?.some(a=>a.name===name&&a.status==='設定済み')):[];
}
function openLedger(node=selected()){
  const scenes=sceneRows(),at=scenes.findIndex(t=>t.node===node),{ch,i,title}=scenes[at];
  if(!ch.storyId){record();sceneId(ch);persist()}
  const rows=assetsOf(node);
  const paths=[...new Set(scenes.flatMap(r=>(r.node.assets||[]).map(a=>a.name).filter(Boolean)))];
  dialog('素材台帳',`<div class="row"><select id="ls" aria-label="話と場面">${scenes.map((r,j)=>option(j,r.title,at)).join('')}</select>
    <button class="outline" id="jump">本文を編集</button><button class="outline" id="ledgerFile">全場面を保存</button></div>
    <div class="summary"><small>${esc(ch.storyId+' / '+node.id)}　${esc(node.place)}</small><strong>${esc(node.cast||'登場人物なし')}</strong><pre>${esc(node.body||'本文は空です')}</pre></div>
    <div class="hint">参照するファイル名・パスを登録します。名前の変更はこの場面だけに反映します。使用先から全場面を一括変更できます。</div>
    <datalist id="known">${paths.map(p=>option(p,p,null)).join('')}</datalist>
    <div id="slots" class="hits"></div>
    <div class="row"><button id="extra" class="outline">＋ 素材を追加</button><button id="missing" class="outline">未制作・未設定を探す</button>
    <span id="ledgerState" role="status" class="hint"></span></div><div id="uses" class="hits"></div>`,'workshop');
  const save=()=>{
    record('ledger:'+ch.storyId+':'+node.id);
    node.assets=structuredClone(rows);persist();
    $('#ledgerState').textContent=writeConflict||storageError?'自動保存不可。JSONで保存してください':'作品に記録しました';
  };
  $('#ls').onchange=e=>openLedger(scenes[e.target.value].node);
  $('#jump').onclick=()=>{close();openChapter(i,node.id);selectNode(node.id)};
  $('#ledgerFile').onclick=()=>{
    if(s.p.chapters.some(c=>!c.storyId)){record();s.p.chapters.forEach(sceneId);persist()}
    const data=scenes.map(r=>({chapter:r.ch.storyId,scene:r.node.id,title:r.title,cast:r.node.cast,body:r.node.body,assets:assetsOf(r.node)}));
    exportText(s.p.name+'-素材台帳.json',JSON.stringify(data,null,2),true)
  };
  function matches(list,label){
    $('#uses').innerHTML='<strong>'+esc(label)+'　'+list.length+'場面</strong>'+list.map((r,k)=>'<button class="outline" data-hit="'+k+'">'+esc(r.title)+'</button>').join('');
    $$('[data-hit]',modal).forEach((b,k)=>b.onclick=()=>openLedger(list[k].node));
    $('#uses').scrollIntoView({block:'nearest'});
  }
  function usage(a){
    const list=assetUses(a.name);
    matches(list,a.name||'登録名を入力してください');
    if(!list.length)return;
    $('#uses').insertAdjacentHTML('beforeend','<div class="inline"><input id="newPath" placeholder="差し替えるファイル名" aria-label="差し替え先"><button id="substitute" class="primary">この一覧だけ差し替え</button></div>');
    $('#substitute').onclick=()=>{
      const val=$('#newPath').value.trim(),old=a.name;
      if(!val||val===old)return toast('別のファイル名を入力してください');
      record();
      for(const r of list)for(const slot of r.node.assets)if(slot.name===old&&slot.status==='設定済み')slot.name=val;
      persist();openLedger(node);matches(list,'差し替えた場面');
    };
    if(a.type==='確認先'&&/^https:\/\//i.test(a.name)){
      const link=document.createElement('a');link.href=a.name;link.target='_blank';link.rel='noopener noreferrer';link.textContent='ゲームで確認';$('#uses').prepend(link);
    }
    $('#uses').scrollIntoView({block:'nearest'});
  }
  function slots(){
    $('#slots').innerHTML=rows.map((a,j)=>`<div class="asset">
      ${j<6&&rows.findIndex(b=>b.type===a.type)===j?'<b>'+esc(a.type)+'</b>':'<select aria-label="種類">'+assetTypes.map(t=>option(t,t,a.type)).join('')+'</select>'}
      <select class="state" aria-label="${esc(a.type)}の状態">${assetStates.map(v=>option(v,v,a.status)).join('')}</select>
      <input aria-label="${esc(a.type)}のファイル名" placeholder="ファイル名またはパス" list="known" value="${esc(a.name)}">
      <div class="row"><button class="outline use">使用先</button>${rows.filter(b=>b.type===a.type).length>1?'<button class="danger remove">削除</button>':''}</div></div>`).join('');
    $$('.asset',modal).forEach((el,j)=>{
      const a=rows[j],input=$('input',el),state=$('.state',el);
      const changed=()=>{state.value=a.status;$('#uses').replaceChildren();save()};
      input.oninput=()=>{a.name=input.value.trim();a.status=a.name?'設定済み':'未制作';changed()};
      state.onchange=()=>{
        if(state.value==='設定済み'&&!a.name){state.value=a.status;input.focus();return toast('ファイル名を入れてください')}
        a.status=state.value;if(a.status!=='設定済み'){input.value='';a.name=''}changed();
      };
      $('.use',el).onclick=()=>usage(a);
      const type=$('select:not(.state)',el);
      if(type)type.onchange=()=>{a.type=type.value;changed();slots()};
      const del=$('.remove',el);
      if(del)del.onclick=()=>{rows.splice(j,1);changed();slots()};
    });
  }
  $('#extra').onclick=()=>{if(rows.length>=100)return toast('1場面100件までです');rows.push({type:'SE',name:'',status:'未制作'});save();slots();$$('.asset input',modal).at(-1).focus()};
  $('#missing').onclick=()=>matches(scenes.filter(r=>assetsOf(r.node).some(a=>['未制作','素材あり・未設定'].includes(a.status))),'不足のある場面');
  slots();
}
