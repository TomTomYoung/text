'use strict';
// One immutable snapshot per visit, including visits to the same node in a loop.
const Affect = (() => {
  const model = typeof module==='undefined' ? EmotionAI : require('./emotion.js');
  const reader = typeof module==='undefined' ? Perception : require('./perception.js');
  const knowledge = typeof module==='undefined' ? Knowledge : require('./memory.js');
  const {traits,events,feelings} = model;
  const zeros = () => Array(feelings.length).fill(0);
  const person = name => ({name,traits:Array(traits.length).fill(50),initial:zeros()});
  const cast = node => [...new Set(node.cast.split(/[、,，／/\s]+/u).filter(Boolean))];
  const validName = name => typeof name==='string' && !!name && !/[、,，／/\s]/u.test(name);
  const valid = (v,size) => Array.isArray(v) && v.length===size &&
    v.every(x=>Number.isFinite(x) && x>=0 && x<=100);
  const roster = project => [...new Set([
    ...(project.characters||[]).map(p=>p.name),...project.chapters.flatMap(c=>c.nodes.flatMap(n=>[
      ...cast(n),...(n.memory||[]).flatMap(op=>[op.from,op.who].filter(x=>validName(x)))
    ]))
  ])];
  const identity = (people,name) => people.find(p=>p.name===name) || person(name);
  const unique = list => new Set(list.map(v=>v.name)).size===list.length;
  const validPeople = people => Array.isArray(people) &&
    people.every(p=>p && validName(p.name) && valid(p.traits,6) && valid(p.initial,8) && knowledge.validProfile(p)) && unique(people);
  const validEvent = e => e && typeof e.title==='string' && !/[\r\n]/.test(e.title) &&
    valid(e.values,9) && Array.isArray(e.views) && e.views.every(v=>v && validName(v.name) &&
      typeof v.aware==='boolean' && (v.values===undefined || valid(v.values,9))) && unique(e.views);
  const variable = (name,k) => '感情_'+name.replace(/[^\p{L}\p{N}]/gu,
    c=>'_'+c.codePointAt(0).toString(16)+'_')+'_'+k;

  function initial(people) {
    const out=Object.create(null);
    for(const p of people) out[p.name]=p.initial.slice();
    return out;
  }

  const cache=new WeakMap();
  function analyze(node,people=[]){
    const known=people.map(p=>p.name);
    const key=JSON.stringify([node.body,node.cast,node.analysis,node.reaction,!!node.memory,known,people.map(p=>p.background?.duties)]);
    const previous=cache.get(node);
    if(previous?.key===key)return previous.data;
    const data=reader.analyze(node.body,cast(node),node.analysis,known);
    // An explicitly assigned responsibility changes appraisal, never access to facts.
    for(const v of data.people){
      const duties=identity(people,v.name).background?.duties;
      if(!duties?.length)continue;
      const match=node.reaction?duties.includes(node.reaction)&&node.reaction:
        !node.memory&&v.seen.map(reader.wording).find(key=>duties.includes(key));
      if(!match)continue;
      const pins=reader.view(node.analysis,v.name)?.pins;
      const delta=[];
      for(const [i,amount] of [[1,25],[3,5]]){
        if(!v.estimate[i])continue;
        const increment=Math.min(100-v.estimate[i],amount);
        v.estimate[i]+=increment;
        if(pins?.[i]!=null||!increment)continue;
        v.values[i]=v.estimate[i];
        delta.push(events[i]+'＋'+increment);
      }
      if(delta.length){
        v.duty=match;
        v.adjustment=delta.join('、');
        v.reason+='・担当';
      }
    }
    cache.set(node,{key,data});
    return data;
  }
  function visit(node,people=[],before=initial(people),memory){
    const moods=Object.assign(Object.create(null),before);
    const e=node.incident;
    const changes=[];
    const reading=node.analysis?.enabled?analyze(node,people):null;
    if(reading)for(const v of reading.people){
      const {name,values,hidden}=v;
      const aware=v.aware&&(!memory||knowledge.responds(node,memory,name));
      const reason=v.aware&&!aware?'新しい情報なし':v.reason;
      const p=identity(people,name);
      const prev=moods[name]||p.initial;
      const next=aware?model.step(p.traits,values,prev):prev;
      moods[name]=next;
      changes.push({name,prev,next,aware,personal:true,automatic:true,reason,values,hidden});
    }
    else if(e) for(const name of cast(node)){
      const p=identity(people,name);
      const view=e.views.find(v=>v.name===name);
      const prev=moods[name] || p.initial;
      const aware=view?.aware!==false&&(!memory||knowledge.responds(node,memory,name));
      const reason=view?.aware!==false&&!aware?'新しい情報なし':'';
      const next=aware?model.step(p.traits,view?.values||e.values,prev):prev;
      moods[name]=next;
      changes.push({name,prev,next,aware,personal:!!view?.values,...(reason?{reason}:{})});
    }
    return {moods,changes,reading};
  }

  // Store rounded values for the existing integer expression language only.
  function expose(vars,moods){
    for(const [name,a] of Object.entries(moods)){
      feelings.forEach((k,i)=>{vars[variable(name,k)]=Math.round(a[i]);});
    }
  }

  function write(incident,escape){
    if(!incident)return [];
    const out=['@事象 '+escape(incident.title)+' | '+incident.values.join(',')];
    for(const v of incident.views)out.push('@視点 '+escape(v.name)+' | '+(v.aware?'知る':'知らない')+
      (v.values?' | '+v.values.join(','):''));
    return out;
  }
  function read(node,line,fields,fail){
    const [name,arg,data,extra]=fields(line.slice(4));
    function vector(text){
      const values=(text||'').split(/[,，、]/).map(x=>x.trim()?Number(x):NaN);
      if(!valid(values,9))fail('事象には 0〜100 の数値を９個、カンマで区切ってください');
      return values;
    }
    if(line.startsWith('@事象 ')){
      if(node.incident || data!==undefined)fail('１場面に１つ、@事象 場面名 | 数値９個 の形で書きます');
      node.incident={title:name,values:vector(arg),views:[]};
    }else{
      if(!node.incident)fail('@視点 より先に @事象 を書いてください');
      if(!validName(name) || !['知る','知らない'].includes(arg) || extra!==undefined)
        fail('@視点 人物名 | 知る または 知らない | 個別の数値９個（省略可）');
      if(node.incident.views.some(v=>v.name===name))fail(name+' の視点が重複しています');
      const v={name,aware:arg==='知る'};
      if(data!==undefined)v.values=vector(data);
      node.incident.views.push(v);
    }
  }
  return {analyze,reader,knowledge,traits,events,feelings,cast,person,roster,identity,validName,validPeople,validEvent,variable,
    initial,visit,expose,read,write,zeros};
})();
if(typeof module!=='undefined')module.exports=Affect;
