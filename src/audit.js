'use strict';
function auditRoutes(ch,node){
  try{return Plot.pathsTo(ch,node.id,s.p.init,profiles())}
  catch(e){return {routes:[],errors:[e.message]}}
}
function auditLine(check,node,path){
  if(node.body.split('\n')[check.line]!==check.text)return '本文が変更されました。対象行を選び直してください';
  const memory=path.at(check.after?-1:-2)?.memory||Plot.knowledge.initial(profiles());
  const belief=Plot.knowledge.knows(memory,check.who,check.fact);
  if(!belief)return 'まだ知らない';
  if(belief.sign!==check.sign)return '逆の内容を認識';
  if(belief.hypothesis)return '推論のみ';
  if(memory.world[check.fact]&&memory.world[check.fact].sign!==check.sign)return '事実と認識が不一致';
  if(['信念','伝聞'].includes(belief.kind))return belief.kind+'のみ';
  return '';
}
function openAudit(node=selected(),editAt=-1){
  const scenes=sceneRows(),at=scenes.findIndex(t=>t.node===node),{ch,i}=scenes[at],checks=node.checks||[],edit=checks[editAt];
  const data=auditRoutes(ch,node),people=profiles().map(p=>p.name);
  const facts=[...new Set([...ch.nodes.flatMap(n=>(n.memory||[]).map(op=>op.key)),...data.routes.flatMap(path=>Plot.knowledge.topics(path.at(-1).memory))])];
  const lines=node.body.split('\n'),line=edit?.line??Math.max(0,lines.findIndex(l=>l.includes('「')));
  const options=(a,v)=>a.map(t=>option(t,t,v)).join('');
  dialog('認識と台詞の照合','<div class="row"><select id="auditScene" aria-label="話と場面">'+scenes.map((r,j)=>option(j,r.title,at)).join('')+'</select><button class="outline" id="auditJump">本文を編集</button></div>'+
    '<label>対象行<select id="quote">'+lines.map((l,k)=>option(k,(k+1)+'　'+l,line)).join('')+'</select></label><pre class="summary" id="sentence"></pre>'+
    '<div class="planForm"><label>話者<select id="who">'+options(people,edit?.who)+'</select></label>'+
    '<label>必要な情報<input list="facts" id="fact" value="'+esc(edit?.fact)+'" placeholder="例　男湯の断湯"></label><datalist id="facts">'+options(facts)+'</datalist>'+
    '<label>必要な認識<select id="sign">'+option(1,'成立',edit?.sign)+option(-1,'不成立',edit?.sign)+'</select></label>'+
    '<label>発言する時点<select id="whenLine">'+option(0,'場面に入った時点',0)+option(1,'この場面の記憶処理後',Number(edit?.after))+'</select></label>'+
    '<label>作者の意図<select id="intent">'+options(['通常','推測','嘘','誤認'],edit?.intent)+'</select></label>'+
    '<label>例外とする理由<input id="reason" value="'+esc(edit?.reason)+'"></label></div>'+
    '<div class="row"><button class="primary" id="applyCheck">'+(edit?'変更':'登録')+'して照合</button><span id="auditError" role="status" class="notice"></span></div>'+
    '<div class="hint">この話の先頭から初期設定で探索します。前話の記憶は含みません。最大8経路、同一場面は3回まで。本文や記憶の変更後は開き直すと再判定します。</div>'+
    '<div id="auditResults" class="hits"></div><div id="otherChecks" class="row"></div>','workshop');
  $('#auditScene').onchange=e=>openAudit(scenes[Number(e.target.value)].node);
  $('#auditJump').onclick=()=>{close();openChapter(i,node.id);selectNode(node.id)};
  function showLine(guess){
    const text=lines[Number($('#quote').value)]||'';
    $('#sentence').textContent=text||'（空行）';
    const name=text.split('「')[0].trim();
    if(guess&&people.includes(name))$('#who').value=name;
  }
  showLine(!edit);$('#quote').onchange=()=>showLine(true);
  $('#applyCheck').onclick=()=>{
    const val=id=>$('#'+id).value.trim(),line=Number(val('quote'));
    const c={line,text:lines[line],who:val('who'),fact:val('fact'),sign:Number(val('sign')),after:val('whenLine')==='1',intent:val('intent'),reason:val('reason')};
    const fail=t=>$('#auditError').textContent=t;
    if(!c.text.trim()||!c.who||!c.fact)return fail('台詞の行、人物設定の話者、必要な情報を指定してください。');
    if(c.intent!=='通常'&&!c.reason)return fail('推測・嘘・誤認には理由が必要です。');
    const next=[...checks];next[edit?editAt:next.length]=c;
    record();node.checks=next;persist();openAudit(node);$('#auditResults').scrollIntoView({block:'nearest'});
  };
  const box=$('#auditResults');
  box.innerHTML='<strong>この場面の指定 '+checks.length+' 件 ／ 到達 '+data.routes.length+' 経路</strong>'+
    '<div class="notice">'+esc([!data.routes.length?'到達経路なし。判定できません。':'',data.truncated?'探索上限。未確認の経路があります。':'',...data.errors].join(' '))+'</div>';
  checks.forEach((c,k)=>{
    const issues=data.routes.map(path=>({path,why:auditLine(c,node,path)}));
    const row=document.createElement('article');row.className='summary';
    row.innerHTML='<b>'+esc(c.who+' ／ '+c.text)+'</b><span>'+esc(c.fact+(c.sign===1?' 成立':' 不成立')+(c.after?' ／ 処理後':' ／ 入場時'))+'</span>'+
      (c.intent==='通常'?'':'<b>例外として記録　'+esc(c.intent+' ／ '+c.reason)+'</b>')+
      issues.map(({path,why})=>'<div class="'+(why?'notice':'hint')+'"><strong>'+esc(why||'認識あり')+'</strong>　'+esc(path.map(f=>shortTitle(f.current)).join(' → '))+'</div>').join('')+
      '<div class="row"><button class="outline">修正</button><button>指定を外す</button></div>';
    const [change,remove]=$$('button',row);
    change.onclick=()=>openAudit(node,k);
    remove.onclick=()=>{record();node.checks=checks.filter((v,j)=>j!==k);persist();openAudit(node)};
    box.append(row);
  });
  scenes.forEach(r=>{
    if(r.node===node||!r.node.checks?.length)return;
    const b=document.createElement('button');b.className='outline';b.textContent=r.title+'（'+r.node.checks.length+'）';
    b.onclick=()=>openAudit(r.node);$('#otherChecks').append(b);
  });
}
