import {bookSummary} from './city2d-rebuild-pay.js';
import {metroBook} from './city2d-rebuild-metro-book.js?v=w63owner3-nation296-metro-near-match-v1';
import {openLinePanel} from './city2d-rebuild-line-panel.js';
import {territories} from './city2d-territories.js';
import {sameRevision} from './city2d-map-contract.js';
import {walkLabel} from './city2d-rebuild-guide.js';

const names=new Map(territories.map(t=>[t.id,t.name]));
const label=id=>names.get(id)??id;
const tag=(key,cls,value)=>{
 const el=document.createElement(key);
 if(cls)el.className=cls;
 if(value!=null)el.textContent=value;
 return el;
};
const button=(value,key,on,cls='')=>{
 const b=tag('button',cls,value);b.type='button';b.dataset.rail=key;b.onclick=on;return b;
};
const km=m=>m>=1000?(m/1000).toFixed(2)+' 公里':Math.round(m)+' 米';
const duration=ms=>{
 const sec=Math.max(1,Math.round(ms/1000)),m=Math.floor(sec/60),s=sec%60;
 return (m?m+' 分':'')+(s?' '+s+' 秒':'');
};
const num=n=>String(n+1).padStart(2,'0');
const svg=(name,attrs,text)=>{
 const n=document.createElementNS('http://www.w3.org/2000/svg',name);
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
 if(text!=null)n.textContent=text;
 return n;
};

// Orthographic plan. Preserve the actual bearing, bends and relative spacing.
// Every point is also an ordinary, keyboard accessible stop in the list.
function diagram(metro,trip,select){
 const {line,positions,index}=trip;
 const points=line.track,axis=k=>points.map(p=>p[k]);
 const min=[0,1].map(k=>Math.min(...axis(k))),max=[0,1].map(k=>Math.max(...axis(k)));
 const scale=Math.min(276/Math.max(1,max[0]-min[0]),128/Math.max(1,max[1]-min[1]));
 const point=p=>[160+(p[0]-(min[0]+max[0])/2)*scale,86+(p[1]-(min[1]+max[1])/2)*scale];
 const path=p=>p.map(q=>point(q).map(n=>n.toFixed(2)).join(',')).join(' ');
 const img=svg('svg',{viewBox:'0 0 320 178',role:'img','aria-label':line.name+' 实际轨道图，北向上'});
 const draw=(p,color,w)=>img.append(svg('polyline',{points:path(p),fill:'none',stroke:color,
   'stroke-linejoin':'round','stroke-linecap':'round','stroke-width':w}));
 for(let k=0;k<320;k+=20)img.append(svg('path',{d:'M'+k+' 0v178 M0 '+k+'h320',stroke:'#225355','stroke-width':.6}));
 for(const l of metro.lines)if(l.id!==line.id&&l.stations.some(s=>s.transfers?.some(t=>t.lineId===line.id)))
  draw(l.track,'#60918b',2);
 draw(points,'#0d3538',8);draw(points,'#6de0bf',4);
 const marks=positions.map((s,i)=>{
  const [cx,cy]=point(points[line.stations[i].trackIndex]);
  const at=i===index,transfer=s.changes.length>0;
  const g=svg('g',{transform:'translate('+cx+','+cy+')'});
  if(at)g.append(svg('circle',{r:12,fill:'#fdd67a',opacity:.23}));
  g.append(svg('circle',{r:at?6.5:transfer?5:3.5,fill:at?'#ffcf70':'#fffbee',stroke:'#123635','stroke-width':1.8}));
  if(transfer)g.append(svg('circle',{r:1.7,fill:'#123635'}));
  if(at||!i||i===positions.length-1){
   const y=cy>141?-12:18;
   g.append(svg('text',{x:0,y,fill:at?'#ffcf70':'#fffbee','font-size':10,'text-anchor':'middle',
     stroke:'#123839','stroke-width':3,'paint-order':'stroke','font-weight':800},num(i)));
  }
  g.append(svg('title',{},s.name));return {g,cx,cy,i};
 });
 img.append(...marks.filter(q=>q.i!==index).map(q=>q.g),marks[index].g);
 img.append(svg('text',{x:306,y:17,'font-size':10,'text-anchor':'end',fill:'#c1e7dc'},'北 ↑'));
 const metres=[5,10,20,50,100,200,500,1000,2000,5000,10000,20000].filter(x=>x*24*scale<70).at(-1)??1;
 img.append(svg('path',{d:'M12 163v4h'+metres*24*scale+'v-4',stroke:'#d7e9de',fill:'none'}),
  svg('text',{x:12,y:159,'font-size':9,fill:'#d7e9de'},walkLabel(metres)));
 img.onclick=e=>{
  const r=img.getBoundingClientRect(),x=(e.clientX-r.left)*320/r.width,y=(e.clientY-r.top)*178/r.height;
  let nearest=null,d=18;
  for(const mark of marks){
   const q=Math.hypot(x-mark.cx,y-mark.cy);
   if(q<d){nearest=mark;d=q}
  }
  if(nearest)select(nearest.i);
 };
 return img;
}
const select=(id,title)=>{
 const q=tag('select');q.dataset.rail=id;q.setAttribute('aria-label',title);return q;
};
const fill=(q,ids,current)=>{
 q.replaceChildren(...ids.map(id=>new Option(label(id),id)));
 q.value=current;
};
export function openMetroAtlas({session,context,cancelGuide,enter}){
 if(session.locked()||session.scene()!=='street'||document.getElementById('xlMetroAtlas'))return;
 const {map,world,pin}=session,{viewport}=context;
 const view=map.view(),origin=context.point(),here=view.districtAt(...origin);
 if(!here)return;
 const refs=view.manifest.districts,home=view.hierarchy(here).city;
 const panel=tag('dialog','xl-metro');panel.id='xlMetroAtlas';
 panel.setAttribute('aria-labelledby','xlMetroTitle');
 const head=tag('header'),heading=tag('h2',null,'地铁线路与车站');
 heading.id='xlMetroTitle';
 const close=button('关闭','close',()=>panel.close(),'xl-ma-close');
 head.append(heading,close);
 const location=tag('div','xl-ma-loc');
 const city=select('city','城市'),district=select('district','区域');
 fill(city,[...new Set(refs.map(r=>r.city))],home);
 const reset=button('回到附近','here',()=>{city.value=home;area(here)});
 location.append(city,district,reset);
 const tools=tag('div','xl-ma-tools'),stats=tag('p','xl-ma-summary');
 const search=tag('input');search.type='search';search.placeholder='输入线路或站名';search.maxLength=56;
 search.setAttribute('aria-label','在所选区搜索地铁线路或车站');
 const filters=tag('div','xl-ma-filters');
 const body=tag('div','xl-ma-body'),feedback=tag('output');
 feedback.hidden=true;feedback.setAttribute('role','status');
 tools.append(stats,search,filters);
 panel.append(head,location,tools,body,feedback);viewport.append(panel);
 let metro,book,mode='near',serial=0,lastTop=0,working=false;
 const valid=()=>panel.open&&sameRevision(map.pin(),pin)&&session.scene()==='street';
 function say(value=''){feedback.hidden=!value;feedback.textContent=value}
 const pick=(name,id)=>button(name,id,()=>{mode=id;show()});
 filters.append(pick('附近线路','near'),pick('多站线路','trunk'),pick('可换乘','change'));
 function show(top=0){
  if(!book||!valid())return;
  for(const b of filters.children)b.setAttribute('aria-pressed',String(mode===b.dataset.rail));
  tools.hidden=false;location.hidden=false;body.replaceChildren();say();
  const items=book.find(search.value.trim(),mode);
  stats.textContent=book.total+' 条线路 · '+book.stations+' 座车站 · '+book.mouths+' 个出入口';
  if(!items.length)body.append(tag('p','xl-ma-empty',!book.total?'本区没有在营地铁。':'没有找到匹配线路，可换区或修改站名。'));
  for(const row of items){
   const q=button(null,'route',()=>{lastTop=body.scrollTop;detail(row.id,row.nearest)},'xl-ma-route');
   q.dataset.line=row.id;
   const bubble=tag('span','xl-ma-bubble',row.stops+' 站');
   const copy=tag('span','xl-ma-desc');
   const s=row.raw.stations.find(g=>g.id===row.nearest);
   copy.append(tag('strong',null,row.name),tag('small',null,s.name+' · 直线 '+walkLabel(row.distance)));
   if(row.changes)copy.append(tag('small','xl-ma-change',row.changes+' 站可换乘'));
   q.append(bubble,copy,tag('span',null,'›'));body.append(q);
  }
  body.scrollTop=top;
 }
 async function guide(g){
  if(working||!valid())return;
  working=true;
  try{
   const gate=world.gate(g.id);
   if(!gate||gate.exitId!==g.id){say('此站口在当前街区以外，请先搭乘城际或市内交通前往。');return}
   const p=context.point(),distance=Math.hypot(p[0]-g.point[0],p[1]-g.point[1]);
   const route=distance<=16?null:world.walk(p,g.point,{limit:10000});
   if(distance>16&&!route){say('没有查到连续的步行通路。请换一个站口，或先乘车接驳。');return}
   if(!await session.flush()||!valid()){say('等待保存位置，请稍后再试。');return}
   await cancelGuide();
   if(!valid()||Math.hypot(...context.point().map((n,i)=>n-p[i]))>.01)return;
   panel.close();
   world.at(...g.point);
   if(distance<=16){enter(g.id);return}
   context.follow({id:g.id,points:route.points,message:'步行至'+g.name+' '+g.number+'号口 · '+walkLabel(route.distanceM)});
  }finally{working=false}
 }
 function detail(id,station){
  const q=book.lookup(id,station);
  if(!q||!valid())return;
  const {line,positions,index,entrances}=q;
  const choice=positions[index];
  const other=i=>detail(id,positions[i].id);
  tools.hidden=location.hidden=true;say();body.replaceChildren();
  const top=tag('div','xl-ma-back');
  const depot=button('场站与线路图','depot',()=>openLinePanel(viewport,metro,
    {lineId:id,stationId:station,reference:true},[],()=>{}));
  top.append(button('‹ 返回线路','back',()=>show(lastTop)),depot);
  const frame=tag('div','xl-ma-map');
  const title=tag('strong',null,line.name);
  frame.append(title,tag('small',null,km(line.lengthM)+' · '+positions.length+' 站 · 班距 '+duration(line.headwayMs)),
   diagram(metro,q,other));
  const base=tag('div','xl-ma-stop');
  base.append(tag('h3',null,num(index)+'　'+choice.name));
  const details=['全线 '+line.vehicles.length+' 列车',q.yards.length+' 处场站','站台深 '+q.station.depthM+' 米'];
  base.append(tag('small',null,details.join(' · ')));
  for(const e of entrances){
   const row=tag('div','xl-ma-gate');
   const present=e.distance*24<=16;
   row.append(tag('span',null,e.number+'号口 · '+(present?'已到达':'直线 '+walkLabel(e.distance))),
    button(present?'从此口进站':'步行到站口','entrance',()=>guide(e),'xl-ma-main'));
   base.append(row);
  }
  for(const t of choice.changes)base.append(button('换乘　'+t.lineName+' ›','transfer',
    ()=>detail(t.lineId,t.stationId),'xl-ma-xfer'));
  const list=tag('div','xl-ma-list');
  for(const p of positions){
   const stop=button(null,'stop',()=>other(p.index),'xl-ma-station');
   stop.setAttribute('aria-pressed',String(p.index===index));
   stop.append(tag('span','xl-ma-index',num(p.index)),tag('span',null,p.name),
    tag('small',null,(p.changes.length?'换乘 · ':'')+(p.rideMs?duration(p.rideMs):'所选站')));
   list.append(stop);
  }
  if(session.statement){
   const ledger=button('查看本线经营','accounts',async()=>{
    ledger.disabled=true;
    try{
     const bill=await session.statement(id);
     if(!valid()||!ledger.isConnected)return;
     if(bill)ledger.replaceWith(bookSummary(bill));
     else say('本线暂未提供经营记录。');
    }catch{say('经营记录暂时无法核实。')}
    finally{ledger.disabled=false}
   },'xl-ma-accounts');
   base.append(ledger);
  }
  body.append(top,frame,base,tag('p','xl-ma-kicker','沿线车站 · 从所选站出发的车程'),list);
  body.scrollTop=0;
 }
 async function load(){
  const key=++serial;book=null;say();tools.hidden=false;location.hidden=false;
  search.value='';stats.textContent='正在读取本区轨道与站口…';body.replaceChildren();
  try{
   const shard=await map.district(district.value,pin);
   if(!valid()||serial!==key)return;
   metro=shard.metro;book=metroBook(metro,origin);show();
  }catch{if(serial===key)stats.textContent='线路暂时无法核实，请重新选区。'}
 }
 function area(id){
  const ids=refs.filter(r=>r.city===city.value).map(r=>r.id);
  fill(district,ids,ids.includes(id)?id:ids[0]);void load();
 }
 city.onchange=()=>area();district.onchange=load;search.oninput=()=>show();
 panel.addEventListener('keydown',e=>e.stopPropagation());
 panel.addEventListener('close',()=>{serial++;panel.remove()},{once:true});
 panel.showModal();area(here);
}
