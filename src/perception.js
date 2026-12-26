'use strict';
// A compact, deterministic Japanese event reader. The parser knows nothing about
// personality. Only the events a person perceives become inputs to EmotionAI.
const Perception=(()=>{
  const blue=()=>Array(9).fill(0);
  const modes={auto:'本文から推定',truth:'事実を知る',belief:'別の内容を認識',off:'知らない'};
  const states={fact:'事実',report:'伝聞',lie:'嘘',belief:'思い込み',dream:'夢',speech:'発言',
    denied:'否定',possible:'仮定',unseen:'認識なし'};
  // Each row is [self, other, unfair, loss, safe, success, helped, fault, bond].
  // Role weights are editorial priors, independent of the trained emotion network.
  // agent, patient and observer weights for two-place predicates
  const binary={
    hit:['攻撃',/殴|なぐ|叩い|叩く|叩かれ|平手打ち|蹴[っるりら]|突き飛ば|刺し|刺す|刺さ(?:れ|ない)|撃っ|撃たれ|暴行|襲[っいうわお]|おそわ|襲撃|攻撃|斬りつけ|斬った|噛みつ|突き落と|ぶった|投げ飛ば|切りつけ|突き刺|ぶん殴|殴打|体当たり|怪我をさせ|傷つけ|拳を振り下ろ|拳を振り上げ|拳を振る|拳を向け|襲いかか/,
      [5,8,0,0,0,28,0,10,0],[92,0,84,12,0,0,0,0,0],[8,78,66,5,0,0,0,0,0]],
    threat:['脅威',/狙っ|狙う|狙わ|脅[しさす]|脅迫|威嚇|迫っ|迫る|刃物を向け|銃を向け|拳を握|拳を振りかざ|襲いかかろ/,
      [0,0,0,0,0,8,0,0,0],[76,0,56,0,0,0,0,0,0],[6,65,35,0,0,0,0,0,0]],
    kill:['殺害',/殺し|殺す|殺そ|殺さ|殺害|命を奪/,
      [8,28,0,30,0,28,0,52,0],[100,0,95,100,0,0,0,0,0],[10,100,100,100,0,0,0,0,0]],
    guard:['かばう',/かば[いうっわ]|庇[いうっわ]|身代わり|盾にな|守っ|守り|守られ|守る|助けに入|間に飛び込/,
      [58,86,12,0,0,62,0,0,0],[20,64,0,0,52,0,98,12,0],[5,57,0,0,18,25,0,0,0]],
    rescue:['救助',/助けた|助ける|助けて|助けられ(?!な)|助け出|助けな|救っ|救う|救われ|救出|救助|手当て|手当を|保護し|かくま|救い出|救い上げ|連れ戻|救命|治し|治す|治療|救命|引き上げ/,
      [6,18,0,0,68,92,0,0,0],[0,0,0,0,95,50,98,0,0],[0,0,0,0,72,42,8,0,0]],
    betray:['裏切り',/裏切|だま[しさす]|騙|陥れ|罠にはめ|秘密をばら|約束を破|約束をすっぽか|秘密を漏ら|秘密を明か|騙し討ち|約束を反故に|嘘をつ|見捨て|見放/,
      [0,15,0,20,0,0,0,72,0],[10,0,98,80,0,0,0,0,0],[0,25,65,25,0,0,0,0,0]],
    steal:['奪う',/盗[まみむん]|奪[いうっわ]|ひったく|取り上げ|誘拐|さら[いうっわ]|拉致/,
      [4,0,0,0,0,40,0,35,0],[38,0,94,80,0,0,0,0,0],[0,65,75,26,0,0,0,0,0]],
    insult:['非難',/罵[っらる]|侮辱|怒鳴|責め|馬鹿に|ばかに|嘲笑|笑いものに|いじめ|叱[っらる]/,
      [0,0,0,0,0,4,0,14,0],[8,0,79,25,0,0,0,16,0],[0,29,35,0,0,0,0,0,0]],
    give:['好意',/手伝|励ま|抱きしめ|抱き上げ|慰め|褒め|ほめ|贈っ|贈る|プレゼント|寄り添|力を貸|支えた|支援|好意を伝え|告白し|抱き締め|応援|認めた|許した|許す|感謝し|お礼を言|差し出し/,
      [0,0,0,0,8,30,0,0,0],[0,0,0,0,28,33,65,0,0],[0,0,0,0,5,12,0,0,0]],
    apology:['謝罪',/謝っ|謝る|謝り|謝罪|詫び|謝られ|謝まった/,
      [0,0,0,0,0,0,0,75,0],[0,0,0,0,29,0,10,0,0],[0,0,0,0,12,0,0,0,0]]
  };
  // Subject and observer weights for changes of state
  const unary={
    death:['死亡',/死ん|死ぬ|死な|死を知|死亡|亡くな|死去|他殺|命を落と|息を引き取|他界|絶命|息絶え/,
      [100,0,0,100,0,0,0,0,0],[0,95,15,100,0,0,0,0,0]],
    injury:['負傷・転倒',/致命傷|重傷|重体|大けが|大怪我|怪我|けがを|負傷|傷を負|直撃|拳を(?:胸に|頭に|まともに)?受け|血を流|転倒|倒れ|気絶|意識を失|動かなくな|骨折|胸を打たれ|倒れ込|落下|転落|溺れ|倒れた|倒れそう|病気にな|心臓が.{0,6}止ま|転んだ/,
      [90,0,14,37,0,0,0,0,0],[0,94,10,42,0,0,0,0,0]],
    danger:['危険',/警報が鳴|危険(?!が去|を回避)|ピンチ|危機(?!を脱|一髪で回避)|命が危|危ない|閉じ込め|追い詰め|爆発|火事|火災|爆破|洪水|土砂崩れ|崩れ|地震|事故|崩壊|逃げ遅れ|襲来|迫りくる/,
      [84,22,10,0,0,0,0,0,0],[10,81,0,0,0,0,0,0,0]],
    safe:['危険の解消',/無事|助か|一命を取り留め|一命をとりとめ|回復|復活|意識を取り戻|息を吹き返|生きてい|生き返|目を覚ま|治っ|治る|完治|傷がふさが|傷が塞が|逃げ切|脱出|避難でき|危機を脱|解放され|危険が去|事なきを得|危機一髪で回避|危険を回避|救いの手|退院|生還|助かった|元気にな|安否を確認|鼓動が戻/,
      [0,0,0,0,96,60,0,0,0],[0,0,0,0,94,66,0,0,0]],
    trouble:['供給停止',/断湯|断水|停電|一滴も出て(?:いない|いなかった|いません|ません)|(?:湯|水|電気|ガス)が止ま/,
      [4,20,0,8,0,0,0,0,0],[4,20,0,8,0,0,0,0,0]],
    loss:['喪失',/失っ|失う|無くし|なくし|紛失|別れ|離婚|行方不明|失踪|見失|置き忘れ|見当たらな|亡くし|なくなった|振られ|破局|消えた|壊れ|燃え尽き|台無し|全焼|破産|失職|解雇|枯れた|枯渇/,
      [0,0,18,89,0,0,0,0,0],[0,25,0,45,0,0,0,0,0]],
    goal:['達成',/成功|やり遂げ|達成|合格|勝[っちつ]|賞を取|優秀賞|昇進|昇格|当選|大当たり|就職|就職が決ま|勝利|優勝|完成|解決|発見|見つけ|手に入|獲得|取り戻|入手|たどり着|辿り着|間に合|叶っ|かなっ|倒した|撃破|再会|告白が実|振り切|湯が戻/,
      [0,0,0,0,24,95,0,0,0],[0,0,0,0,12,42,0,0,0]],
    error:['失敗・落ち度',/失敗|間違え|ミスを|ミスし|不合格|間に合わ|忘れた|遅れた|壊し|壊す|落とし|過失|不注意|しくじ|遅刻|守れな|救えな|助けられな|落ち度|のせいで|自分のせい|敗北|負け/,
      [0,18,0,43,0,0,0,78,0],[0,18,20,30,0,0,0,0,0]],
    rest:['静かな時間',/何事もなく|何も起きず|静かに時間が|一晩が過ぎ|しばらく経|時間が経/,
      blue(),blue()]
  };
  const catalog={...binary,...unary};
  const labels=Object.keys(catalog);
  const escRE=name=>name.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
  const blank=()=>({enabled:true,views:[]});
  const view=(opt,name)=>opt?.views.find(v=>v.name===name);
  const verbs={hit:'攻撃した',threat:'脅かした',kill:'殺害した',guard:'かばった',rescue:'助けた',
    betray:'裏切った',steal:'被害を与えた',insult:'非難した',give:'好意を示した',apology:'謝った'};
  function wording(e){
    const subject=e.actor?e.actor+'が':'';
    const particle=['steal','give','apology'].includes(e.kind)?'に':'を';
    return verbs[e.kind]?subject+(e.target?e.target+particle:'')+verbs[e.kind]:
      [e.actor,catalog[e.kind][0]].filter(Boolean).join(' · ');
  }
  function describe(e){
    const s=wording(e);
    return e.state==='fact'?s:states[e.state]+' · '+s;
  }
  function valid(opt,validName){
    const text=v=>v===undefined||typeof v==='string'&&!/[\r\n]/.test(v);
    return opt&&typeof opt.enabled==='boolean'&&text(opt.fact)&&Array.isArray(opt.views)&&
      opt.views.every(v=>v&&validName(v.name)&&Object.hasOwn(modes,v.mode)&&text(v.text)&&
        (v.pins===undefined||Array.isArray(v.pins)&&v.pins.length===9&&
          v.pins.every(x=>x===null||Number.isFinite(x)&&x>=0&&x<=100)))&&
      new Set(opt.views.map(v=>v.name)).size===opt.views.length;
  }
  // Keep the spelling exactly as the project uses it. Longest names take priority.
  function references(names){
    const list=[...new Set([...names,'男','女','犯人','敵','怪物','子供','子ども','母親','父親','少年','少女','犬','猫','右腕'])];
    const re=new RegExp('('+list.sort((a,b)=>b.length-a.length).map(escRE).join('|')+
      ')(?:さん|君|くん|ちゃん|様)?(だけが|だけは|だけに|には|にも|に対して|に向かって|に向けて|から|は|が|を|に|へ|も|の|と)?','gu');
    return text=>Array.from(text.matchAll(re),m=>({name:m[1],p:m[2]||'',index:m.index,end:m.index+m[0].length}));
  }
  const isSubject=t=>/^(は|が|も|だけは|だけが)$/.test(t.p);
  const isObject=t=>/^(を|に|には|にも|から|へ|に対して|に向かって|に向けて)$/.test(t.p);
  const unaware=/知らな(?:い|かった|くて)|知らず|見ていな|目撃しな|気[付づ]かな|気[付づ]かず|聞いていな|見逃した|居合わせな|眠ってい|寝てい|不在|意識がな|その場にいな/;
  const reject=/^(?:ら|さ|わ|た|ま|し|き|れ|い|け|が|じ|め|く|か|わけでは|ったわけでは|たわけでは|んでい|ってい|され|れてい|てい|で|だわけでは|では|っちゃ|られ|れなかっ)?(?:ない|なかった|ず|ぬ|ません|なければ|なかったり)/;
  function classification(text){
    if(/夢を見|夢だった|夢の中|夢で|悪夢|夢に見/.test(text))return 'dream';
    if(/嘘|うそ|デマ|虚偽|偽の情報|作り話|誤報/.test(text))return 'lie';
    if(/勘違い|思い込|錯覚|誤認|誤解|思った|信じ込|見間違|思ってい|と信じた|思い違い|思いこん|勘ちがい|ように見え|ように映|と思われ|と見せかけ|見誤/.test(text))return 'belief';
    if(/と(?:いう|の)?(?:噂|うわさ|話|報告|知らせ|連絡|証言|情報)|らしい|そうだ|と聞|と[^。、]{1,20}(?:に伝え|に告げ|に話し|が聞い|は聞い)|って聞|って噂|そうだと|と知らされ|と告げ|と伝え|という噂|と耳に|のだと聞/.test(text))return 'report';
    if(/もしも|もし[、､]|^もし|ふりをし|振りをし|真似をし|としたら|のなら|ならば|かもしれ|かも知れ|[ただ]らどう|[ただ]場合|ならどう|とすれば|予定|仮に|つもり|だろう/.test(text))return 'possible';
    return 'fact';
  }
  function strength(text){
    if(/致命傷|重傷|重体|瀕死|死にかけ|激しく|何度も|めった打ち|大怪我|命がけ|深刻|完全に/.test(text))return 1.22;
    if(/かすり傷|軽傷|少し|ちょっと|軽く|軽い|わずか/.test(text))return .48;
    return 1;
  }
  function relationship(text){
    return /親友|幼なじみ|幼馴染|恩人|恋人|家族|大切な|最愛|夫婦|愛する/.test(text)?95:
      /友人|仲間|友達|相棒|同僚|親しい|大好きな/.test(text)?75:
      /初対面|見知らぬ|赤の他人/.test(text)?5:null;
  }
  // Parse a single predicate. Multiple predicates are split before role assignment.
  function predicate(part,tokens,subject,kind,match){
    const before=tokens.filter(t=>t.index<match.index);
    const subjects=before.filter(isSubject);
    const obj=before.filter(isObject);
    let actor=subjects.at(-1)?.name||subject, target='';
    const tail=part.slice(match.index);
    if(binary[kind]){
      const passive=/^(?:殴られ|なぐられ|叩かれ|蹴られ|襲われ|攻撃され|撃たれ|殺され|助けられ|救われ|かばわれ|庇われ|守られ|裏切られ|騙され|だまされ|盗まれ|奪われ|励まされ|抱きしめられ|叱られ|責められ|脅され|褒められ|いじめられ|刺され|突き飛ばされ|見捨てられ)/.test(tail);
      const receiver=obj.filter(t=>t.name!==actor).at(-1)?.name||'';
      if(passive){target=actor;actor=receiver;}
      else target=receiver;
      if(!target && !passive && /背後|目の前|ほうへ|方向|の命|の財布|の金|の家族|の傷|の手|のけが|の怪我|の身代わり|の肩/.test(part))
        target=before.find(t=>t.p==='の'&&t.name!==actor)?.name||'';
      if(!actor&&!target&&before.length===1)actor=before[0].name;
      if(/の裏切り|の攻撃|の暴行|の謝罪/.test(part))actor=before.find(t=>t.p==='の')?.name||actor;
    }else if(!subjects.length){
      if(!/拳を.*受け/.test(part))actor=before.find(t=>t.p==='の')?.name||actor;
    }
    return {actor,target};
  }
  const find=(part)=>{
    let best;
    for(const kind of labels){
      const m=catalog[kind][1].exec(part);
      if(m&&(!best||m.index<best.m.index))best={kind,m};
    }
    return best;
  };
  function negative(part,kind,m){
    if(kind==='trouble'&&m[0].startsWith('一滴も'))return false;
    if(/^(守れな|救えな|助けられな|危ない|見当たらな)/.test(m[0]))return false;
    const rest=part.slice(m.index+m[0].length);
    if(reject.test(rest))return true;
    if(/(?:ってい|んでい|してい|されてい|られてい|けてい|てい|でい)(?:ない|なかった|ません)/.test(rest.slice(0,5)))return true;
    const word=part.slice(m.index).split(/[、,，。！？]/)[0];
    if(/(?:知らな|見ていな|気[付づ]かな|聞いていな|目撃しな)/.test(word))return false;
    return /(?:なかった|ませんでした|ない|ず)$/.test(word)||
      /(?:ていない|でいない|なかった|らなかった|ではない|わけではない|はずがない|ませんでした|ていなかった)(?:と|の|らしい|$)/.test(word);
  }

  function extract(body,names){
    const refs=references(names), entries=[], notices=new Set(), blind=new Set();
    // Quoted dialogue can describe an incident; it does not establish the incident as fact.
    // Keep the surrounding listener and attribution with the quotation.
    const lines=body.replace(/[「『][^「『」』]*[」』]/gu,q=>q.replace(/[。！？\n]/g,'、'))
      .split(/[。!！?？\n]+|[、,](?=しかし|実際は|実際には|本当は|だが|ところが)|(?<=知らず|たが|かったが|ただけだが)[、,]/u).map(s=>s.trim()).filter(Boolean);
    let context='';
    for(const raw of lines){
      const row=refs(raw), first=row[0];
      const speaker=first && raw.slice(first.end).startsWith('「') ? first.name:'';
      const text=raw.replace(/[「」『』]/g,'');
      const sense=/嘘をつ|うそをつ/.test(text)&&!/(?:と|という)(?:嘘|うそ)を/.test(text)?'fact':classification(text);
      const state=sense==='fact'&&(speaker||/[「『]/.test(raw))?'speech':sense;
      const tokens=refs(text);
      const head=find(text);
      const subjects=tokens.filter(t=>isSubject(t)&&t.index<(head?.m.index??Infinity));
      const direct=subjects[0]?.name||'';
      const refAfter=tokens.find(t=>t.index>(head?.m.index??Infinity)&&
        /^(は|が|に|だけに|には|へ)$/.test(t.p));
      const hidden=unaware.test(text);
      const only=/だけが|だけは/.test(text);
      const uncertain=['report','dream','belief','lie'].includes(state);
      const outer=uncertain||hidden||only&&/見た|目撃|知っ/.test(text);
      const nested=outer && subjects.length>=2;
      const topic=subjects[0]?.p.endsWith('は');
      const observer=uncertain&&tokens.find(t=>t.p==='には'&&t.index<subjects[0]?.index)?.name;
      const owner=nested?direct:observer||refAfter?.name||
        (outer&&direct&&(!head||topic||/(?:は|が)(?:夢で|夢の中で|、?「)/.test(raw))?direct:'');
      const delivered=/と[^。、]{1,20}に(?:伝え|告げ|言っ|話し)|と(?:嘘をつ|伝え|告げ|言っ|話し)|(?:嘘|うそ)を(?:つ|教え|吹き込)/.test(text);
      const to=delivered?tokens.find(t=>/^(に|だけに|には|へ)$/.test(t.p)&&t.index<(subjects.at(-1)?.index??0))?.name||refAfter?.name:'';
      let listener=delivered?to:owner;
      if(uncertain&&!listener && !delivered && names.length===1)listener=names[0];
      const absent=hidden&&!uncertain?(owner||direct):'';
      if(absent&&!head)blind.add(absent);
      const excluded=tokens.find(t=>/^(には|に)$/.test(t.p)&&
        /^(?:気づかれず|知られず|見られず|内緒で|隠れて|黙って)/.test(text.slice(t.end)));
      if(!head){
        if(only && /目撃|見た|知って/.test(text)&&direct&&entries.length)entries.at(-1).only=direct;
        continue;
      }
      const source=nested?text.slice(subjects[0].end):text;
      const bond=relationship(text);
      const add=(kind,actor,target,part,extra={})=>{
        const e={kind,actor:actor||'',target:target||'',state,source:raw,absent,
          speaker:delivered?direct:speaker,owner:uncertain?listener:'',only:only?(listener||direct):'',
          bond,scale:strength(part),...extra};
        if(e.state==='fact'&&e.actor&&names.includes(e.actor))context=e.actor;
        if(uncertain&&!listener&&!delivered)
          notices.add('誰の'+states[state]+'か不明です。人物を選んで認識を指定してください。');
        if(e.state==='fact'&&!e.actor&&!['danger','rest','loss','trouble'].includes(kind))
          notices.add('主語を確認してください。人物名を明記すると役割を区別できます。');
        if(e.state==='denied'||e.state==='possible')notices.add(states[e.state]+'のため数値に含めません。');
        const last=entries.at(-1);
        if(last&&last.source===e.source&&last.kind===e.kind&&last.actor===e.actor&&last.target===e.target&&last.state===e.state)
          last.scale=Math.max(last.scale,e.scale);
        else entries.push(e);
      };
      // Resolve relative clauses before reading ordinary subject/object particles.
      const rescued=source.match(/(?:に|から)(襲われた|殴られた|狙われた|いじめられた|脅された)(.{1,80}?)を(.{0,90})(?:かばった|助けた|救った|守った)/);
      if(rescued){
        const danger=refs(source.slice(0,rescued.index)).at(-1)?.name;
        const victim=refs(rescued[2])[0]?.name;
        const saver=refs(rescued[3]||'').find(isSubject)?.name||direct||context;
        add(/狙|脅/.test(rescued[1])?'threat':'hit',danger,victim,source);
        add(/かば|守/.test(rescued[0])?'guard':'rescue',saver,victim,source);
        continue;
      }
      // 「AがBを殴ろうとした男を殴った」 has two different agents.
      const relative=source.match(/(?:殴ろう|襲おう|刺そう|殺そう|撃とう)とした(.{1,80}?)(?:を|に)(.+)$/);
      if(relative){
        const actors=refs(source.slice(0,relative.index));
        const protector=actors.find(isSubject)?.name||context;
        const person=actors.filter(isObject).at(-1)?.name;
        const other=refs(relative[1])[0]?.name||relative[1];
        add('threat',other,person,source);
        const found=find(relative[2]);
        if(found && !negative(relative[2],found.kind,found.m))add(found.kind,protector,other,source);
        if(person&&found?.kind==='hit'&&!negative(relative[2],found.kind,found.m))add('guard',protector,person,source,{inferred:true,scale:.7});
        continue;
      }
      const chunks=source.split(/[、,，；;]+|(?<=(?:かばって|庇って|助けて|救って|殴って|倒れて|守って|かばい|庇い|守り|助けたが|たが|たけど|たので|たのに|たあと|その後|てから|のせいで|により))(?!い|な|く|あげ|もら)(?=.)/u);
      let subject=speaker||(nested||uncertain?'':context);
      for(const chunk of chunks){
        if(!chunk)continue;
        const refsHere=refs(chunk);
        const local=refsHere.find(isSubject)?.name;
        if(local)subject=local;
        const hit=find(chunk);
        if(!hit)continue;
        let {kind,m}=hit;
        const role=predicate(chunk,refsHere,subject,kind,m);
        if(kind==='goal'&&/不合格|間に合わ/.test(chunk))kind='error';
        if(kind==='death'&&m[0]==='死を知')role.actor=refsHere.find(t=>t.p==='の')?.name||role.actor;
        const attempted=/(?:ようと|ろうと|おうと|そうと|とうと|しかけ|かけた|寸前|すれすれ|未遂|そうにな|そうだった)/.test(chunk);
        if(attempted&&['hit','kill','injury','death'].includes(kind))kind=binary[kind]?'threat':'danger';
        const content=hidden?chunk.split(/(?:こと|のを|とは|のに)(?:知ら|気|見|聞)/)[0]:chunk;
        const st=negative(content,kind,m)?'denied':state;
        if(kind==='hit'&&/拳を振り上げ|拳を向け/.test(m[0]))kind='threat';
        if(!role.actor&&!role.target&&names.length===1&&kind!=='rest')role.actor=names[0];
        if(!role.target&&kind==='guard'&&/間に飛び込/.test(chunk))
          role.target=refsHere.find(t=>t.p==='と')?.name||'';
        if(kind==='threat'&&m[0]==='拳を握'&&!role.target)continue;
        if(kind==='hit'&&!role.target&&/(?:底|壁|石|床|扉|缶|ボール|地面)を蹴/.test(chunk))continue;
        if(kind==='injury'&&/^倒れた/.test(chunk))role.actor=refsHere[0]?.name||role.actor;
        if(!role.target&&['guard','rescue'].includes(kind)){
          const prior=entries.at(-1);
          const injured=prior?.state==='fact'&&(['injury','danger'].includes(prior.kind)?prior.actor:
            ['hit','threat'].includes(prior.kind)?prior.target:'');
          if(injured&&injured!==role.actor&&names.includes(injured))role.target=injured;
        }
        const unnoticed=/背後/.test(chunk)&&role.target&&kind==='threat'?role.target:excluded?.name||absent;
        add(kind,role.actor,role.target,chunk,{state:st,absent:unnoticed,bond:relationship(chunk)??bond});
        if(local&&st==='fact')subject=local;
      }
    }
    return {entries,blind,notices:[...notices]};
  }
  const clamp=x=>Math.round(Math.max(0,Math.min(100,x)));
  function score(events,name){
    const values=blue(),evidence=[];
    for(const e of events){
      const col=e.actor===name?2:binary[e.kind]&&e.target===name?3:binary[e.kind]?4:3;
      const role=col===2?'当事者':col===3&&binary[e.kind]?'受け手':'目撃・認知';
      const x=catalog[e.kind][col].slice();
      if(!e.actor&&!e.target&&['danger','loss'].includes(e.kind))Object.assign(x,catalog[e.kind][2]);
      const multiplier={dream:.35,report:.72,lie:.72,speech:.62}[e.state]??1;
      if(e.bond!==null && (col===2||name===e.target||!binary[e.kind]))x[8]=e.bond;
      // A rescue following an injury can reduce the ongoing danger within one scene.
      if(x[4]>=65){
        const relief=1-.9*x[4]*multiplier/100;
        values[0]=clamp(values[0]*relief);values[1]=clamp(values[1]*relief);
      }
      const contribution=x.map((v,i)=>clamp(i===8?v:v*e.scale*multiplier));
      for(let i=0;i<9;i++)values[i]=Math.max(values[i],contribution[i]);
      evidence.push({event:e,role,contribution});
    }
    return {values,evidence};
  }
  function analyze(body,names,opt=blank(),known=[]){
    const roster=[...new Set([...names,...known])];
    const original=extract(body,roster);
    const edited=opt.fact?.trim()?extract(opt.fact,roster):null;
    const objective=(edited||original).entries.filter(e=>e.state==='fact');
    const facts=objective.filter(e=>!e.inferred);
    const inferred=objective.filter(e=>e.inferred);
    const indirect=original.entries.filter(e=>['speech','dream','belief','lie','report'].includes(e.state));
    const notices=new Set([...original.notices,...edited?.notices||[]]);
    if(edited&&!facts.length)notices.add('事実の訂正文から出来事を特定できません。');
    const reports=indirect.map(e=>({name:e.owner,speaker:e.speaker,state:e.state,content:wording(e),source:e.source}));
    // A belief describes its holder's world, not every character mentioned in it.
    // With an empty cast, use only registered actors actually involved in the action.
    // Being named in somebody else's report does not establish presence.
    if(!names.length){
      const involved=new Set([...facts.flatMap(e=>[e.actor,e.target]),...reports.flatMap(e=>[e.speaker,e.name])]);
      names=known.filter(name=>involved.has(name));
    }
    const people=names.map(name=>{
      const v=view(opt,name)||{mode:'auto'};
      const own=indirect.filter(e=>e.owner===name||!e.owner&&e.state==='speech');
      const custom=v.mode==='belief'?extract(v.text||'',roster):null;
      const hidden=v.mode==='off'||v.mode==='auto'&&(original.blind.has(name)||
        !own.length&&facts.length>0&&facts.every(e=>e.absent===name));
      let seen=[];
      if(!hidden){
        if(v.mode==='truth')seen=facts;
        else if(custom)seen=custom.entries.filter(e=>e.state!=='possible'&&e.state!=='denied')
          .map(e=>({...e,state:'belief',owner:name}));
        else{
          const mistaken=own.some(e=>e.state==='belief'||e.state==='lie');
          const reality=facts.filter(e=>e.absent!==name&&(!e.only||e.only===name||e.actor===name||e.target===name)&&!mistaken);
          seen=reality.concat(own);
        }
      }
      const {values:estimate,evidence}=score(seen,name);
      const fixed=!!v.pins?.some(x=>x!==null);
      const values=estimate.map((x,i)=>hidden?0:v.pins?.[i]??x);
      const aware=!hidden&&(!!seen.length||fixed);
      const reason=hidden?'知らない':custom&&!seen.length&&!fixed?'認識を入力':!aware?'該当なし':
        v.mode==='truth'?'事実':custom?'別の認識':own.length?states[own[0].state]:'事実';
      return {name,mode:v.mode,reason,aware,hidden,seen,evidence,values,estimate,fixed};
    });
    return {facts,inferred,reports,people,notices:[...notices],excluded:original.entries.filter(e=>['denied','possible'].includes(e.state))};
  }
  // Serialize author decisions only. Recompute predictions from the current text.
  function write(node,escape){
    const x=node.analysis;
    if(!x)return node.incident?[]:['@解析 なし'];
    const out=['@解析 '+(x.enabled?'自動':'手動')];
    if(x.fact!==undefined)out.push('@事実 '+escape(x.fact));
    for(const v of x.views){
      const columns=[escape(v.name),modes[v.mode]];
      if(v.text!==undefined||v.pins)columns.push(escape(v.text||''));
      if(v.pins)columns.push(v.pins.map(x=>x===null?'*':x).join(','));
      out.push('@認識 '+columns.join(' | '));
    }
    return out;
  }
  function read(node,line,fields,fail,validName){
    const [name,mode,text,values,extra]=fields(line.slice(4));
    if(line.startsWith('@解析 ')){
      if(node.analysis!==undefined||!['自動','手動','なし'].includes(name)||mode!==undefined)
        fail('１つの場面に @解析 自動 または @解析 手動 を１行だけ書きます');
      node.analysis=name==='なし'?null:{enabled:name==='自動',views:[]};
      return;
    }
    if(!node.analysis)fail('先に @解析 自動 を書いてください');
    if(line.startsWith('@事実 ')){
      if(mode!==undefined||node.analysis.fact!==undefined)fail('事実は１行にまとめてください。縦棒は \\| と書きます');
      node.analysis.fact=name;
      return;
    }
    const key=Object.keys(modes).find(k=>modes[k]===mode);
    if(!validName(name)||!key||extra!==undefined||view(node.analysis,name))
      fail('人物ごとに @認識 人物名 | '+Object.values(modes).join(' または ')+' を１行ずつ書きます');
    const v={name,mode:key};
    if(text)v.text=text;
    if(values!==undefined){
      v.pins=values.split(/[,，、]/).map(t=>t.trim()==='*'?null:t.trim()?Number(t):NaN);
      if(!valid({enabled:true,views:[v]},validName))fail('補正は * または 0〜100 の数値を９個指定します');
    }
    node.analysis.views.push(v);
  }
  return {read,write,analyze,extract,blank,states,modes,describe,wording,valid,view};
})();
if(typeof module!=='undefined')module.exports=Perception;
