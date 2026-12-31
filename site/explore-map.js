(() => {
 'use strict';
 const by=id=>document.getElementById(id),button=by('exp-open-map'),box=by('exp-map-dialog'),points=by('exp-map-venues'),pin=by('exp-view-pin'),canvas=by('exp-canvas');
 if(!button||!box||!points||!pin||!canvas)return;
 const view=by('exp-view');
 if(view&&!view.contains(box))view.append(box);
 const district=window.XileLegacyDistrict;
 const data=[
  ['总店',-7.7,7.2,'/shop#shop'],['银行',7.7,7.4,'/bank'],['档案馆',-7.8,16.7,'/archive#archive'],['市民服务处',7.7,16.9,'/city-hall'],
  ['邮局',-7.7,-1.1,'/mailbox'],['通信营业厅',7.7,-1.1,'/telecom'],['街坊广场',0,26.9,'/neighbors'],['我的家',-26,-2,'/home'],
  ['联邦服务',26.15,-1.75,'/services'],['联邦议会',0,37.1,'/assembly'],['自愿对练',26,35.5,'/duel?venue=street'],['对练区分店',-26.1,25.9,'/shop?zone=arena#shop'],['联邦市场',-26,16.2,'/bank'],['阅读室',-12.5,36.2,'/reading#reading'],['值班台',12.6,16.15,'/npc'],['室内靶场',-26,36.35,'/range'],['社区大厅',13.15,36.2,'/account#desk']
 ];
 const {mapX:x,mapY:y}=window.XileWaypoints;
 const svg=(tag,attrs,label)=>{
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  if(label)node.textContent=label;
  return node;
 };
 const stops=by('exp-touch-venues'),direct=by('exp-direct-route'),stop=by('exp-map-stop');
 const heading=label=>{
  const h=document.createElement('h3');h.textContent=label;stops.append(h);
 };
 // Both regions use the existing waypoint projection. Keep every coordinate
 // in the older part of the SVG fixed, including the opt-in line and scale.
 if(district){
  const south=by('exp-south-streets');
  south.ownerSVGElement.setAttribute('viewBox','0 0 740 1040');
  south.append(svg('rect',{x:30,y:521,width:680,height:490,rx:10,fill:'#d7e5c9'}),
    svg('rect',{x:40,y:521,width:660,height:480,fill:'url(#exp-map-grid)'}));
  for(const a of [0,-19,19]){
   south.append(svg('path',{d:'M'+x(a)+' 516v482',stroke:'#929f94','stroke-width':a===0?35:25}),
     svg('path',{d:'M'+x(a)+' 516v482',stroke:'#f9efd4','stroke-width':2,'stroke-dasharray':'6 7'}));
  }
  district.rows.forEach((street,i)=>{
   const b=y(-17.04-9.7*i);
   south.append(svg('path',{d:'M44 '+b+'h652',stroke:i%2?'#fcf6df':'#b3b8ac','stroke-width':16}),
     svg('text',{x:49,y:b+6,class:'exp-map-zone'},street));
  });
 }
 function venue(name,a,b,path,lot){
  const label=lot?name+' · 切换三维版参观':name;
  const link=svg('a',{href:path,'aria-label':label});
  if(lot){
   link.setAttribute('class','residence');
   link.append(svg('rect',{x:x(a-lot.w/2),y:y(lot.front),width:lot.w*10,height:lot.d*8,rx:5,fill:lot.kind==='tower'?'#2d5967':'#75523d'}),
    svg('circle',{cx:x(a),cy:y(lot.front),r:4,fill:'#f7e4a0'}),
    svg('text',{x:x(a),y:y(b)+6,'text-anchor':'middle'},name.replace(/^.*?(?=\d)/,'')));
  }else{
   link.append(svg('circle',{cx:x(a),cy:y(b),r:7,fill:b>=15?'#947223':'#24664e'}),
     svg('text',{x:x(a),y:y(b)+(path==='/city-hall'?-13:22),'text-anchor':'middle'},name));
  }
  const route=()=>{
   const from={x:Number(canvas.dataset.worldX)||0,z:Number(canvas.dataset.worldZ)||0};
   if(!window.XileWaypoints?.set({name,x:a,z:b,href:path},from))return false;
   box.close();return true;
  };
  link.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||direct.checked)return;
   if(route())event.preventDefault();
  });
  points.append(link);
  const target=document.createElement('button');target.type='button';
  target.textContent=lot?.kind==='tower'?name+' · '+lot.floors+'层':name;
  target.dataset.name=name;
  target.addEventListener('click',()=>{if(direct.checked)location.assign(path);else route();});
  stops.append(target);
 }
 heading('街区地标');
 for(const args of data)venue(...args);
 if(district){
  heading('南区高层 · 三维室内');
  const residential=lot=>venue(lot.name,lot.x,lot.z,'/explore?visit='+encodeURIComponent(lot.id),lot);
  district.lots.filter(l=>l.kind==='tower').forEach(residential);
  heading('南区民宅 · 三维室内');
  district.lots.filter(l=>l.kind==='house').forEach(residential);
 }
 function open(){
  if(document.querySelector('dialog[open]'))return;
  const xx=Number(canvas.dataset.worldX??0),zz=Number(canvas.dataset.worldZ??1.3);
  pin.setAttribute('transform','translate('+x(xx)+' '+y(zz)+')');
  const car=by('exp-map-car'),cx=Number(canvas.dataset.carX),cz=Number(canvas.dataset.carZ);
  if(car&&Number.isFinite(cx)&&Number.isFinite(cz))car.setAttribute('transform','translate('+x(cx)+' '+y(cz)+')');
  const goal=window.XileWaypoints?.goal();
  const zone=zz>=15?'北侧对练区 · 已加入对练':zz< -15?'南侧住宅区':'南侧生活区';
  by('exp-map-position').textContent=zone+(goal?'　→　'+goal.name:'');
  for(const target of stops.querySelectorAll('button'))target.setAttribute('aria-pressed',String(goal?.name===target.dataset.name));
  stop.hidden=!goal;
  window.XileWaypoints?.refreshLine();
  box.showModal();box.scrollTop=0;
  if(goal&&stops.parentNode.scrollHeight>stops.parentNode.clientHeight)stops.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
 }
 button.addEventListener('click',open);
 by('exp-clear-waypoint')?.addEventListener('click',()=>window.XileWaypoints?.reset());
 stop.addEventListener('click',()=>{window.XileWaypoints?.reset();box.close();});
 window.addEventListener('keydown',event=>{
  if(event.key.toLowerCase()!=='m'||event.metaKey||event.ctrlKey||event.altKey||event.repeat||event.target?.matches?.('input,textarea,select'))return;
  event.preventDefault();if(box.open)box.close();else open();
 });
 box.addEventListener('close',()=>button.focus({preventScroll:true}));
})();
