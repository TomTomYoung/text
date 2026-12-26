'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const P=require('../src/engine');
const p=vm.runInNewContext(fs.readFileSync(require.resolve('../src/example'),'utf8')+'\nexample()',{Plot:P});
test('全6話の構造と手順テキストの往復',()=>{
  P.validate(p);
  assert.equal(p.chapters.length,6);
  for(const ch of p.chapters){
    assert.deepEqual(P.inspect(ch),[]);
    assert.deepEqual(P.parse(P.script(ch.nodes)),ch.nodes);
    assert.equal(P.generate(ch,p.init,1234).error,'');
  }
});
test('本文の記号・メモ・改行、接続の縦棒を往復',()=>{
  const a=P.node('office','着信');
  a.body='@人物 誰？\n:: 見出し\n! これは台詞\n-> 移動\n\\末尾\n\n';
  a.memo='管理人\n澪\n';
  a.exits=[P.edge('door','A|B\\C','鍵 == 1 && 時刻 < 10')];
  const b=P.node('door','外','結末');b.body='次へ';
  const nodes=P.layout([a,b]);
  assert.deepEqual(P.parse(P.script(nodes)),nodes);
  assert.throws(()=>P.parse(':: a 会話 あ\n:: a 行動 い'),/2行目/);
  assert.throws(()=>P.parse(':: aa 会話 あ\n@未定義'),/2行目/);
});
test('数値、初期値、代入、条件、変数展開と入力エラー',()=>{
  const vars=P.apply('鍵 = 1\n時刻 += 12\n時刻 -= 2');
  assert.equal(P.allowed('時刻 > 9 && 時刻 >= 10 && 時刻 < 11 && 時刻 <= 10 && 鍵 != 0 && 未設定 == 0',vars),true);
  assert.equal(P.allowed('鍵 == 0',vars),false);
  assert.equal(P.interpolate('{{時刻}} 時　{{所持金}} 円',vars),'10 時　0 円');
  assert.equal(P.apply('時刻 += 1',vars).時刻,11);
  assert.equal(vars.時刻,10);
  assert.throws(()=>P.apply('鍵 = alert(1)'));
  assert.throws(()=>P.apply('a = 9007199254740992'));
  assert.throws(()=>P.allowed('鍵 == 2 && 誤り',vars));
  assert.equal(P.allowed('__proto__ == 0 && constructor == 0',{}),true);
});
test('西岸・東岸が合流し、次の話へ変数が渡る',()=>{
  for(const i of [0,1]){
    let vars=P.apply(p.init);
    for(const ch of p.chapters){
      let f=P.enter(ch,ch.nodes[0].id,vars,1234),path=[];
      while(true){
        path.push(f.current.id);assert.ok(path.length<20);
        if(f.current.kind==='結末')break;
        const e=f.options[i]||f.options[0];f=P.enter(ch,e.to,f.vars,f.seed);
      }
      if(ch===p.chapters[2]){
        assert.deepEqual(path,['n1','n2',i?'n4':'n3','n5']);assert.equal(f.vars.西岸,1-i);
      }
      if(ch===p.chapters[3])assert.deepEqual(path,['n1','n2','n3','n2','n4']);
      vars=f.vars;
      if(ch===p.chapters[5])assert.equal(f.current.id,'n3');
    }
    assert.equal(vars.巨人加入,1);
  }
  assert.equal(P.generate(p.chapters[5],p.init,1).frames.at(-1).current.id,'n4');
});
test('重み付き抽選は再現でき、両方の経路が発生する',()=>{
  const ch=p.chapters[1];
  assert.equal(P.enter(ch,'n2',{},1).options[0].to,'n4');
  assert.equal(P.enter(ch,'n2',{},1234).options[0].to,'n5');
  const a=P.generate(ch,p.init,1);
  assert.deepEqual(a,P.generate(ch,p.init,1));
  const options=new Set(Array.from({length:150},(_,i)=>P.generate(ch,p.init,i*29).frames.map(f=>f.current.id).join('/')));
  assert.equal(options.size,3);
});
test('閉路で自動生成を停止し、不正な行き先・孤立・不正な重みを検出',()=>{
  const c={nodes:P.parse(':: a 会話 循環\n-> a')};
  assert.match(P.generate(c,'',1,5).error,/5 場面/);
  const broken=P.parse(':: a 抽選 候補\n-> b | 行く | | 0\n\n:: c 結末 孤立');
  assert.equal(P.inspect({nodes:broken}).length,3);
  const copy=structuredClone(p);copy.chapters[0].nodes[0].x='10px';
  assert.throws(()=>P.validate(copy));
});
