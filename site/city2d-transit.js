import {wards,villages} from './city2d-atlas.js';
import {towns} from './city2d-jobs.js';
import {districts} from './city2d-roam.js?v=r64';
import {width,originY} from './city2d-region.js?v=r64';
import {vehicleScene} from './city2d-art.js?v=r64';

export const cars=[
 ['海蓝轿车',660,410,6,'sedan'],['云雀小车',540,560,8,'compact'],
 ['山野越野车',610,380,5,'suv'],['远行旅行车',590,340,4.6,'wagon'],
 ['松果面包车',535,295,4.4,'van'],['云埠小货车',480,255,3.8,'truck']
];
export const colors=['#287bba','#df7540','#4f9170','#e4b23f','#aa5252','#e8ddbe'];
export const stops=new Map([...districts,['大学路',1,0],['东湖花市',0,1],['喜乐市政厅',60,4],
 ['喜乐大学城',61,4],['松泽湖畔',210,81],['云埠码头',424,174]].map(([name,i,j])=>[name,{name,i,j}]));
export const lines=[
 ['公交','银杏 1 路','#24795f',3,'银杏路 大学路 湖畔公园 东湖花市'],
 ['地铁','喜乐 2 号线','#ba5341',4,'湖畔公园 银杏路 喜乐市政厅 喜乐大学城 风车原'],
 ['城际','南北纵贯线','#336988',6,'北辰港 雪杉岭 白桦镇 银杏路 茶山驿 花田镇 椰风港'],
 ['城际','三城快线','#336988',5,'银杏路 喜乐市政厅 松泽湖畔 云埠码头 南湾港'],
 ['大巴','北境山线','#9c642e',6,'白桦镇 霜河城 冰镜湾 云顶牧场 长桥港'],
 ['大巴','青松山线','#9c642e',5,'风车原 青松岭 松泽湖畔 红枫谷 星野城'],
 ['城际','东西干线','#336988',6,'星野城 向阳农场 云港市 杏仁镇 东海岸'],
 ['大巴','南岭专线','#9c642e',6,'茶山驿 南湖城 稻香原 青竹谷 珊瑚湾'],
 ['渡轮','南海航线','#226f80',7,'云埠码头 南湾港 椰风港 珊瑚湾 东海岸'],
 ['渡轮','北海航线','#226f80',7,'北辰港 冰镜湾 长桥港']
].map(([mode,name,color,seconds,path])=>({mode,name,color,seconds,path:path.split(' ')}));
const trunk=lines.slice(),feeds=new Map(),routes=new Map();
for(const area of [...wards,...villages]){
 const {name,hub,city,village}=area;
 const line={mode:village?'大巴':'公交',name:name+(village?'乡村客运':'社区接驳'),
  color:village?'#925f3a':'#22765c',seconds:village?6:3,path:[hub,name],city};
 stops.set(name,area);lines.push(line);feeds.set(name,line)
}
export function nearest(x,y){
 let station,dist=Infinity;
 for(const s of stops.values()){
  const d=Math.hypot(x-s.i*width-300,y-originY(s.j)-360);
  if(d<dist){dist=d;station=s}
 }
 return station
}
// A route is a list of adjacent station pairs. Prefer fewer transfers.
export function itinerary(from,to,network=lines){
 if(network===lines){
  if(from===to)return [];
  const a=feeds.get(from),b=feeds.get(to),u=a?.path[0]||from,v=b?.path[0]||to;
  const key=u+'|'+v;
  if(!routes.has(key))routes.set(key,itinerary(u,v,trunk));
  const path=routes.get(key);
  if(!path)return;
  return [...(a?[{from,to:u,line:a}]:[]),...path,...(b?[{from:v,to,line:b}]:[])]
 }
 const queue=[{at:from,legs:[],cost:0}],seen=new Set();
 while(queue.length){
  queue.sort((a,b)=>b.cost-a.cost);
  const {at,legs,cost}=queue.pop(),prev=legs.at(-1)?.line,key=at+'|'+prev?.name;
  if(at===to)return legs;
  if(seen.has(key))continue;
  seen.add(key);
  for(const line of network){
   const i=line.path.indexOf(at);
   if(i<0)continue;
   for(const next of [line.path[i-1],line.path[i+1]])if(next){
    queue.push({at:next,legs:[...legs,{line,from:at,to:next}],cost:cost+line.seconds+(prev&&prev!==line?12:0)})
   }
  }
 }
}
export function transport({position,arrive,garage,drive,locate}){
 const dialog=document.getElementById('transport'),panel=dialog.querySelector('section'),screen=dialog.querySelector('canvas');
 const heading=dialog.querySelector('h2'),modes=dialog.querySelector('nav');
 let frame,trip,from,to,selected=0,paint=0,drag;
 screen.onpointerdown=e=>{
  if(heading.textContent!=='私家车库')return;
  screen.setPointerCapture(e.pointerId);drag={x:e.clientX,a:Number(screen.dataset.angle??.58),id:e.pointerId}
 };
 screen.onpointermove=e=>{
  if(drag?.id===e.pointerId)screen.dataset.angle=drag.a+(e.clientX-drag.x)*Math.PI*2/screen.clientWidth
 };
 screen.onpointerup=screen.onlostpointercapture=screen.onpointercancel=()=>{drag=null};
 const add=(parent,tag,title,fn)=>{
  const e=document.createElement(tag);parent.append(e);e.textContent=title;if(fn)e.onclick=fn;return e
 };
 const btn=(parent,label,fn)=>add(parent,'button',label,fn);
 const note=t=>add(panel,'p',t);
 function draw(mode,color,style,update){
  cancelAnimationFrame(frame);
  function tick(t){
   if(!dialog.open)return;
   frame=requestAnimationFrame(tick);vehicleScene(screen,t,mode,color,style);update?.(t)
  }
  frame=requestAnimationFrame(tick)
 }
 function reset(title){
  panel.replaceChildren();heading.textContent=title;modes.hidden=!!trip;
  dialog.querySelector('form').hidden=!!trip
 }
 function plan(preferred){
  reset('公共交通');
  const legList=preferred&&itinerary(from,to,[preferred])||itinerary(from,to);
  const label=add(panel,'label','从 '+from+' 出发　');
  const select=add(label,'select','');
  select.setAttribute('aria-label','目的站');
  const groups=['干线',...towns].map(t=>{const g=add(select,'optgroup','');g.label=t;return g});
  for(const [name,stop] of stops)if(name!==from)add(groups[(stop.city??-1)+1],'option',name).value=name;
  select.value=to;select.onchange=()=>{to=select.value;plan()};
  const first=legList[0].line;
  draw(first.mode,first.color);
  let prev;
  for(const {line,from:start,to:end} of legList){
   if(prev!==line){
    const row=add(panel,'div',(prev?'换乘 ':'')+line.mode+' · '+line.name+'　'+start);
    row.style.borderColor=line.color;prev=line
   }
   panel.lastChild.append(' → '+end)
  }
  note('免费接驳至起点 · '+legList.length+' 站 · 乘车动画约 '+legList.reduce((s,l)=>s+l.line.seconds,0)+' 秒');
  btn(panel,'上车出发',()=>{trip=legList.slice();ride()}).className='primary';
  add(panel,'h3','干线与当前接驳 · 其余线路可从目的站选择');
  for(const line of lines){
   if(line.city!=null&&!line.path.includes(to)&&line.path[1]!==from)continue;
   const row=add(panel,'div',line.mode+' · '+line.name);row.style.borderColor=line.color;
   add(row,'br','');
   for(const name of line.path)btn(row,name,()=>{to=name;plan(line);panel.scrollTop=0}).disabled=name===from
  }
 }
 function ride(){
  const leg=trip[0],{line}=leg,start=performance.now();
  reset(line.mode+' · '+line.name);
  note(leg.from+' → '+leg.to+'　还剩 '+trip.length+' 站');
  const progress=add(panel,'progress','');progress.max=line.seconds*1000;
  let alight=false;
  const exit=btn(panel,'下一站下车',()=>{alight=!alight;exit.textContent=alight?'取消下车':'下一站下车'});
  function next(){
   trip.shift();from=leg.to;
   if(!trip.length||alight){
    trip=null;dialog.close();arrive(stops.get(from));return
   }
   ride()
  }
  btn(panel,'跳到下一站',next);
  draw(line.mode,line.color,null,t=>{progress.value=t-start;if(progress.value>=progress.max)next()})
 }
 function carsPage(){
  reset('私家车库');
  const [name,top,accel,,style]=cars[selected];
  draw('私家车',colors[paint],style);
  const turn=add(panel,'div','拖动车身查看各面　');
  for(const [label,angle] of [['正面',Math.PI/2],['侧面',0],['斜前',.58],['车尾',-1.94]])
   btn(turn,label,()=>screen.dataset.angle=angle);
  note(name+' · 最高 '+Math.round(top*.15)+' km/h · 加速至极速 '+(top/accel).toFixed(1)+' 秒');
  const row=add(panel,'div','');
  cars.forEach(([title],i)=>btn(row,title,()=>{selected=i;carsPage()}).setAttribute('aria-pressed',i===selected));
  const palette=add(panel,'div','车漆　');
  colors.forEach((color,i)=>{
   const b=btn(palette,i===paint?'✓':'',()=>{paint=i;carsPage()});
   b.style.background=color;b.className='swatch';b.setAttribute('aria-label',['蓝','橙','绿','黄','红','米白'][i])
  });
  const info=garage();
  note('本机车库 · 累计行驶 '+(info.distance/24000).toFixed(2)+' km');
  btn(panel,'调车并驾驶',()=>{dialog.close();drive(selected,paint)}).className='primary';
  for(const dir of [-1,1])btn(panel,dir===-1?'驶向北方':'驶向南方',()=>{
   dialog.close();drive(selected,paint,dir)
  });
  if(info.parked)btn(panel,'导航到停车处',()=>{dialog.close();locate(info.parked)})
 }
 btn(modes,'乘车',plan);btn(modes,'私家车',carsPage);
 dialog.oncancel=e=>{if(trip)e.preventDefault()};
 dialog.onclose=()=>cancelAnimationFrame(frame);
 return ()=>{
  const [x,y]=position();from=nearest(x,y).name;to=from==='银杏路'?'湖畔公园':'银杏路';
  ({selected,paint}=garage());dialog.showModal();plan()
 }
}
