'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const P=require('../src/engine'),A=require('../src/affect'),K=P.knowledge;
const examples=()=>vm.runInNewContext(fs.readFileSync(require.resolve('../src/example'),'utf8')+
  '\n[example(),perceptionExample()]',{Plot:P});
const enter=(source,last,people=[])=>{
  const c={nodes:P.parse(':: a 結末 場面\n'+source)};
  return P.enter(c,'a',last?.vars,1,{people,before:last?.moods});
};
test('開幕・本人の確認、伝達、仮説を区別し、同じ情報で二重に感情を動かさない',()=>{
  const [p]=examples(),ch=p.chapters[0],people=p.characters;
  const result=P.generate(ch,p.init,1,200,people);
  assert.equal(result.error,'');
  const [a,b,c,d,e]=result.frames;
  assert.equal(result.frames.length,5);
  assert.equal(a.vars.世界_男湯の断湯,1);
  assert.equal(a.vars.認識_澪_女湯の断湯,1);
  assert.equal(a.memory.byName.管理人.女湯の断湯.via,'澪');
  assert.ok(P.allowed('認識_管理人_男湯の断湯 == 0 && 認識_澪_男湯の断湯 == 0',a.vars));
  assert.deepEqual(a.changes.map(c=>c.values[1]),[12,37]);
  assert.equal(a.vars.感情_管理人_心配,4);assert.equal(a.vars.感情_澪_心配,10);
  assert.match(b.memory.log[0].via,/おかしい/);
  assert.match(b.memory.log[1].via,/しまった/);
  assert.equal(c.memory.byName.管理人.男湯の断湯.kind,'確認');
  assert.equal(c.memory.byName.澪.男湯の断湯,undefined);
  assert.deepEqual(c.moods.澪,b.moods.澪);
  assert.equal(c.vars.感情_管理人_心配,8);
  assert.equal(d.memory.byName.澪.男湯の断湯.via,'管理人');
  assert.equal(d.memory.byName.澪.男湯の断湯.sourceTurn,3);
  assert.deepEqual(c.moods.管理人,d.moods.管理人);
  assert.equal(d.vars.感情_澪_心配,14);
  assert.equal(d.changes[0].reason,'新しい情報なし');
  assert.ok(P.allowed('仮説_管理人_共通水路の異常 == 1 && 仮説_澪_共通水路の異常 == 1 && 世界_共通水路の異常 == 0',e.vars));
  assert.equal(e.memory.byName.澪.共通水路の異常.kind,'推論');
  assert.equal(e.memory.byName.管理人.共通水路の異常.kind,'伝達');
  assert.equal(e.vars.認識_管理人_昨夜の異音,1);
  assert.deepEqual([e.vars.感情_管理人_心配,e.vars.感情_澪_心配],[13,18]);
  assert.equal(e.vars.認識_管理人_水路の構造,undefined);
  assert.deepEqual(result.frames.flatMap(f=>f.memory.warnings),[]);
  assert.deepEqual(P.pathsTo(ch,'n5',p.init,people).routes[0].at(-1).memory,e.memory);
  const next=P.enter(p.chapters[1],'n1',e.vars,1,{people,before:e.moods});
  assert.equal(next.vars.仮説_澪_共通水路の異常,1);
  const restored=P.enter(p.chapters[5],'n1',e.vars,1,{people,before:e.moods});
  assert.equal(restored.vars.認識_管理人_男湯の断湯,-1);
  assert.equal(e.vars.認識_管理人_男湯の断湯,1);
});
test('報告を削った場合は進めず、過去を削った場合は推論も伝達も成立しない',()=>{
  const [p]=examples(),ch=p.chapters[0];
  const modified=structuredClone(ch);modified.nodes[3].memory=[];
  const result=P.generate(modified,p.init,1,200,p.characters);
  assert.equal(result.frames.at(-1).current.id,'n4');
  assert.match(result.error,/接続/);
  assert.ok(P.inspect(modified).some(w=>w.tab==='memory'));
  p.characters[0].background.prior=p.characters[0].background.prior.filter(v=>v.key!=='水路の構造');
  const last=P.generate(ch,p.init,1,200,p.characters).frames.at(-1);
  assert.equal(last.memory.warnings.length,2);
  assert.match(last.memory.warnings[0],/水路の構造/);
  assert.equal(last.vars.仮説_澪_共通水路の異常,undefined);
  assert.ok(last.changes.every(c=>!c.aware));
});
test('すれ違いの２経路で誤認の訂正先を分離し、分岐前の記憶を変更しない',()=>{
  const [p,ch]=examples(),people=p.characters;
  const [yes,no]=P.pathsTo(ch,'n5',p.init,people).routes;
  const key='管理人が澪を攻撃した';
  const belief=f=>K.knows(f.memory,'史郎',key);
  assert.equal(belief(yes[0]).kind,'信念');
  assert.equal(belief(yes.at(-1)).sign,-1);
  assert.equal(belief(no.at(-1)).sign,1);
  assert.equal(belief(yes[0]).sign,1);
  assert.equal(yes.at(-1).vars.感情_史郎_心配,13);
  assert.equal(no.at(-1).vars.感情_史郎_心配,32);
  assert.equal(no.at(-1).memory.world[key],undefined);
  assert.ok(!yes.at(-1).memory.warnings.length);
});
test('世界の変化を未確認の本人に漏らさない。間違った情報の伝達、否定、想起、忘却',()=>{
  const a=enter('@記憶 世界 | 鍵 | 成立\n@記憶 確認 | 甲 | 鍵');
  const b=enter('@記憶 世界 | 鍵 | 不成立\n@記憶 伝達 | 甲 | 乙 | 鍵',a);
  assert.ok(P.allowed('世界_鍵 == -1 && 認識_甲_鍵 == 1 && 認識_乙_鍵 == 1',b.vars));
  const c=enter('@記憶 確認 | 甲 | 鍵\n@記憶 想起 | 乙 | 鍵',b);
  assert.equal(c.memory.byName.甲.鍵.sign,-1);
  assert.equal(c.memory.byName.乙.鍵.via,'甲');
  assert.equal(c.memory.log[1].sourceTurn,2);
  const d=enter('@記憶 忘却 | 乙 | 鍵\n@記憶 伝達 | 乙 | 甲 | 鍵',c);
  assert.equal(d.memory.warnings.length,1);
  assert.ok(P.allowed('認識_乙_鍵 == 0 && 世界_鍵 == -1 && 認識_甲_鍵 == -1',d.vars));
  assert.equal(c.memory.byName.乙.鍵.sign,1);
  const f=enter('@記憶 信念 | 乙 | 鍵 | 不成立\n@記憶 推論 | 乙 | 入れる | 鍵',d);
  assert.match(f.memory.warnings[0],/前提/);
});
test('本文の発言・夢・否定・不在を区別し、明示的な記録で自動記録を抑止する',()=>{
  const a=enter('@人物 澪、管理人\n澪「ガスが止まった」');
  assert.equal(Object.keys(a.memory.world).length,0);
  assert.equal(Object.values(a.memory.byName.管理人)[0].kind,'伝聞');
  for(const body of ['管理人は澪が死んだ夢を見た。','管理人は澪を殴らなかった。']){
    const f=enter('@人物 澪、管理人\n'+body);
    assert.deepEqual(K.topics(f.memory),[]);
  }
  const b=enter('@人物 澪、管理人、史郎\n@解析 自動\n@認識 史郎 | 知らない\n管理人が澪を助けた。');
  assert.equal(b.memory.byName.史郎,undefined);
  assert.equal(b.memory.world.管理人が澪を助けた.sign,1);
  const c=enter('@人物 澪、管理人\n@記憶 なし\n管理人が澪を助けた。');
  assert.deepEqual(K.topics(c.memory),[]);
  assert.ok(c.changes[0].aware);
});
test('自動解析の責任補正は設定変更に追従し、個別の固定値や未知の人物に影響しない',()=>{
  const [p]=examples(),n=p.chapters[0].nodes[0];
  const who=()=>A.analyze(n,p.characters).people.find(v=>v.name==='澪');
  assert.equal(who().values[1],37);
  p.characters[0].background.duties=[];
  assert.equal(who().values[1],12);
  p.characters[0].background.duties=['女湯の断湯'];
  n.analysis.views=[{name:'澪',mode:'auto',pins:[null,3,null,null,null,null,null,null,null]}];
  assert.equal(who().values[1],3);
  assert.equal(who().estimate[1],37);
  const a=enter('@人物 澪、管理人\n管理人が澪を殴った。');
  const b=enter('@人物 澪、管理人\n管理人が澪を殴った。',undefined,
    [{...A.person('管理人'),background:K.background('','管理人が澪を攻撃した','')}]);
  assert.ok(b.changes[1].values[1]>a.changes[1].values[1]);
});
test('記憶に基づく分岐は手動、探索、経路生成で一致し、繰り返しで過去に遡らない',()=>{
  const ch={nodes:P.parse(':: a 条件 再訪\n-> c | 覚えている | 認識_甲_手紙 == 1\n-> b\n\n:: b 行動 開封\n@記憶 信念 | 甲 | 手紙 | 成立\n-> a\n\n:: c 結末 帰宅')};
  const gen=P.generate(ch,'',1);
  assert.deepEqual(gen.frames.map(f=>f.current.id),['a','b','a','c']);
  assert.equal(gen.frames[0].vars.認識_甲_手紙,undefined);
  assert.equal(gen.frames[2].vars.認識_甲_手紙,1);
  assert.deepEqual(P.pathsTo(ch,'c').routes[0].map(f=>f.memory),gen.frames.map(f=>f.memory));
  const f=P.enter(ch,'a',{},0,{memory:gen.frames[1].memory});
  assert.equal(f.options[0].to,'c');
});
test('手順・JSON往復、背景と命令の誤記、特殊名と縦棒を扱う',()=>{
  const [p]=examples();
  const text=':: a 結末 例\n@記憶 世界 | 鍵\\|青 | 成立\n@記憶 確認 | __proto__ | 鍵\\|青\n@反応 鍵\\|青';
  const nodes=P.parse(text);assert.deepEqual(P.parse(P.script(nodes)),nodes);
  const f=P.enter({nodes},'a',{},1);
  assert.equal(f.memory.byName.__proto__['鍵|青'].sign,1);
  assert.ok(P.allowed(K.variable('認識','鍵|青','__proto__')+' == 1',f.vars));
  assert.ok(!JSON.stringify(f.vars).includes('sourceTurn'));
  P.validate(JSON.parse(JSON.stringify(p)));
  const b=K.background('担当','a、b','!鍵 | 開いていない\n雨 | 外');
  assert.deepEqual(K.background(b.role,b.duties.join('、'),K.priorText(b)),b);
  assert.throws(()=>K.background('','','雨\n雨'));
  for(const row of ['伝達 | 澪 | 澪 | 鍵','世界 | 鍵 | 多分','推論 | 澪 | 鍵 | 鍵','なし\n@記憶 想起 | 澪 | 鍵','constructor | 澪 | 鍵']){
    assert.throws(()=>P.parse(':: a 結末 例\n@記憶 '+row));
  }
  p.characters[0].background.prior[0].sign=2;
  assert.throws(()=>P.validate(p));
});
test('仮説を伝えられても、自分で確認した内容を仮説で置き換えない',()=>{
  const f=enter('@記憶 世界 | 犯人 | 不成立\n@記憶 確認 | 甲 | 犯人\n@記憶 信念 | 乙 | 手袋 | 成立\n@記憶 推論 | 乙 | 犯人 | 手袋\n@記憶 伝達 | 乙 | 甲 | 犯人');
  assert.match(f.memory.warnings[0],/直接確認済み/);
  assert.ok(P.allowed('認識_甲_犯人 == -1 && 仮説_甲_犯人 == 0 && 仮説_乙_犯人 == 1',f.vars));
});
