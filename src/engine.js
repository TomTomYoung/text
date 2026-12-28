'use strict';
// The same chapter object drives the text editor, graph and reader. No script is evaluated.
const Plot = (() => {
  const emotion = typeof module==='undefined' ? Affect : require('./affect.js');
  const knowledge=emotion.knowledge;
  // Keep provenance off the public integer map while carrying it across enter() calls.
  const memoryKey=Symbol('memory');
  const kinds = ['会話', '行動', '選択', '条件', '抽選', '結末'];
  const idPattern = /^[a-zA-Z][a-zA-Z0-9_-]*$/;
  const variable = '[\\p{L}_][\\p{L}\\p{N}_]*';
  const assign = new RegExp('^(' + variable + ')\\s*(=|\\+=|-=)\\s*(-?\\d+)$', 'u');
  const test = new RegExp('^(' + variable + ')\\s*(==|!=|>=|<=|>|<)\\s*(-?\\d+)$', 'u');
  const lines = s => s.split(/\r?\n/);
  const integer = n => {
    if (!Number.isSafeInteger(Number(n))) throw Error('安全に扱える整数の範囲を超えています');
    return Number(n);
  };

  function apply(source, initial = {}) {
    const vars = Object.assign(Object.create(null), initial);
    for (const line of lines(source)) {
      if (!line.trim()) continue;
      const match = assign.exec(line.trim());
      if (!match) throw Error('代入を確認してください「' + line + '」 例  信頼 += 1');
      const [,key,op,right] = match;
      const x = vars[key] ?? 0, y = integer(right);
      vars[key] = integer(op === '=' ? y : op === '+=' ? x+y : x-y);
    }
    return vars;
  }

  function allowed(condition, vars = {}) {
    if (!condition.trim()) return true;
    return condition.split('&&').map(part => {
      const match = test.exec(part.trim());
      if (!match) throw Error('条件を確認してください「' + part + '」 例  信頼 >= 2');
      const [,key,op,right] = match;
      const x = Object.hasOwn(vars, key) ? vars[key] : 0, y = integer(right);
      return {'==':x===y, '!=':x!==y, '>':x>y, '>=':x>=y, '<':x<y, '<=':x<=y}[op];
    }).every(Boolean);
  }

  const edge = (to='', label='', when='', weight='1') => ({to, label, when, weight:String(weight)});
  const node = (id, title='', kind='会話') =>
    ({id, title, kind, analysis:emotion.reader.blank(), place:'', cast:'', body:'', memo:'', effects:'', exits:[], x:0, y:0});
  function nextId(nodes) {
    const used = new Set(nodes.map(n=>n.id));
    let i = 1;
    while (used.has('n'+i)) i++;
    return 'n'+i;
  }

  // Keep per-visit state outside the node, including on branches that merge.
  function enter(chapter, id, state, seed, {people=[],before,memory:previous=state?.[memoryKey],enumerate=false}={}) {
    const current = chapter.nodes.find(n=>n.id===id);
    if (!current) throw Error('接続先 ' + id + ' が見つかりません');
    const vars = apply(current.effects, state);
    const reading=current.analysis?.enabled?emotion.analyze(current,people):null;
    const memory=knowledge.visit(current,people,previous,reading);
    knowledge.expose(vars,memory,previous);
    Object.defineProperty(vars,memoryKey,{value:memory});
    const {moods,changes}=emotion.visit(current,people,before,memory);
    emotion.expose(vars,moods);
    let options = current.exits.filter(e=>allowed(e.when, vars));
    if (current.kind === '結末') options = [];
    else if (current.kind === '条件') options = options.slice(0,1);
    else if (current.kind === '抽選' && options.length) {
      const total = options.reduce((sum,e)=>sum+integer(e.weight),0);
      if (options.some(e=>e.weight<=0) || !Number.isSafeInteger(total)) throw Error('抽選の重みを確認してください');
      if(!enumerate){
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        let cursor = seed / 4294967296 * total;
        options = [options.find(e=>(cursor-=Number(e.weight))<0) || options.at(-1)];
      }
    }
    return {current, vars, seed, options, moods, changes, reading, memory};
  }

  function interpolate(text,vars) {
    return text.replace(/\{\{([\p{L}_][\p{L}\p{N}_]*)\}\}/gu,
      (_,k)=>String(Object.hasOwn(vars,k)?vars[k]:0));
  }

  // Generate one reproducible path. Reader decisions are drawn uniformly.
  // Chance nodes have their own weights. Stop infinite loops without freezing the editor.
  function generate(chapter,init,seed,limit=200,people=[]) {
    let before;
    let id=chapter.nodes[0].id, vars=apply(init);
    const frames=[];
    let choiceSeed=seed;
    for(let i=0;i<limit;i++){
      const frame=enter(chapter,id,vars,seed,{people,before});
      before=frame.moods;
      frames.push(frame);
      vars=frame.vars;seed=frame.seed;
      if(frame.current.kind==='結末')return {frames,error:''};
      if(!frame.options.length)return {frames,error:'「'+(frame.current.title||id)+'」で進める接続がありません'};
      let ix=0;
      if(frame.options.length>1) {
        choiceSeed=(Math.imul(22695477,choiceSeed)+1)>>>0;
        ix=Math.floor(choiceSeed/4294967296*frame.options.length);
      }
      frame.taken=frame.options[ix];
      id=frame.taken.to;
    }
    return {frames,error:limit+' 場面に達したため停止しました。繰り返しの条件を確認してください'};
  }

  // Compare paths within a chapter. A preview may explore each eligible lottery exit,
  // but conditions must still pick their first match. Do not merge visits by node ID.
  function pathsTo(chapter,id,init='',people=[]){
    const routes=[], errors=new Set();
    const incoming=new Map(chapter.nodes.map(n=>[n.id,[]]));
    for(const n of chapter.nodes)for(const exit of n.exits)incoming.get(exit.to)?.push(n.id);
    const leadsHere=new Set([id]);
    for(const dest of leadsHere)for(const from of incoming.get(dest)||[])leadsHere.add(from);
    const pending=[{id:chapter.nodes[0].id,state:apply(init),prev:null}];
    let truncated=false, steps=0;
    while(pending.length && steps++<600 && routes.length<8) {
      const at=pending.pop();
      let visits=0;
      for(let p=at.prev;p;p=p.prev)if(p.frame.current.id===at.id)visits++;
      if(visits>=3){truncated=true;continue;}
      let frame;
      try { frame=enter(chapter,at.id,at.state,0,{people,before:at.prev?.frame.moods,enumerate:true}); }
      catch(e){ errors.add(e.message); continue; }
      const link={frame,prev:at.prev};
      if(at.id===id){
        const path=[];
        for(let p=link;p;p=p.prev)path.push(p.frame);
        routes.push(path.reverse());
      }
      for(let i=frame.options.length-1;i>=0;i--){
        if(!leadsHere.has(frame.options[i].to))continue;
        if(pending.length>=600){truncated=true;break;}
        pending.push({id:frame.options[i].to,state:frame.vars,prev:link});
      }
    }
    return {routes,truncated:truncated||!!pending.length,errors:[...errors]};
  }

  function inspect(chapter,people=[]) {
    const issues = [];
    const index = new Map(chapter.nodes.map(n=>[n.id,n]));
    const complain = (n,text,warning=false,tab='logic') => issues.push({id:n.id,text,warning,tab});
    for (const n of chapter.nodes) {
      if (!n.title.trim()) complain(n,'タイトルが空です',true);
      if(n.analysis?.enabled){
        const active=emotion.cast(n);
        if(!active.length){
          const results=emotion.analyze(n,people);
          active.push(...results.people.map(p=>p.name));
          if(!active.length&&(results.facts.length||results.reports.length))complain(n,'本文の解析に使う人物を設定してください',true,'feeling');
        }
        for(const v of n.analysis.views)if(!active.includes(v.name))
          complain(n,v.name+' の認識は登場人物から外れているため反映されません',true,'feeling');
      }else if(n.incident){
        const active=emotion.cast(n);
        if(!active.length)complain(n,'事象を経験する登場人物が未設定です',true,'feeling');
        for(const v of n.incident.views)if(!active.includes(v.name))
          complain(n,v.name+' の視点は登場人物から外れているため反映されません',true,'feeling');
      }
      if(n.reaction&&n.memory&&!n.memory.some(op=>op.key===n.reaction&&!['世界','忘却'].includes(op.kind)))
        complain(n,'「'+n.reaction+'」を知る人がいないため感情が変化しません',true,'memory');
      for(const op of n.memory||[]){
        if(!op.who||op.kind==='忘却')continue;
        const hidden=n.analysis?.enabled?emotion.reader.view(n.analysis,op.who)?.mode==='off':
          n.incident?.views.some(v=>v.name===op.who&&!v.aware);
        if(hidden)complain(n,op.who+' は「知らない」設定ですが「'+op.key+'」の記録があります。記憶は処理し、感情は保ちます',true,'memory');
      }
      try { apply(n.effects); } catch(e) { complain(n,e.message); }
      if (n.kind==='結末' && n.exits.length) complain(n,'結末に接続があります。進める場合は種類を変更してください');
      if (n.kind!=='結末' && !n.exits.length) complain(n,'接続先がありません。ここで終える場合は「結末」に変更できます',true);
      if (n.kind==='選択' && n.exits.length===1) complain(n,'選択肢が１つです',true);
      if (n.kind==='条件' && n.exits.length && n.exits.every(e=>e.when.trim())) complain(n,'全条件が外れると停止します。最後に条件なしの接続を置けます',true);
      n.exits.forEach((e,i) => {
        if (!index.has(e.to)) complain(n,'接続 ' + (i+1) + ' の行き先が' + (e.to ? '見つかりません（'+e.to+'）' : '未指定です'));
        try { allowed(e.when); } catch(err) { complain(n,err.message); }
        if (n.kind==='抽選' && (!/^\d+$/.test(e.weight) || !Number.isSafeInteger(+e.weight) || +e.weight<=0)) complain(n,'重みには正の整数を指定してください');
        if (n.kind==='条件' && i<n.exits.length-1 && !e.when.trim()) complain(n,'条件なしの接続より下の行は選ばれません',true);
      });
    }
    const seen = new Set(), todo = [chapter.nodes[0]];
    while (todo.length) {
      const n = todo.pop();
      if (!n || seen.has(n.id)) continue;
      seen.add(n.id);
      if (n.kind!=='結末') for (const e of n.exits) todo.push(index.get(e.to));
    }
    for (const n of chapter.nodes) if (!seen.has(n.id)) complain(n,'開始からたどれません',true);
    return issues;
  }

  // Rank forward paths by longest distance, ignoring return edges in a DFS.
  function layout(nodes) {
    const index = new Map(nodes.map(n=>[n.id,n])), rank = new Map(), state = new Map();
    const order = [], back = new Set();
    for (const n of nodes) {
      if (state.has(n)) continue;
      const stack = [[n,0]];
      while (stack.length) {
        const frame = stack.at(-1), item = frame[0];
        state.set(item,1);
        const exit = item.exits[frame[1]++];
        if (!exit) {
          order.push(item);
          state.set(item,2);
          stack.pop();
        } else {
          const dest = index.get(exit.to);
          if (!dest) continue;
          if (state.get(dest)===1) back.add(exit);
          else if (!state.has(dest)) stack.push([dest,0]);
        }
      }
    }
    for (const n of order.reverse()) {
      const d = rank.get(n) || 0;
      for (const exit of n.exits) {
        const dest = index.get(exit.to);
        if (dest && !back.has(exit)) rank.set(dest,Math.max(rank.get(dest)||0,d+1));
      }
    }
    const rows = new Map();
    for (const n of nodes) {
      const d = rank.get(n)||0;
      if (!rows.has(d)) rows.set(d,[]);
      rows.get(d).push(n);
    }
    for (const [d,row] of rows) row.forEach((n,i)=>{
      n.x = (i-(row.length-1)/2)*324;
      n.y = d*158;
    });
    return nodes;
  }

  const escapeField = s => s.replaceAll('\\','\\\\').replaceAll('|','\\|');
  function fields(s) {
    const result=[''];
    let escaped=false;
    for (const c of s) {
      if (!escaped && c==='\\') { escaped=true; continue; }
      if (!escaped && c==='|') result.push('');
      else result[result.length-1]+=c;
      escaped=false;
    }
    if (escaped) result[result.length-1]+='\\';
    return result.map(t=>t.trim());
  }
  const reserved = /^(?:\\|::|->|@|!)/;
  const validAssets=a=>Array.isArray(a)&&a.length<=100&&a.every(v=>v&&
    ['顔絵','立ち絵','背景','BGM','SE','確認先'].includes(v.type)&&typeof v.name==='string'&&
    !/[\r\n]/.test(v.name)&&['設定済み','素材あり・未設定','使わない','未制作'].includes(v.status)&&
    (v.status==='設定済み')===!!v.name.trim());
  const validChecks=list=>Array.isArray(list)&&list.every(c=>c&&Number.isSafeInteger(c.line)&&c.line>=0&&
    [c.who,c.fact,c.text,c.reason].every(t=>typeof t==='string'&&!/[\r\n]/.test(t))&&
    c.who.trim()&&c.fact.trim()&&c.text.trim()&&[-1,1].includes(c.sign)&&typeof c.after==='boolean'&&
    ['通常','推測','嘘','誤認'].includes(c.intent)&&(c.intent==='通常'||!!c.reason.trim()));
  function script(nodes) {
    return nodes.map(n=>{
      const out = [':: '+n.id+' '+n.kind+' '+n.title];
      if (n.place) out.push('@場所 '+n.place);
      if(n.checks)out.push('@照合 '+JSON.stringify(n.checks));
      if(n.assets)out.push('@素材 '+JSON.stringify(n.assets));
      if (n.cast) out.push('@人物 '+n.cast);
      out.push(...emotion.write(n.incident,escapeField),...emotion.reader.write(n,escapeField),...knowledge.write(n,escapeField));
      if (n.body) out.push(...lines(n.body).map(l=>reserved.test(l)?'\\'+l:l));
      if (n.effects) out.push(...lines(n.effects).map(l=>'! '+l));
      for (const e of n.exits) {
        const pieces = [e.to || '?',e.label,e.when,e.weight==='1'?'':e.weight];
        while (pieces.at(-1)==='') pieces.pop();
        out.push('-> '+pieces.map(escapeField).join(' | '));
      }
      if (n.memo) out.push(...lines(n.memo).map(l=>'@メモ '+l));
      return out.join('\n');
    }).join('\n\n');
  }

  function parse(source, previous=[]) {
    const nodes=[], seen=new Set(), old=new Map(previous.map(n=>[n.id,n]));
    let n, body, effects, memo;
    function flush() {
      if (!n) return;
      if(n.analysis===null)delete n.analysis;
      else if(!n.analysis&&!n.incident)n.analysis=emotion.reader.blank();
      n.body=body.join('\n');
      n.effects=effects.join('\n');
      n.memo=memo.join('\n');
      nodes.push(n);
    }
    const raw = lines(source);
    raw.forEach((l,i)=>{
      function fail(message) { throw Error((i+1)+'行目　'+message); }
      if (!l && raw[i+1]?.startsWith('::')) return;
      if (l.startsWith('::')) {
        flush();
        const m = /^::\s+(\S+)\s+(\S+)(?:[ \t](.*))?$/.exec(l);
        if (!m || !idPattern.test(m[1]) || !kinds.includes(m[2])) fail('書き出しの例　:: n1 会話 電話が鳴る');
        if (seen.has(m[1])) fail('ID '+m[1]+' が重複しています');
        seen.add(m[1]);
        n=node(m[1],m[3]||'',m[2]);delete n.analysis;
        body=[]; effects=[]; memo=[];
      } else if (!n) {
        if (l.trim()) fail('最初に「:: n1 会話 場面名」を書いてください');
      } else if (l.startsWith('->')) {
        const args=fields(l.slice(2));
        if (args.length>4) fail('接続は「-> ID | 表示名 | 条件 | 重み」です');
        if (args[0]==='?') args[0]='';
        if (args[0] && !idPattern.test(args[0])) fail('行き先は半角英字で始まる ID です');
        n.exits.push(edge(...args));
      } else if (l.startsWith('!')) effects.push(l.slice(1).replace(/^ /,''));
      else if(l.startsWith('@照合 ')){
        try{n.checks=JSON.parse(l.slice(4))}catch{fail('照合のJSONを確認してください')}
        if(!validChecks(n.checks))fail('照合の形式と例外の理由を確認してください');
      }
      else if(l.startsWith('@素材 ')){
        try{n.assets=JSON.parse(l.slice(4))}catch{fail('素材のJSONを確認してください')}
        if(!validAssets(n.assets))fail('素材の形式を確認してください');
      }
      else if (l.startsWith('@場所 ')) n.place=l.slice(4);
      else if (l.startsWith('@人物 ')) n.cast=l.slice(4);
      else if (/^@(記憶|反応) /.test(l))knowledge.read(n,l,fields,fail);
      else if (/^@(解析|事実|認識) /.test(l))emotion.reader.read(n,l,fields,fail,emotion.validName);
      else if (l.startsWith('@事象 ') || l.startsWith('@視点 ')) emotion.read(n,l,fields,fail);
      else if (l.startsWith('@メモ ')) memo.push(l.slice(4));
      else if (l.startsWith('@')) fail('使える項目は @照合・@素材・@場所・@人物・@解析・@事実・@認識・@事象・@視点・@記憶・@反応・@メモ です。本文の先頭では \\@ と書きます');
      else body.push(l.startsWith('\\')?l.slice(1):l);
    });
    flush();
    if (!nodes.length) throw Error('最低１つのノードが必要です');
    layout(nodes);
    if (nodes.every(n=>old.has(n.id))) {
      for (const n of nodes) {
        const {x,y} = old.get(n.id);
        Object.assign(n,{x,y});
      }
    }
    return nodes;
  }

  function validate(p) {
    const reject = () => {throw Error('PlotNote 形式のプロジェクト JSON を選んでください');};
    const string = s=>typeof s==='string';
    const single = s=>string(s) && !/[\r\n]/.test(s);
    if (!p || p.format!=='PlotNote/1' || !single(p.name) || !string(p.init) || !Array.isArray(p.chapters) ||
        !p.chapters.length || !Array.isArray(p.notes)) reject();
    if(p.characters!==undefined && !emotion.validPeople(p.characters))reject();
    const stories=new Set();
    for (const ch of p.chapters) {
      if(ch?.storyId!==undefined){if(!single(ch.storyId)||!ch.storyId||stories.has(ch.storyId))reject();stories.add(ch.storyId);}
      if (!ch || !single(ch.title) || !Array.isArray(ch.nodes) || !ch.nodes.length) reject();
      const ids=new Set();
      for (const n of ch.nodes) {
        if (!n || !kinds.includes(n.kind) || !single(n.id) || !idPattern.test(n.id) || ids.has(n.id) ||
          ![n.title,n.cast,n.place].every(single) || ![n.body,n.effects,n.memo].every(string) ||
          ![n.x,n.y].every(Number.isFinite) || !Array.isArray(n.exits)) reject();
        if(n.checks!==undefined&&!validChecks(n.checks))reject();
        if(n.assets!==undefined&&!validAssets(n.assets))reject();
        if(!knowledge.validNode(n))reject();
        if(n.analysis!==undefined&&!emotion.reader.valid(n.analysis,emotion.validName))reject();
        if(n.incident!==undefined && !emotion.validEvent(n.incident))reject();
        ids.add(n.id);
        for (const e of n.exits) if (!e || ![e.to,e.label,e.when,e.weight].every(single) ||
          (e.to && !idPattern.test(e.to))) reject();
      }
    }
    for (const a of p.notes) if (!a || !single(a.title) || !string(a.body)) reject();
    return p;
  }

  return {knowledge,kinds, pathsTo, node, edge, nextId, layout, parse, script, validate, inspect, apply, allowed, enter, generate, interpolate};
})();
if (typeof module!=='undefined') module.exports=Plot;
