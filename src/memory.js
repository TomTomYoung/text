'use strict';
// One state per visit. A scene can change the world without informing anybody.
// Facts, testimony and conjectures have separate origins, even if their wording matches.
const Knowledge=(()=>{
  const perception=typeof module==='undefined'?Perception:require('./perception.js');
  const dict=base=>Object.assign(Object.create(null),base);
  const line=x=>typeof x==='string'&&!/[\r\n]/.test(x);
  const subject=x=>line(x)&&!!x&&x.trim()===x;
  const person=x=>subject(x)&&!/[、,，／/\s]/u.test(x);
  const topic=x=>subject(x)&&!/[、,，]/u.test(x);
  const split=text=>text.split(/[、,，]/u).map(v=>v.trim()).filter(Boolean);
  const identifier=text=>text.replace(/[^\p{L}\p{N}]/gu,c=>'_'+c.codePointAt(0).toString(16)+'_');
  const variable=(prefix,key,name)=>prefix+'_'+(name?identifier(name)+'_':'')+identifier(key);
  const fields={
    '世界':['key','sign'],'確認':['who','key'],'伝達':['from','who','key'],
    '信念':['who','key','sign'],'推論':['who','key','needs'],'想起':['who','key'],'忘却':['who','key']
  };
  const help={
    '世界':'物語の事実を設定します。この時点では誰にも伝わりません。',
    '確認':'本人がその時点の事実を直接確認します。',
    '伝達':'伝える人がその時点で信じている内容を、相手が受け取ります。',
    '信念':'事実に関係なく、本人が信じた内容を指定します。誤解にも使えます。',
    '推論':'本人がすべての前提を肯定しているときだけ、仮説を立てます。',
    '想起':'以前に知った内容を思い出します。記憶がなければ成立しません。',
    '忘却':'本人がこの情報を忘れます。世界の状態と他人の記憶は残ります。'
  };
  function validOp(op){
    return op&&typeof op.kind==='string'&&Object.hasOwn(fields,op.kind)&&fields[op.kind].every(f=>
      f==='key'?topic(op.key):f==='sign'?[1,-1].includes(op.sign):f==='needs'?
      Array.isArray(op.needs)&&op.needs.length>0&&op.needs.every(topic)&&!op.needs.includes(op.key):
      person(op[f]))&&(!fields[op.kind].includes('from')||op.from!==op.who);
  }
  function validProfile(p){
    if(p.background===undefined)return true;
    const b=p.background;
    return b&&line(b.role)&&Array.isArray(b.duties)&&b.duties.every(topic)&&Array.isArray(b.prior)&&
      b.prior.every(r=>r&&topic(r.key)&&[1,-1].includes(r.sign)&&line(r.note))&&
      new Set(b.prior.map(r=>r.key)).size===b.prior.length;
  }
  function validNode(n){
    return (n.memory===undefined||Array.isArray(n.memory)&&n.memory.every(validOp))&&
      (n.reaction===undefined||topic(n.reaction));
  }
  function background(role,duties,text){
    const prior=[];
    for(const row of text.split(/\r?\n/)){
      if(!row.trim())continue;
      const [head,...rest]=row.trim().split('|');
      const sign=head.startsWith('!')?-1:1;
      const key=(sign<0?head.slice(1):head).trim();
      if(!topic(key))throw Error('過去の記憶は１行に１件、読点を使わずに入力してください。');
      if(prior.some(r=>r.key===key))throw Error('「'+key+'」の記憶が重複しています。');
      prior.push({key,sign,note:rest.join('|').trim()});
    }
    return {role:role.trim(),duties:split(duties),prior};
  }
  const priorText=b=>b.prior.map(r=>(r.sign===-1?'!':'')+r.key+(r.note?' | '+r.note:'')).join('\n');
  function parseOp(kind,args){
    if(!Object.hasOwn(fields,kind)||fields[kind].length!==args.length)
      throw Error('操作と項目数を確認してください。例　@記憶 伝達 | 管理人 | 澪 | 男湯の断湯');
    const op={kind};
    fields[kind].forEach((f,i)=>{
      const val=args[i].trim();
      op[f]=f==='sign'?(val==='成立'?1:val==='不成立'?-1:0):f==='needs'?split(val):val;
    });
    if(!validOp(op))throw Error('人物・情報名・成立状態を確認してください。自分への伝達と、自分自身を前提とする推論はできません。');
    return op;
  }
  const argsOf=op=>fields[op.kind].map(f=>f==='sign'?(op.sign===1?'成立':'不成立'):f==='needs'?op.needs.join('、'):op[f]);
  function read(node,l,parts,fail){
    const [kind,...args]=parts(l.slice(4));
    if(l.startsWith('@反応 ')){
      if(!topic(kind)||args.length||node.reaction)fail('反応のきっかけは１場面につき１件です');
      node.reaction=kind;
    }else if(kind==='なし'&&!args.length){
      if(node.memory)fail('「記憶 なし」と他の記録は併用できません');
      node.memory=[];
    }else{
      if(node.memory&&!node.memory.length)fail('「記憶 なし」と他の記録は併用できません');
      try{(node.memory??=[]).push(parseOp(kind,args));}catch(e){fail(e.message);}
    }
  }
  function write(n,escape){
    const out=[];
    if(n.memory){
      if(!n.memory.length)out.push('@記憶 なし');
      for(const op of n.memory)out.push('@記憶 '+[op.kind,...argsOf(op)].map(escape).join(' | '));
    }
    if(n.reaction)out.push('@反応 '+escape(n.reaction));
    return out;
  }
  function initial(people){
    const byName=dict();
    for(const p of people){
      const book=byName[p.name]=dict();
      for(const x of p.background?.prior||[])book[x.key]={...x,kind:'過去',who:p.name,turn:0,via:'物語開始前'};
    }
    return {world:dict(),byName,turn:0,log:[],warnings:[]};
  }
  const knows=(state,name,key)=>state.byName[name]?.[key];
  const stateOf=(m,who,key)=>who?knows(m,who,key):m.world[key];
  function topics(m){
    const all=new Set(Object.keys(m.world));
    for(const book of Object.values(m.byName))for(const key of Object.keys(book))all.add(key);
    return [...all];
  }
  function visit(n,people,previous,reading){
    const before=previous||initial(people);
    const world=dict(before.world),byName=dict(before.byName),turn=before.turn+1;
    const log=[],warnings=[],changedBooks=new Set();
    const result={world,byName,turn,log,warnings};
    const note=(who,key,sign,kind,via='',hypothesis=false,extra={})=>{
      if(who&&!changedBooks.has(who)){
        changedBooks.add(who);
        byName[who]=dict(byName[who]);
      }
      const book=who?byName[who]:world;
      const last=book[key];
      const changed=(last?.sign??0)!==sign||!!last?.hypothesis!==hypothesis;
      const row={who,key,sign,kind,via,hypothesis,turn,changed,old:last?.sign||0,...extra};
      log.push(row);
      if(!sign)delete book[key];
      else if(kind!=='想起'){
        // Repeating a rumor does not erase the source of a matching direct observation.
        if(!changed&&last?.kind==='確認'&&kind==='伝達')return;
        book[key]=row;
      }
    };
    if(n.memory===undefined&&reading){
      // Only actual events change the world. Quoted speech and alternate readings
      // are personal records. Unknown listeners are never filled from world state.
      for(const event of reading.facts)note('',perception.wording(event),1,'世界','本文');
      for(const p of reading.people)for(const e of p.seen){
        if(e.state==='dream')continue;
        const kind=e.state==='fact'?'確認':e.state==='belief'?'信念':'伝聞';
        note(p.name,perception.wording(e),1,kind,e.speaker||perception.states[e.state]);
      }
    }
    for(const op of n.memory||[]){
      const {who,key,kind,sign,from}=op;
      const last=who?knows(result,who,key):null;
      const lack=(name,k)=>name+' は「'+k+'」をまだ知りません。';
      switch(kind){
        case '世界':note('',key,sign,kind);break;
        case '確認':
          if(!world[key])warnings.push(who+' が確認する「'+key+'」の事実が未設定です。');
          else note(who,key,world[key].sign,kind,'本人が確認');
          break;
        case '信念':note(who,key,sign,kind,'本人の判断');break;
        case '伝達':{
          const src=knows(result,from,key);
          if(!src)warnings.push(lack(from,key)+who+' に伝えられません。');
          else if(src.hypothesis&&last?.kind==='確認')
            warnings.push(who+' は「'+key+'」を直接確認済みです。伝えられた仮説で上書きしません。');
          else note(who,key,src.sign,kind,from,!!src.hypothesis,{sourceTurn:src.turn});
          break;
        }
        case '推論':{
          const missing=op.needs.filter(k=>knows(result,who,k)?.sign!==1);
          if(missing.length)warnings.push(who+' が「'+key+'」を推論する前提が不足しています。必要な情報　'+missing.join('、'));
          else if(last?.kind==='確認')warnings.push(who+' は「'+key+'」を直接確認済みです。仮説で上書きしません。');
          else note(who,key,1,kind,op.needs.join('、'),true);
          break;
        }
        case '想起':
          if(!last)warnings.push(lack(who,key)+'思い出せません。');
          else note(who,key,last.sign,kind,last.note||last.via||last.kind,!!last.hypothesis,{sourceTurn:last.turn});
          break;
        case '忘却':
          if(!last)warnings.push(lack(who,key)+'忘れる記憶がありません。');
          else note(who,key,0,kind);
          break;
      }
    }
    return result;
  }
  function responds(n,m,who){
    return !n.reaction||m.log.some(e=>e.who===who&&e.key===n.reaction&&e.sign!==0&&(e.changed||e.kind==='想起'));
  }
  function expose(vars,m,prev){
    const write=(snapshot,clear)=>{
      for(const [key,v] of Object.entries(snapshot.world)){
        const k=variable('世界',key);
        if(clear)delete vars[k];else vars[k]=v.sign;
      }
      for(const [name,book] of Object.entries(snapshot.byName))for(const [key,v] of Object.entries(book)){
        const k=variable('認識',key,name),h=variable('仮説',key,name);
        if(clear){delete vars[k];delete vars[h];}
        else{vars[k]=v.sign;vars[h]=v.hypothesis?1:0;}
      }
    };
    if(prev)write(prev,true);
    write(m,false);
  }
  return {initial,visit,expose,responds,knows,stateOf,topics,variable,fields,help,parseOp,argsOf,validNode,validProfile,
    background,priorText,read,write};
})();
if(typeof module!=='undefined')module.exports=Knowledge;
