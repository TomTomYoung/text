'use strict';
const W=264, H=104;
let drag=null, wireBounds=null;
function routing(sx,sy,tx,ty,side) {
  // Keep long jumps and return paths outside the intervening cards.
  const direction=side<sx?-1:1, r=12;
  const a=sy+26, b=ty-22;
  const rise=Math.sign(b-a);
  return 'M'+sx+' '+sy+' V'+(a-r)+' Q'+sx+' '+a+' '+(sx+direction*r)+' '+a+
    ' H'+(side-direction*r)+' Q'+side+' '+a+' '+side+' '+(a+rise*r)+
    ' V'+(b-rise*r)+' Q'+side+' '+b+' '+(side-direction*r)+' '+b+
    ' H'+(tx+direction*r)+' Q'+tx+' '+b+' '+tx+' '+(b+r)+' V'+ty;
}
function renderGraph(){
  view.innerHTML='<div id="canvas" aria-label="ノードの作業領域"><div id="world">'+
    '<svg id="wires" overflow="visible" width="1" height="1"></svg><div id="cards"></div><div id="labels"></div></div></div>'+
    '<div class="controls"><div class="island">'+btn('zoomOut','minus','','縮小')+
    '<button data-do="resetZoom" id="zoom" title="100% に戻す"></button>'+btn('zoomIn','plus','','拡大')+
    '<i></i>'+btn('fit','target','','全体を表示')+btn('layout','layout','','自動整列')+'</div>'+
    '<div class="spacer"></div>'+btn('compareMoods','pulse','経路別の感情','選択ノードに至る経路別の感情','island compareBtn')+'<button id="issues" class="island" data-do="diagnose"></button></div>';
  drawNodes();drawLinks();issueCount();
  if(!camera)fit(true);
  else paint();
}
function issueCount(){
  const el=$('#issues');
  if(!el)return;
  const count=check().length;
  el.innerHTML=count?icon('alert',16)+'要確認 '+count:icon('circle',16)+'接続を検査';
  el.classList.toggle('warning',!!count);
  el.title='このシナリオの接続と条件を検査';
}
function drawNodes(){
  $('#cards').innerHTML=chapter().nodes.map((n,i)=>{
    const actor=['会話','結末'].includes(n.kind)?face(names(n)[0]):'';
    const body=n.body.split('\n').find(l=>l.trim())||n.place||'本文を入力…';
    return '<div class="card '+kindClass(n.kind)+(n.id===s.id?' selected':'')+'" data-node="'+n.id+
      '" style="left:'+n.x+'px;top:'+n.y+'px" tabindex="0" role="button" aria-label="'+num(i)+' '+esc(shortTitle(n))+'">'+
      '<div class="meta"><b>'+icon(kindIcon(n.kind),15)+esc(n.kind)+'</b>'+(i===0?'<span class="start">'+icon('play',10)+'開始</span>':'')+
      (n.incident||n.analysis?.enabled&&n.body.trim()?'<span class="eventMark" title="'+esc(n.analysis?.enabled?'本文から自動解析':n.incident.title||'事象あり')+'">'+icon('pulse',16)+'</span>':'')+'<small>#'+num(i)+'</small></div><div class="line"><div><strong>'+esc(shortTitle(n))+'</strong>'+
      '<p>'+esc(body)+'</p></div>'+actor+'</div>'+
      (i?'<i class="port in"></i>':'')+
      (n.kind==='結末'?'':'<button class="port out" data-connect="'+n.id+'" title="他のノードへドラッグして接続、クリックで続きのノードを追加" aria-label="続きのノードを追加"></button>')+'</div>';
  }).join('');
}
const arrow=(x,y,c)=>'<path d="M'+(x-4)+' '+(y-8)+'l4 7 4-7z" fill="'+c+'"/>';
function drawLinks(){
  const nodes=chapter().nodes, byId=new Map(nodes.map(n=>[n.id,n]));
  let links='',labels='';
  wireBounds={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity};
  for(const n of nodes) n.exits.forEach((e,i)=>{
    const dest=byId.get(e.to);
    if(!dest)return;
    const active=n.id===s.id||dest.id===s.id, c=active?'#8265ee':'#989fb5';
    const x=n.x+W/2,y=n.y+H,X=dest.x+W/2,Y=dest.y-5;
    let d='M'+x+' '+y,lx=(x+X)/2,ly=(y+Y)/2+2;
    if(Y-y>H+80 || Y-y<32) {
      const near=nodes.filter(a=>a.y+H>=Math.min(y,Y)-12 && a.y<=Math.max(y,Y)+12);
      const margin=e.label||e.when?72:30;
      const left=Math.min(...near.map(a=>a.x))-margin, right=Math.max(...near.map(a=>a.x))+W+margin;
      const goLeft=x+X<=left+right;
      const side=goLeft?left:right;
      d=routing(x,y,X,Y,side);
      lx=side;
      const spread=e.label||e.when?66:6;
      wireBounds.left=Math.min(wireBounds.left,lx-spread);
      wireBounds.right=Math.max(wireBounds.right,lx+spread);
      wireBounds.bottom=Math.max(wireBounds.bottom,y+34);
      wireBounds.top=Math.min(wireBounds.top,Y-30);
    }else{
      const mid=(y+Y)/2;
      const off=Math.sign(X-x)*Math.min(Math.abs(X-x)/2,16,(Y-y)/3);
      if(Math.abs(X-x)>35) d+=' V'+(mid-Math.abs(off))+' Q'+x+' '+mid+' '+(x+off)+' '+mid+' H'+(X-off)+' Q'+X+' '+mid+' '+X+' '+(mid+Math.abs(off))+' V'+Y;
      else d+=' C'+x+' '+mid+' '+X+' '+mid+' '+X+' '+Y;
      if(n.exits.length>2 && Math.abs(X-x)>100)lx=X;
    }
    links+='<path fill="none" stroke="'+c+'" stroke-width="'+(active?2.1:1.65)+'" stroke-linejoin="round" d="'+d+'"/>'+arrow(X,Y,c);
    const title=[e.label||e.when,n.kind==='抽選'?'×'+e.weight:''].filter(Boolean).join(' ');
    if(title)labels+='<button class="edgeLabel" data-do="editEdge" data-id="'+n.id+'" data-i="'+i+'" title="'+esc(title+'　'+e.when)+'" style="left:'+lx+'px;top:'+ly+'px">'+esc(title)+'</button>';
  });
  $('#wires').innerHTML=links+'<path id="ghost" stroke="#7958e6" stroke-dasharray="6 4" fill="none" stroke-width="2"/>';
  $('#labels').innerHTML=labels;
}
function paint(){
  if(!camera||!$('#world'))return;
  const {x,y,z}=camera;
  $('#world').style.transform='translate('+x+'px,'+y+'px) scale('+z+')';
  $('#canvas').style.backgroundPosition=x+'px '+y+'px';
  $('#canvas').style.backgroundSize=20*z+'px '+20*z+'px';
  $('#world').classList.toggle('compact',small() && z<.83);
  $('#zoom').textContent=Math.round(z*100)+'%';
}
function fit(first=false){
  const nodes=chapter().nodes, pad=small()?14:28;
  const x1=Math.min(wireBounds.left,...nodes.map(n=>n.x)), x2=Math.max(wireBounds.right,...nodes.map(n=>n.x+W));
  const y1=Math.min(wireBounds.top,...nodes.map(n=>n.y)), y2=Math.max(wireBounds.bottom,...nodes.map(n=>n.y+H));
  const w=view.clientWidth,h=view.clientHeight-54;
  let z=Math.min(first?1:1.15,(w-pad*2)/(x2-x1),(h-pad*2)/(y2-y1));
  if(first && z<.62 && x2-x1>w*1.7) z=.75;
  z=Math.max(first ? .52 : .04,Math.floor(z*100)/100);
  camera={x:(w-(x1+x2)*z)/2,y:Math.max(pad,(h-(y2-y1)*z)/2)-y1*z,z};
  paint();
  if(first)reveal(selected());
}
function reveal(n){
  if(!camera||!$('#canvas'))return;
  const {z,x,y}=camera;
  const w=view.clientWidth,h=view.clientHeight-55;
  function nudge(origin, start, length, extent) {
    if(length*z>extent-36)return extent/2-(start+length/2)*z;
    return Math.max(18-start*z,Math.min(origin,extent-18-(start+length)*z));
  }
  camera.x=nudge(x,n.x,W,w);camera.y=nudge(y,n.y,H,h);
  paint();
}
function zoom(value,px=view.clientWidth/2,py=(view.clientHeight-55)/2) {
  const z=Math.min(2.5,Math.max(.04,value));
  camera.x=px+(camera.x-px)*z/camera.z;
  camera.y=py+(camera.y-py)*z/camera.z;
  camera.z=z;paint();
}
function selectNode(id,open=true){
  if(s.id!==id&&tab!=='feeling'&&tab!=='memory')tab='content';
  s.id=id; batch=null;
  if(open)showPanel=true;
  renderPanel();drawNodes();drawLinks();persist();reveal(selected());
}
function freeSpot(n,base){
  n.x=base.x;n.y=base.y+158;
  const nodes=chapter().nodes;
  while(nodes.some(a=>Math.abs(a.x-n.x)<W+12 && Math.abs(a.y-n.y)<H+24)) n.x+=324;
}
function insertNode(connect=false,source=null){
  const nodes=chapter().nodes, old=selected(), id=Plot.nextId(nodes);
  const n=source||Plot.node(id);
  n.id=id;
  freeSpot(n,old);
  if(connect && old.kind!=='結末') {
    const empty=old.exits.find(e=>!e.to);
    if(empty)empty.to=id;
    else old.exits.push(Plot.edge(id));
  }
  nodes.push(n);s.id=id;s.mode='graph';showPanel=true;tab='content';render();reveal(n);persist();
  $('[data-field=title]').focus();$('[data-field=title]').select();
}
function connect(from,to){
  const n=chapter().nodes.find(a=>a.id===from);
  if(!n||n.kind==='結末')return;
  record();
  const empty=n.exits.find(e=>!e.to);
  if(empty)empty.to=to;
  else n.exits.push(Plot.edge(to));
  selectNode(from);issueCount();
  toast('接続しました');
}
function point(e) {
  const b=view.getBoundingClientRect();
  return {x:(e.clientX-b.left-camera.x)/camera.z,y:(e.clientY-b.top-camera.y)/camera.z};
}
view.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#canvas')||e.target.closest('.edgeLabel')||e.button>1||drag)return;
  const card=e.target.closest('[data-node]'),from=e.target.dataset.connect;
  const obj=chapter().nodes.find(n=>n.id===card?.dataset.node);
  const kind=e.button===1||!obj?'pan':from?'wire':'node';
  drag={kind,pid:e.pointerId,card,obj,from,x:e.clientX,y:e.clientY,startX:kind==='pan'?camera.x:obj.x,startY:kind==='pan'?camera.y:obj.y,moved:false};
  $('#canvas').setPointerCapture(e.pointerId);
  e.preventDefault();
});
view.addEventListener('pointermove',e=>{
  if(!drag||drag.pid!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved && Math.hypot(dx,dy)<4)return;
  if(!drag.moved && drag.kind==='node')record();
  drag.moved=true;
  const {obj,startX,startY}=drag;
  if(drag.kind==='pan'){
    camera.x=startX+dx;camera.y=startY+dy;paint();
  }else if(drag.kind==='node'){
    obj.x=Math.round(startX+dx/camera.z);obj.y=Math.round(startY+dy/camera.z);
    Object.assign(drag.card.style,{left:obj.x+'px',top:obj.y+'px'});drawLinks();
  }else{
    const p=point(e),x=obj.x+W/2,y=obj.y+H;
    $('#ghost').setAttribute('d','M'+x+' '+y+' C'+x+' '+(y+70)+' '+p.x+' '+(p.y-70)+' '+p.x+' '+p.y);
    $('.drop')?.classList.remove('drop');
    document.elementFromPoint(e.clientX,e.clientY)?.closest('.card')?.classList.add('drop');
  }
});
function endDrag(e){
  if(!drag||drag.pid!==e.pointerId)return;
  const {kind,obj,from,moved}=drag;drag=null;
  if(kind==='pan')return;
  if(kind==='node'){
    if(e.type==='pointerup'&&!moved)selectNode(obj.id);
    else persist();
  }else{
    $('.drop')?.classList.remove('drop');$('#ghost')?.removeAttribute('d');
    if(e.type!=='pointerup')return;
    if(!moved){s.id=from;record();insertNode(true);return;}
    const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('.card')?.dataset.node;
    if(to)connect(from,to);
    else toast('接続先のノードの上で離してください');
  }
}
view.addEventListener('pointerup',endDrag);
view.addEventListener('pointercancel',endDrag);
view.addEventListener('wheel',e=>{
  if(!e.target.closest('#canvas')||drag)return;
  e.preventDefault();
  const r=view.getBoundingClientRect();
  zoom(camera.z*Math.exp(-Math.sign(e.deltaY)*.10),e.clientX-r.left,e.clientY-r.top);
},{passive:false});
view.addEventListener('keydown',e=>{
  if(e.target.dataset.node&&['Enter',' '].includes(e.key)){
    e.preventDefault();selectNode(e.target.dataset.node);$('[data-field=title]')?.focus();
  }
});
