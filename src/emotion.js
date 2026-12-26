'use strict';
// Input and output strengths are 0..100. This is a fiction-writing model.
const EmotionAI = (() => {
  const traits = ['警戒心','反発心','共感性','楽観性','責任感','引きずりやすさ'];
  const events = ['自分の危険','他者の危険','理不尽さ','喪失','危険の解消','目標の達成','受けた助け','自分の落ち度','相手との親しさ'];
  const feelings = ['恐怖','怒り','心配','悲しみ','安堵','喜び','感謝','罪悪感'];
  const encoded = 'Sp0cPCRc9DtSurs7F78ZOzEA/wAVIPkAASsAAABCPiUBHP8H/gAA+gEAAAAFAgAAAQU+AP8AAgCmAQAC/wAAAAUM8w4ZDzX+CAcMMSX+FRj7FQESQgD+AQcADQEi/QI88wAA6e7nJhAA8kD8ABwDBgM5/0EEBQAAAQQAAAD/BwUABAAB//8AAAb5JfnkKfH40wX//A777f8JIf705AUfJZkAAP8KDP4BATYKAABYAB8PDAAA/0L/Fv8WBhsk2v4A++YARAYB7wUAQwD9AP8QAP0AAABZJQ8AAU48AAAC+OlaGwAk9wABAf4LQA3sIv//wxMAADoB9BQANQNPAAAAAQ//AAIVCP/pANMB5wHDRdwABhENAEIzRwQBFQAW9AHI6foEAA7/Ew8E6D3nAQAAAQUAAP/z7GEAABABAQD+HvMA+wH5tAQAAgDMAEX/AP8AAAMAAQABAQAAAAAAAQEAAf0A8wAL/R7/CP4AKhQBAwYABgEFJv/+/xUAAQEICwABAAkAAQHUEwoACAAE/xcEWgAAAQH6AQAA/vnTAAEAAAMQAQD+AAECAQYBAgIACQAB/wcA4AL9CwMA/f8DAA5DAwAAGQH4CgAC8PwA/9YB/vgAB/3x/wABAgkAAQD/CAD9/w0BAQH8AAsBBAEB/4H//wIBzgHgIQHu1gEBAAAA8PIAI9X5AQECAgcA/wABBbsAAP8A/wD+/wIA/gABpAABBADjAdf/AQEA//8BAAEA//8BAQEAAP8CAgfTvMYiB/YIWR2rtLrGCxj6/LM3Atyfgc0ABAAJAQAC/wAAAv8AAKD+Af/T/kwCAP7/AAEBAAFZ9yoO8wg85v/6DN/gBOPh/fcAAP8BAloA/f8A/PGvAQAE/P/a/KP9/xIl+v/f9hAEAG4AAf4AAgABAGALA/8DAgEA/3H/BgIBaQABAA0A//8Z8PcCKAgV/QvRChHIKPsCAb4AAP4AAAAN/igB/8MJ/fsA/wT/WgEA9Qb1Thzs/wABAPz+/QDEAAAAAQA1AAABAv2B/xMA/vqb/wT/DwD//P3oCfMXfxwE';
  const bytes = Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const header = new DataView(bytes.buffer);
  const q = new Int8Array(bytes.buffer,16);
  const scale = Array.from({length:4},(_,i)=>header.getFloat32(4*i,true));
  function inputs(src,names) {
    return names.map((key,i)=>{
      const v=(Array.isArray(src)||ArrayBuffer.isView(src))?src[i]:src?.[key];
      if(!Number.isFinite(v)||v<0||v>100)throw RangeError(key+' は 0〜100 の数値を指定してください');
      return v/100;
    });
  }
  function layer(x,size,offset,idx,relu) {
    const out=Array(size), bias=offset+x.length*size;
    for(let j=0;j<size;j++){
      let dot=0;
      for(let k=0;k<x.length;k++) dot+=x[k]*q[offset+k*size+j];
      const y=dot*scale[idx]+q[bias+j]*scale[idx+1];
      out[j]=relu?Math.max(0,y):y;
    }
    return out;
  }
  function step(person,event,before=Array(8).fill(0),aware=true) {
    const p=inputs(person,traits),e=inputs(event,events),h=inputs(before,feelings);
    if(!aware)return h.map(v=>v*100);
    const keep=.18+.72*p[5];
    let delta=Array(8).fill(0);
    if(e.slice(0,8).some(v=>v>0)) {
      const z=layer(p.concat(e,h),24,0,0,true);
      delta=layer(z,8,576,2,false);
    }
    return h.map((v,i)=>100*Math.min(1,Math.max(0,keep*v+delta[i])));
  }
  function named(...args) {
    const v=step(...args);
    return Object.fromEntries(feelings.map((k,i)=>[k,Math.round(v[i])]));
  }
  return {traits,events,feelings,step,named,bytes:bytes.byteLength};
})();
if(typeof module!=='undefined')module.exports=EmotionAI;
