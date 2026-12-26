'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const AI=require('../src/emotion'),A=require('../src/affect'),P=require('../src/engine');
const sample=()=>structuredClone(vm.runInNewContext(fs.readFileSync(require.resolve('../src/example'),'utf8')+'\nexample()',{Plot:P}));
const ids=path=>path.map(f=>f.current.id);

test('性格・本人の視点・事象をモデルに渡す。非登場、知らない人、事象なしの値は維持',()=>{
  const cast=['澪','管理人','史郎','巨人','旅人'].map(A.person);
  cast.forEach(c=>{c.initial[0]=20;});
  cast[0].traits[0]=100;cast[4].traits[0]=0;
  const n=P.parse(':: a 結末 逃げろ\n@人物 澪、管理人、史郎、旅人、澪\n'+
    '@事象 怪物が現れた | 95,0,0,0,0,0,0,0,0\n'+
    '@視点 史郎 | 知らない\n@視点 管理人 | 知る | 5,100,0,0,0,0,0,0,80')[0];
  const start=A.initial(cast);
  const {moods,changes}=A.visit(n,cast,start);
  assert.equal(AI.bytes,792);
  assert.equal(changes.length,4);
  assert.deepEqual(moods.澪,AI.step(cast[0].traits,n.incident.values,start.澪));
  assert.deepEqual(moods.管理人,AI.step(cast[1].traits,n.incident.views[1].values,start.管理人));
  assert.ok(moods.澪[0]>moods.旅人[0]);
  assert.deepEqual(moods.史郎,start.史郎);
  assert.deepEqual(moods.巨人,start.巨人);
  assert.deepEqual(start,A.initial(cast));
  assert.deepEqual(A.visit({...n,incident:undefined},cast,moods).moods,moods);
  const calm=A.visit({...n,incident:{title:'休憩',values:Array(9).fill(0),views:[]}},cast,moods).moods;
  assert.ok(calm.澪[0]>0 && calm.澪[0]<moods.澪[0]);
  assert.deepEqual(calm.巨人,moods.巨人);
});
test('第３話の合流後も別の状態。巻き戻して別の接続を辿っても混ざらない',()=>{
  const p=sample(),ch=p.chapters[2],people=p.characters;
  const snapshot=JSON.stringify(p);
  const {routes,errors,truncated}=P.pathsTo(ch,'n5',p.init,people);
  assert.deepEqual(errors,[]);assert.equal(truncated,false);
  assert.deepEqual(routes.map(ids),[['n1','n2','n3','n5'],['n1','n2','n4','n5']]);
  assert.deepEqual(routes.map(path=>path.at(-1).vars.感情_管理人_恐怖),[20,8]);
  const next=(f,i=0)=>P.enter(ch,f.options[i].to,f.vars,f.seed,{people,before:f.moods});
  const choice=next(P.enter(ch,'n1',P.apply(p.init),123,{people}));
  const west=next(next(choice,0)),east=next(next(choice,1));
  assert.deepEqual(west.moods,routes[0].at(-1).moods);
  assert.deepEqual(east.moods,routes[1].at(-1).moods);
  assert.deepEqual(next(next(choice,0)).moods,west.moods);
  assert.equal(JSON.stringify(p),snapshot);
});
test('同じ合流点でも感情条件で次の行動が変わる。自動生成、比較、本文展開は同じ判定',()=>{
  const {chapters,init,characters}=sample(),ch=chapters[2];
  const end=ch.nodes.at(-1);end.kind='条件';
  end.exits=[P.edge('hide','隠れる','感情_管理人_恐怖 >= 15'),P.edge('run','駆け寄る')];
  ch.nodes.push(P.node('hide','隠れる','結末'),P.node('run','駆け寄る','結末'));
  for(const [target,mid,seed,fear] of [['hide','n3',1,'20'],['run','n4',100,'8']]){
    const {routes}=P.pathsTo(ch,target,init,characters);
    assert.equal(routes.length,1);
    assert.deepEqual(ids(routes[0]),['n1','n2',mid,'n5',target]);
    const {frames,error}=P.generate(ch,init,seed,200,characters);
    assert.equal(error,'');
    assert.deepEqual(ids(frames),ids(routes[0]));
    assert.deepEqual(frames.at(-1).moods,routes[0].at(-1).moods);
    assert.equal(P.interpolate('{{感情_管理人_恐怖}}',frames.at(-1).vars),fear);
  }
});
test('次の話にも引き継ぎ、同一ノード再訪時も毎回計算する',()=>{
  const {chapters,init,characters:people}=sample(),ch=chapters[3];
  const prev=P.pathsTo(chapters[2],'n5',init,people).routes[0].at(-1);
  const first=P.enter(ch,'n1',prev.vars,prev.seed,{people,before:prev.moods});
  assert.deepEqual(first.moods.澪,prev.moods.澪);
  assert.notDeepEqual(first.moods.澪,P.enter(ch,'n1',{},0,{people}).moods.澪);
  assert.equal(first.changes.find(c=>c.name==='澪').aware,false);
  const {frames}=P.generate(ch,init,0,200,people);
  assert.deepEqual(ids(frames),['n1','n2','n3','n2','n4']);
  assert.notDeepEqual(frames[1].moods.管理人,frames[3].moods.管理人);
  assert.deepEqual(P.pathsTo(ch,'n2',init,people).routes.map(p=>p.at(-1).moods),
    [frames[1].moods,frames[3].moods]);
});
test('抽選の候補を比較。循環は上限を明示。不正な重みは実行前に止める',()=>{
  const ch={nodes:P.parse(':: a 抽選 物音\n-> b | 進む | | 1\n-> a | 戻る | | 2\n\n:: b 結末 終点')};
  const {routes,truncated}=P.pathsTo(ch,'b');
  assert.equal(routes.length,3);assert.equal(truncated,true);
  ch.nodes[0].exits[0].weight='0';
  assert.match(P.pathsTo(ch,'b').errors[0],/重み/);
});
test('旧形式、視点を含む手順、JSONの復元と不正なデータの検出',()=>{
  const p=sample();
  delete p.characters;
  for(const ch of p.chapters)for(const n of ch.nodes)delete n.incident;
  assert.ok(P.validate(p));
  assert.equal(P.generate(p.chapters[2],p.init,1).error,'');
  const nodes=P.parse(':: a 結末 目撃\n@人物 甲、乙\n@事象 朝\\|夜 | 100,10,0,0,0,0,0,0,0\n@視点 甲 | 知らない');
  assert.equal(nodes[0].incident.title,'朝|夜');
  assert.deepEqual(P.parse(P.script(nodes)),nodes);
  assert.ok(A.visit(nodes[0]).moods.乙[0]>0);
  const bad=sample();
  bad.characters[0].initial[0]=110;
  assert.throws(()=>P.validate(bad));
  bad.characters=[];
  bad.chapters[0].nodes[0].incident.views[0].values.pop();
  assert.throws(()=>P.validate(bad));
  for(const s of ['@視点 澪 | 知る','@事象 襲撃 | 101,0,0,0,0,0,0,0,0','@事象 襲撃 | 1,2']){
    assert.throws(()=>P.parse(':: a 行動 場面\n'+s),/2行目/);
  }
  nodes[0].cast='';
  assert.equal(P.inspect({nodes}).filter(i=>i.tab==='feeling').length,2);
});
