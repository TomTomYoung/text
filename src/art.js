'use strict';
// A small dusk skyline for the sample notebook, rendered at low resolution.
function evening(canvas) {
  const c=canvas.getContext('2d');
  let seed=537;
  const rnd=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  function box(x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  }
  function line(x,y,u,v,color) {
    const m=Math.max(Math.abs(u-x),Math.abs(v-y));
    for (let i=0;i<=m;i++) box(x+(u-x)*i/m,y+(v-y)*i/m,1,1,color);
  }
  function cloud(x,y,w,col) {
    for(let i=0;i<w;i++){
      let h=1+Math.round(3*Math.sin(i*Math.PI/w)+Math.sin(i*.7));
      box(x+i,y-h,1,h,col);
    }
  }
  const sky=c.createLinearGradient(0,0,0,87);
  ['#202035','#282644','#474074','#7860aa','#bd7bac','#fa9a83','#ffbd86'].forEach((v,i)=>sky.addColorStop(i/6,v));
  box(0,0,132,129,sky);
  for(let i=0;i<60;i++) box(rnd()*132,9+rnd()*50,1,1,'rgba(255,217,232,'+rnd()+')');
  for(let y=-7;y<=7;y++){
    const w=Math.round(Math.sqrt(53-y*y));
    box(91-w,38+y,2*w,1,'#ffdfac');
  }
  cloud(78,46,36,'#af7dbd');
  cloud(3,55,38,'#ca84ab');
  cloud(14,51,17,'#ca84ab');
  cloud(97,64,42,'#ed91a0');
  for(let i=0;i<132;i++){
    box(i,71+Math.sin(i*.11)*4+Math.cos(i*.21)*2-rnd()*2,1,57,'#825d91');
    box(i,79+Math.sin(i*.08)*6+Math.cos(i*.15)*2-rnd()*3,1,55,'#524475');
  }
  const dark='#18192c';
  function building(x,y,w,f) {
    box(x+4,y-3,9,4,'#463957');
    box(x,y,w,55,'#373153');
    box(x+w-5,y,5,52,'#574065');
    for(let j=0;j<f;j++){
      const t=y+j*7;
      box(x-1,t,w+2,1,'#27233d');
      box(x,t+1,w,1,'#866192');
      for(let i=2;i<w-5;i+=5) box(x+i,t+3,3,3,rnd()>.49?(rnd()>.5?'#ffc388':'#f48c65'):'#211f39');
    }
  }
  building(3,65,34,6); building(39,76,22,4); building(109,63,29,7);
  box(98,49,5,58,'#42304d'); box(97,49,7,2,'#28213e');
  box(101,51,2,43,'#ad5961');
  for(let j=0;j<5;j++) cloud(94+j*4,46-j*4,7+j*2,'#e2afcf77');
  function tree(x,y) {
    box(x,y,2,42,dark);
    for(let i=0;i<40;i++){
      const a=x-11+rnd()*22,b=y+rnd()*15-Math.max(0,7-Math.abs(x-a));
      box(a,b,5,5,rnd()>.85?'#312747':'#232039');
    }
  }
  tree(4,93); tree(120,84); tree(25,99);
  for(let i=0;i<132;i++) box(i,110-rnd()*4,1,27,dark);
  box(42,95,64,27,'#573648');
  box(43,100,60,14,'#ffac64');
  for(let x=44;x<105;x+=4) box(x,101,1,12,'#a85045');
  for(let x=42;x<=106;x+=12) box(x,99,2,20,'#37243c');
  for(let y=0;y<12;y++){
    box(42-y,85+y,62+y*2,1,['#af6b88','#6b496e','#493852','#3e2f4d'][y%4]);
    for(let x=44;x<103;x+=4) box(x,85+y,1,1,'#2a233e');
  }
  box(30,97,88,3,dark);
  box(25,100,4,9,'#ff9f52'); box(30,99,1,22,dark);
  box(52,95,24,25,'#241d35');
  for(let j=0;j<3;j++) box(53+j*7,98,6,11,'#96465d');
  for(let i=0;i<13;i++) box(44+i*1.5,95-i,40-i*3,2,'#302440');
  line(42,94,64,80,'#e7947e');line(64,80,86,94,'#ca8080');
  c.font='bold 10px sans-serif'; c.fillStyle='#ffe3a3'; c.fillText('ゆ',59,106);
  for(let i=0;i<4;i++) box(50-i*2,118+i*2,27+i*4,2,i%2?'#3e3046':'#785062');
  box(15,40,2,77,dark);box(10,43,13,2,dark);box(11,50,12,1,dark);
  for(let i=0;i<132;i++){
    const f=43-(i-15)*.21+11*Math.sin((i-15)*.022);
    box(i,f,1,1,dark);box(i,f+5+(i/60),1,1,dark);
  }
  const shade=c.createLinearGradient(0,110,0,129);
  shade.addColorStop(0,'#20203500');shade.addColorStop(1,'#202035');
  box(0,110,132,20,shade);
}

// Original, text-defined portraits. Unknown names are shown as initials.
const portraits = {
  澪:['#41335e','#736797','#f6b843',[
    '     oooooo     ','   oohhhhhhoo   ','  ohhhhhhhhhho  ',' ohhllllhhllhho ',' ohhhhhhhhhhhho ',' ohhhttthhtttho ','ohhttfffttffthho','ohhfooffffoofhho',' ohfooffffoofho ',' ohfppffffppfho ','  ohfffrrfffho  ','   oottffttoo   ','  oaaawffwaaao  ','  oaaaawwaaaao  ','  oaaaaaaaaaao  ']],
  管理人:['#3b3550','#736078','#4588c9',[
    '    ooooooo     ','  oohhhhhhhho   ',' ohhhllhhhhhoo  ',' ohhhlhhhllhhho ',' ohhhhhhhhhhhho ','  ohhthhhtttho  ','  ohtffttfftho  ',' offooffffooffo ',' otfooffffoofto ','  offffffffffo  ','   offrrrrffo   ','    ottfftto    ','   oahwwwwhao   ','  oaaahwwhaaao  ','  oaaaahhaaaao  ']],
  巨人:['#344061','#67789e','#7889a7',[
    '     oooooo     ','   oohhllhhoo   ','  ohhhllllhhho  ',' ohhhhhhhhhhhho ',' ohhhhhhhhhhhho ',' ohoolhhhloohho ','ohhhyyohooyyhhho','ohhhyyhhhhyyhhho',' ohhhhhhhhhhhho ',' ohhhoooooohhho ','  ohhwwwwwwhho  ','   oohhhhhoo    ',' oaaahhhhhhaaao ','oaaaaaaaahhaaaao','oahaaaaaaaaaahao']]
};
function face(name) {
  if (!Object.hasOwn(portraits,name)) return '';
  const a=portraits[name];
  const palette={o:'#282237',h:a[0],l:a[1],a:a[2],w:'#fff7ed',f:'#ffdbad',t:'#eea179',p:'#fc9484',r:'#b46455',y:'#ffde78'};
  let paths={};
  a[3].forEach((row,y)=>[...row].forEach((k,x)=>{
    if(palette[k]) paths[k]=(paths[k]||'')+'M'+x+' '+y+'h1v1h-1z';
  }));
  return '<svg class="portrait" aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">'+
    Object.entries(paths).map(([k,d])=>'<path fill="'+palette[k]+'" d="'+d+'"/>').join('')+'</svg>';
}
