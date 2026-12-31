import {frontage,towns} from './city2d-jobs.js';
import {apartment,wards} from './city2d-atlas.js';
import {byDoor,builds} from './city2d-development.js';
import {national,blockKey,streetRow,streetTop} from './city2d-grid.js';
import {nearestSeat} from './city2d-nation.js';
import {lotEntranceY} from './city2d-region.js';
import {placeTower} from './city2d-towers.js';
import {regionStyle} from './city2d-cities.js';

const leases=new Set(national?wards.map((_,i)=>apartment(i).id):[]);
const reserved=new Set();
if(national)for(let city=0;city<towns.length;city++)for(let n=0;n<648;n+=2){
 const {i,j}=frontage(city,n);reserved.add(blockKey(i,j))
}
export const plans={
 remove:{name:'拆除建筑',cost:60,minutes:10},
 ...Object.fromEntries([...builds,{name:'写字楼',use:'office',cost:500},{name:'社区服务中心',use:'civic',cost:390}].map(b=>[b.use,{...b,minutes:30}])),
 road:{name:'铺设支路',cost:180,minutes:20},
 walk:{name:'拆路改步行街',cost:90,minutes:10}
};
export const workId=(key,slot)=>key+'-'+slot;
export function workFloors(kind){
 const plan=plans[kind];
 if(!plan?.use)return 0;
 return plan.use==='office'?6:3
}
export function canAlter(tile,lot){
 return !!lot&&tile.key>=10000&&!reserved.has(tile.key)&&!tile.harbor&&!tile.avenue&&!tile.center&&!tile.wilderness&&
  !tile.place?.canal&&!tile.water&&(!lot.site||lot.rebuilt)&&!lot.officeCode&&lot.schoolIndex==null&&
  lot.branch==null&&lot.firm==null&&!lot.terminal&&lot.plotId.startsWith('road-')&&
  !leases.has(lot.plotId)&&!byDoor.has(lot.plotId)&&!['wetland','waterfront'].includes(lot.terrain)
}
export function canLink(t){
 return t?.key>=10000&&!reserved.has(t.key)&&t.place?.area&&!t.place.canal&&!t.place.promenade&&
  !t.avenue&&!t.network?.spine&&!t.harbor&&!t.water&&!t.place.area.village
}
export function inspect(world,i,j){
 const tile=world.at(i*840,streetTop(j));
 if(!tile||tile.key!==blockKey(i,j))return;
 const lots=tile.lots.map((lot,slot)=>{
  if(!canAlter(tile,lot))return null;
  const stop=tile.stops[lot.plotId];
  const door=stop??(!lot.use?[tile.x+lot.u,tile.y+lotEntranceY(lot.v)]:null);
  const doorXY=Array.isArray(door)&&Number.isFinite(door[0])&&Number.isFinite(door[1])?
   [Math.round(door[0]),Math.round(door[1])]:null;
  return {slot,lot,doorXY}
 }).filter(Boolean);
 const city=tile.place?.area?.city??nearestSeat(tile.x,tile.y);
 let road;
 if(canLink(tile)&&tile.network?.closed!==-1){
  const other=world.at(tile.x,streetTop(j+1));
  if(canLink(other)&&other.place.area.city===city&&
    (tile.network?.closed===1?other.network?.closed===-1:!other.network?.closed))
   road=tile.network?.closed?'road':'walk'
 }
 if(lots.length||road)return {i,j,city,key:tile.key,lots,road,name:tile.area||'街坊'}
}
export function workLayer(records={}){
 const blocks=new Map();
 const get=key=>{
  if(!blocks.has(key))blocks.set(key,{lots:{}});
  return blocks.get(key)
 };
 for(const job of Object.values(records)){
  if(job.slot!==4){
   const current=job.phase==='requested'?job.before:job;
   if(current)get(job.key).lots[job.slot]={...current}
  }
  else{
   const next=blockKey(job.i,job.j+1);
   const closed=job.phase==='done'?job.kind==='walk':job.kind==='road';
   get(job.key).junction=closed?1:0;get(next).junction=closed?-1:0;
   if(job.phase==='building')get(job.key).pending=get(next).pending=true
  }
 }
 return blocks
}
export function replacePlots(plots,record,places=new Map()){
 for(const [slot,job] of Object.entries(record.lots)){
  const p=plots[slot];
  if(!p?.plot||job.door!==p.plot.plotId)continue;
  if(job.phase==='requested')continue;
  if(job.phase==='building'){
   p.b={name:plans[job.kind].name+'施工中',use:'civic',projectId:'building',height:95}
  }else{
   const plan=plans[job.kind];
   const buildingId='city-work:'+job.door+':'+job.number;
   const place=places.get(job.door);
   // An addressed build requires the matching live record. A replaced
   // occupant of this plot cannot supply its identity or elevator.
   if(plan.use&&((job.place&&(!place||job.place.buildingId!==buildingId))||
      (place&&(place.buildingId!==buildingId||place.sourcePlotId!==job.door||
       place.state==='removed'||!place.floorsKnown)))){
    p.b=null;continue
   }
   const floors=place?.floorsKnown?place.floors:workFloors(job.kind);
   const tower=plan.use?placeTower({buildingId,floors,use:plan.use,city:regionStyle(job.city)}):null;
   p.b=plan.use?{name:plan.name+' '+job.number+' 号',use:plan.use,floors,...(tower?{tower}:{}),
    ...(place?{buildingId,place}: {})}:null
  }
 }
}

// Prefer the block underfoot. Silver Ginkgo's original shops remain on
// their historical addresses, so also offer the nearest ward's side streets.
export function options(world,x,y,city){
 const i=Math.floor(x/840),j=streetRow(y);
 const near=wards.slice(city*30,city*30+30).sort((a,b)=>Math.hypot(a.i-i,a.j-j)-Math.hypot(b.i-i,b.j-j))[0];
 const list=[],seen=new Set();
 function add(u,v){
  const key=blockKey(u,v);
  if(seen.has(key))return;
  seen.add(key);
  const block=inspect(world,u,v);
  if(block?.city===city&&(block.road||block.lots.length))list.push(block)
 }
 add(i,j);
 for(let r=0;r<=5&&list.length<8;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
  if(Math.max(Math.abs(a),Math.abs(b))===r)add(near.i+a,near.j+b)
 }
 return list
}

export function workPanel({world,x,y,data,send,travel,select}){
 const city=nearestSeat(x,y),body=document.querySelector('#projects');
 body.replaceChildren();
 const add=(tag,text='',host=body)=>{
  const el=document.createElement(tag);el.textContent=text;host.append(el);return el
 };
 const jobList=Object.values(data.works||{}).filter(q=>q.city===city);
 const blocks=options(world,x,y,city);
 for(const q of jobList)if(!blocks.some(b=>b.key===q.key)){
  const item=inspect(world,q.i,q.j);if(item)blocks.push(item)
 }
 const district=add('select');district.setAttribute('aria-label','选择施工街区');
 for(const block of blocks)add('option',block.name+' · '+block.i+' / '+block.j,district).value=block.key;
 if(blocks.some(b=>b.key===select))district.value=select;
 const rows=add('div'),result=add('p');
 if(!blocks.length){result.textContent='周围为专用设施，请到其他街区查看';return}
 const submit=async args=>{
  for(const b of rows.querySelectorAll('button'))b.disabled=true;
  const reply=await send(args);
  if(reply?.me){workPanel({world,x,y,data:reply,send,travel,select:args.i!=null?blockKey(args.i,args.j):+district.value});return}
  result.textContent=reply?.error||'正在同步，请重试';
  for(const b of rows.querySelectorAll('button'))b.disabled=false
 };
 function render(){
  const {i,j,lots,key,road}=blocks.find(b=>b.key===+district.value);
  rows.replaceChildren();result.textContent='';
  add('button','去街段现场',rows).onclick=()=>travel({i,j,door:'stop'+key,name:'施工街区'});
  function line(slot,title,kinds){
   const box=add('article','',rows);
   const record=data.works?.[workId(key,slot)];
   add('b',title,box);
   const args={i,j,slot};
   if(record&&record.phase!=='done'){
    add('p',plans[record.kind].name+' · '+(record.phase==='requested'?'待派工':'施工中')+' · '+record.builder,box);
    if(record.phase==='requested'&&!data.firms[data.me.firm]?.publicOffice&&data.firms[data.me.firm]?.city===city&&data.firms[data.me.firm]?.sector===0){
     add('button','路政派工',box).onclick=()=>submit({...args,op:'dispatch',number:record.number})
    }
    return
   }
   if(record)add('p',plans[record.kind].name+'已竣工 · '+record.authority,box);
   const kind=add('select','',box);
   kind.setAttribute('aria-label',title+'用途');
   for(const k of kinds){
    const q=plans[k];
    add('option',q.name+' · '+q.cost+' 元 · '+q.minutes+' 游戏分钟',kind).value=k
   }
   add('button','提交申请并出资',box).onclick=()=>submit({...args,op:'apply',kind:kind.value,revision:record?.number??0})
  }
  if(road)line(4,'南北支路 · 两个路口之间',[road]);
  for(const {slot,lot} of lots){
   line(slot,['西北','东北','西南','东南'][slot]+'地块 · '+(lot.name||'可建设空地'),
    lot.use?['remove']:Object.keys(plans).filter(k=>plans[k].use))
  }
 }
 district.onchange=render;render()
}
