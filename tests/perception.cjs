'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const D=require('../src/perception'),A=require('../src/affect'),AI=require('../src/emotion'),P=require('../src/engine');
const names=['管理人','澪','巨人','史郎'];
const people=names.map(A.person);
const read=(body,opt)=>D.analyze(body,names,opt);
const actor=(r,name)=>r.people.find(p=>p.name===name);
const roles=r=>r.facts.map(e=>[e.actor,e.kind,e.target]);
const make=body=>Object.assign(P.node('a','浴場','結末'),{body,cast:names.join('、')});
const sample=name=>structuredClone(vm.runInNewContext(fs.readFileSync(require.resolve('../src/example'),'utf8')+'\n'+name+'()',{Plot:P}));

test('主語と対象、受け身、敬称、同名の接頭辞を区別する',()=>{
  const original=read('管理人が澪を殴った。'),opposite=read('澪が管理人を殴った。');
  assert.deepEqual(roles(original),[['管理人','hit','澪']]);
  assert.deepEqual(roles(opposite),[['澪','hit','管理人']]);
  assert.deepEqual(roles(read('澪は管理人さんに殴られた。')),roles(original));
  assert.deepEqual(roles(D.analyze('澪子が澪を助けた。',['澪','澪子'])),[['澪子','rescue','澪']]);
  assert.deepEqual(actor(original,'澪').values,actor(opposite,'管理人').values);
  assert.ok(actor(original,'管理人').values[0]<actor(original,'澪').values[0]);
});
test('否定、仮定、未遂、無関係な文を成立した暴行として扱わない',()=>{
  for(const body of ['管理人は澪を殴らなかった。','管理人が澪を殴っていない。','管理人は澪を殴らずに帰った。','管理人が澪を殴るふりをした。',
    'もし管理人が澪を殴ったらどうする？','澪が死んだらどうしよう。','管理人は拳を握った。','巨人が湯船の底を蹴った。','廊下に時計が掛かっている。','']){
    const n=make(body),r=A.visit(n,people);
    assert.equal(r.reading.facts.length,0,body);
    assert.ok(r.changes.every(c=>!c.aware),body);
  }
  assert.deepEqual(roles(read('巨人が澪を襲おうとした。')),[['巨人','threat','澪']]);
});
test('入れ子の節では殴られた人物と狙われた人物が異なる',()=>{
  const r=read('管理人が澪を殴ろうとした男を殴った。');
  assert.deepEqual(roles(r),[['男','threat','澪'],['管理人','hit','男']]);
  assert.equal(r.inferred[0].kind,'guard');
  assert.equal(actor(r,'澪').values[6],0,'推測した動機は得点に含めない');
  assert.deepEqual(roles(read('巨人に襲われた澪を管理人が助けた。')),[['巨人','hit','澪'],['管理人','rescue','澪']]);
});
test('かばって負傷した人物と助けられた人物の９項目を別々に計算',()=>{
  const r=read('巨人が澪に向かって拳を振り下ろした。管理人は澪をかばって直撃を受け、地面に倒れた。');
  assert.deepEqual(roles(r),[['巨人','hit','澪'],['管理人','guard','澪'],['管理人','injury','']]);
  assert.ok(actor(r,'管理人').values[0]>=90);
  assert.ok(actor(r,'澪').values[1]>80);
  assert.equal(actor(r,'澪').values[6],98);
  assert.equal(actor(r,'巨人').values[6],0);
  assert.deepEqual(roles(read('管理人が澪を殴り、澪は転倒した。')),[['管理人','hit','澪'],['澪','injury','']]);
  assert.deepEqual(roles(read('管理人は澪をかばい、巨人の拳を胸に受けた。')),[['管理人','guard','澪'],['管理人','injury','']]);
});
test('夢・伝聞・嘘・発言を事実にせず、聞いた人だけが反応する',()=>{
  for(const [phrase,state] of [['殴ったという嘘を聞いた','lie'],['殴ったと聞いた','report'],['殴る夢を見た','dream'],['殴ったと思い込んだ','belief']]){
    const r=read('史郎は管理人が澪を'+phrase+'。');
    assert.deepEqual(r.facts,[]);assert.equal(r.reports[0].state,state);
    assert.deepEqual(r.people.filter(p=>p.aware).map(p=>p.name),['史郎']);
  }
  const told=read('史郎は澪に管理人が死んだと嘘をついた。');
  assert.deepEqual(told.people.filter(p=>p.aware).map(p=>p.name),['澪']);
  assert.equal(told.facts.length,0);
  const unknown=read('管理人が澪を殴ったという嘘を聞いた。');
  assert.equal(unknown.people.filter(p=>p.aware).length,0);
  assert.match(unknown.notices[0],/不明/);
  assert.deepEqual(read('管理人が澪を殴る夢を見た。').facts,[]);
  assert.equal(read('史郎「巨人が澪を殴った」').facts.length,0);
});
test('誤認した人に真相を渡さない。未認知の出来事と目撃した出来事を分ける',()=>{
  const r=read('巨人が澪を殴った。澪は管理人に殴られたと思い込んだ。');
  assert.deepEqual(roles(r),[['巨人','hit','澪']]);
  assert.deepEqual(actor(r,'澪').seen.map(e=>e.actor),['管理人']);
  assert.deepEqual(actor(r,'史郎').seen.map(e=>e.actor),['巨人']);
  const apparent=read('澪には管理人が巨人を殴ったように見えた。');
  assert.deepEqual(apparent.facts,[]);
  assert.deepEqual(apparent.people.filter(x=>x.aware).map(p=>p.name),['澪']);
  const quiet=read('巨人は澪に知られずに管理人を殴った。');
  assert.equal(actor(quiet,'澪').aware,false);
  assert.equal(actor(quiet,'管理人').aware,true);
  const mixed=read('史郎は巨人が澪を襲ったことを知らなかった。管理人が澪を助けた。');
  assert.deepEqual(actor(mixed,'史郎').seen.map(e=>e.kind),['rescue']);
  assert.equal(actor(read('巨人が澪を殴った。史郎は気づかなかった。'),'史郎').aware,false);
  assert.equal(actor(read('巨人が管理人を殴った。澪だけが目撃した。'),'史郎').aware,false);
});
test('未指定の場合は、本文に登場する登録済みの当事者を抽出。噂に出た人を連れてこない',()=>{
  const n={...make('史郎は管理人が澪を殴ったという噂を聞いた。'),cast:''};
  assert.deepEqual(A.analyze(n,people).people.map(p=>p.name),['史郎']);
  n.body='巨人が澪を襲った。';
  assert.deepEqual(A.analyze(n,people).people.map(p=>p.name),['澪','巨人']);
  n.cast='澪';assert.deepEqual(A.analyze(n,people).people.map(p=>p.name),['澪']);
  assert.deepEqual(P.inspect({nodes:[n]},people),[]);
});
test('９項目すべてに反応する。強弱と親しさを反映し値は 0〜100',()=>{
  const rows=[['巨人が澪を殴った。',0],['巨人が管理人を殴った。',1],['管理人が澪を裏切った。',2],
    ['澪は財布を失った。',3],['澪は無事だった。',4],['澪は試験に合格した。',5],
    ['管理人が澪を助けた。',6],['澪のせいで管理人が怪我をした。',7],['親友の管理人が澪を助けた。',8]];
  for(const [body,i] of rows){
    const r=read(body);assert.ok(actor(r,'澪').values[i]>=50,body);
    for(const p of r.people){
      assert.equal(p.values.length,9);
      assert.ok(p.values.every(x=>Number.isInteger(x)&&x>=0&&x<=100));
    }
  }
  const danger=s=>actor(read(s),'澪').values[0];
  assert.ok(danger('澪が軽く殴られた。')<danger('澪が激しく殴られた。'));
  assert.ok(danger('澪が負傷した。澪は回復した。')<danger('澪が負傷した。'));
});
test('訂正、誤認、非認知、項目固定を本文更新時にも維持。解除後に再計算',()=>{
  const n=make('巨人が澪を襲った。');
  const before=A.initial(people);before.澪[0]=73;
  n.analysis={enabled:true,fact:'管理人が澪を助けた。',views:[
    {name:'史郎',mode:'belief',text:'管理人が澪を殴った。'},
    {name:'管理人',mode:'truth',pins:[12,null,null,null,null,null,null,null,77]},
    {name:'澪',mode:'off'}]};
  const r=A.visit(n,people,before);
  assert.deepEqual(roles(r.reading),[['管理人','rescue','澪']]);
  assert.equal(actor(r.reading,'史郎').seen[0].kind,'hit');
  assert.deepEqual(r.moods.澪,before.澪);assert.equal(actor(r.reading,'管理人').values[0],12);
  const original=actor(r.reading,'管理人').values[5];
  n.body='巨人が管理人を殴った。';delete n.analysis.fact;
  const result=A.visit(n,people,before);
  const me=actor(result.reading,'管理人');
  assert.equal(me.values[0],12);assert.equal(me.values[8],77);assert.notEqual(me.values[5],original);
  assert.deepEqual(result.moods.管理人,AI.step(people[0].traits,me.values,before.管理人));
  n.analysis.views[1].pins[0]=null;
  assert.ok(actor(A.analyze(n,people),'管理人').values[0]>80);
});
test('本文解析と手入力を切り替え、JSON・手順を往復。補正や旧データを壊さない',()=>{
  const p=sample('example'),n=p.chapters[2].nodes[0];
  const legacy=A.visit(n,p.characters);
  n.analysis={enabled:true,fact:'管理人が澪を助けた。',views:[
    {name:'澪',mode:'belief',text:'巨人が管理人を殴った。|謎',pins:[0,null,null,null,74,0,0,0,99]},
    {name:'管理人',mode:'auto',pins:[null,66,null,null,null,null,null,null,null]}]};
  assert.notDeepEqual(A.visit(n,p.characters).moods,legacy.moods);
  const ch=p.chapters[2];assert.deepEqual(P.parse(P.script(ch.nodes)),ch.nodes);
  assert.deepEqual(P.validate(JSON.parse(JSON.stringify(p))),p);
  n.analysis.enabled=false;assert.deepEqual(A.visit(n,p.characters).moods,legacy.moods);
  assert.deepEqual(P.parse(P.script(ch.nodes)),ch.nodes);
  n.analysis.views[0].pins[0]=101;assert.throws(()=>P.validate(p));
  assert.throws(()=>P.parse(':: a 行動 例\n@解析 自動\n@認識 澪 | 本文から推定 | | 1,2'),/3行目/);
  assert.throws(()=>P.parse(':: a 会話 例\n@解析 自動\n@認識 澪 | 知らない\n@認識 澪 | 事実を知る'),/4行目/);
});
test('すれ違いの合流後の感情条件を、手動経路と生成の両方で評価する',()=>{
  const p=sample('example'),ch=sample('perceptionExample');
  const {routes}=P.pathsTo(ch,'n5','',p.characters);
  assert.deepEqual(routes.map(r=>r.at(-1).vars.感情_史郎_心配),[13,32]);
  assert.deepEqual(P.pathsTo(ch,"n5").routes.map(r=>r.at(-1).vars.感情_史郎_心配),[10,24]);
  const endpoint=ch.nodes.at(-1);endpoint.kind='条件';
  endpoint.exits=[P.edge('b','','感情_史郎_心配 >= 20'),P.edge('c')];
  ch.nodes.push(P.node('b','疑う','結末'),P.node('c','落ち着く','結末'));
  for(const [seed,dest] of [[1,'c'],[100,'b']]){
    const g=P.generate(ch,'',seed,200,p.characters);
    assert.equal(g.frames.at(-1).current.id,dest);
    assert.deepEqual(P.pathsTo(ch,dest,'',p.characters).routes[0].at(-1).moods,g.frames.at(-1).moods);
  }
});
