'use strict';
// An editable counterfactual outline. It never invents knowledge flags or rewrites the source scene.
function outlines(a,b,event,act,other,cost){
  return [
    {title:a+'が先に動く',trade:'初動を優先。'+b+'は後から知る。',parts:[
      [a+'の発見',event+'。最初に異変に気づいたのは'+a+'だった。'],
      ['相談を待たない',a+'は'+b+'の返事を待たずに動く。選んだ手は「'+act+'」。'],
      ['残された仕事',b+'が駆けつけたときには、すでに'+cost+'。事情を聞くより先に「'+other+'」を引き受ける。'],
      ['後始末の約束',a+'は独断の理由を明かす。次に同じことが起きたら、真っ先に'+b+'に連絡すると約束する。']]},
    {title:b+'が止める',trade:'損失を避けるため、二人の意見が割れる。',parts:[
      [b+'の報告',event+'。'+b+'は目撃したことだけを'+a+'に伝える。'],
      ['制止',a+'が「'+act+'」と申し出る。'+b+'は「'+cost+'」と危ぶみ、行く手をふさぐ。'],
      ['別の手段',b+'は自分で「'+other+'」を試す。'+a+'はその場で結果を見届ける。'],
      ['判断を引き取る',a+'は最初の案を取り下げる。'+b+'がその判断と経緯を自分の言葉で周囲に説明する。']]},
    {title:'役割を交換する',trade:'二手に分かれ、続行の判断を相手に預ける。',parts:[
      ['同じ現場',event+'。'+a+'と'+b+'が同じ現場で別々の対処を提案する。'],
      ['引き受ける',a+'の案「'+act+'」を聞いた'+b+'が、自分にやらせてほしいと申し出る。'],
      ['中止の合図',a+'は代わりに「'+other+'」を担当する。「'+cost+'」という兆しが出たら合図を送ると決める。'],
      ['合流',a+'の合図で'+b+'は作業を中断する。二人は持ち帰った結果を突き合わせ、残りを一緒に引き受ける。']]}
  ];
}
function openPlans(){
  const node=selected(),names=profiles().map(p=>p.name);
  const cast=[...new Set([...node.cast.split(/[、,・\s]+/),...names].filter(Boolean))];
  const fields=[['人物 A',cast[0]||''],['人物 B',cast[1]||''],['事件',node.title],['A の手段',''],['B の手段',''],['避けたい結果','']];
  dialog('プロットを組み立てる','<p class="hint">同じ事件を、先に動く人・制止する人・代償を引き受ける人を変えて比較します。入力した内容は採用するまで原稿に入りません。</p>'+
    '<datalist id="peopleNames">'+names.map(n=>option(n,n)).join('')+'</datalist><div class="planForm">'+
    fields.map(([title,v],i)=>'<label>'+title+'<input class="seed" '+(i<2?'list="peopleNames"':'')+' value="'+esc(v)+'"></label>').join('')+
    '</div><div class="row"><button class="outline" id="examplePlan">澪と管理人の例</button><button class="primary" id="combine">3案を比較</button><span class="notice" role="status" id="planWarn"></span></div><div id="variants"></div>','workshop');
  const inputs=$$('.seed',modal),out=$('#variants'),warn=$('#planWarn');
  const clear=()=>{out.replaceChildren();warn.textContent=''};
  inputs.forEach(el=>el.oninput=clear);
  $('#examplePlan').onclick=()=>{
    clear();['澪','管理人','開店直前にひなた湯のお湯が止まった','裏山の水路を調べる','店先で常連に事情を話す','開店を待つ客が帰ってしまう'].forEach((v,i)=>inputs[i].value=v);
  };
  $('#combine').onclick=()=>{
    clear();const values=inputs.map(el=>el.value.trim()),[a,b,event]=values;
    if(values.includes('')||a===b||values[3]===values[4]){warn.textContent='異なる2人と2つの手段を含む全欄を入力してください。';return}
    const choices=outlines(...values);
    out.innerHTML='<div class="planList">'+choices.map((v,i)=>'<button class="outline" aria-pressed="false" data-variant="'+i+'"><b>'+esc(v.title)+'</b><span>'+esc(v.trade)+'</span></button>').join('')+'</div><div id="chosen" class="hits"></div>';
    function show(i){
      const draft=choices[i],box=$('#chosen');
      $$('[data-variant]').forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===i)));
      box.innerHTML=draft.parts.map(([t,body],k)=>'<label class="field"><b>'+num(k)+'　'+esc(t)+'</b><textarea rows="2">'+esc(body)+'</textarea></label>').join('')+
        '<div class="row"><button id="adoptPlan" class="primary">この案の4場面を新しい話に追加</button><span class="notice" id="adoptError"></span></div>';
      $$('textarea',box).forEach((el,k)=>el.oninput=()=>draft.parts[k][1]=el.value);
      $('#adoptPlan').onclick=()=>{
        if(draft.parts.some(p=>!p[1].trim())){$('#adoptError').textContent='空の場面に本文を入れてください。';return}
        const nodes=draft.parts.map(([title,body],k)=>{
          const n=Plot.node('n'+(k+1),title,k===3?'結末':'行動');
          Object.assign(n,{body,cast:a+'、'+b});
          if(k<3)n.exits.push(Plot.edge('n'+(k+2)));
          return n;
        });
        Plot.layout(nodes);const ch={title:event+' ／ '+draft.title,nodes};sceneId(ch);
        Plot.validate({...s.p,chapters:[...s.p.chapters,ch]});
        record();s.p.chapters.push(ch);close();openChapter(s.p.chapters.length-1,'n1');toast('選んだ4場面を追加しました');
      };
    }
    $$('[data-variant]').forEach((btn,k)=>btn.onclick=()=>show(k));show(0);out.scrollIntoView({block:'nearest'});
  };
}
