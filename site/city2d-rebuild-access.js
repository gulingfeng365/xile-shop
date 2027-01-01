// The compact street sign and its directory share one physical location.
// Search and wayfinding only reference public doors in the signed map.
import {metre} from './city2d-grid.js';
import {roadAt,addressOf} from './city2d-rebuild-place-roads.js';
import {businessAt} from './city2d-rebuild-place-centres.js';
import {airPin,nearestSites} from './city2d-rebuild-air-sites.js';
import {sameRevision,buildingSpace} from './city2d-map-contract.js';
import {streetPopulationText} from './city2d-rebuild-population.js';
import {cardSummary,bookSummary} from './city2d-rebuild-pay.js';
import {fareKinds,quoteRide,fareDescription,monthlyLimit,transferMs} from './city2d-rebuild-fares.js';

const el=(tag,cls,text)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(text!=null)node.textContent=text;
 return node;
};
const tap=(cls,text,fn,id)=>{
 const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);
 if(id)b.dataset.placeAction=id;
 return b;
};
const km=m=>m>=1000?(m/1000).toFixed(m>=10000?1:2)+' 公里':Math.ceil(m)+' 米';
const clear=el=>el.replaceChildren();
const publicLinks=new Set(['/elections','/city-hall']);
const cities=new Set(['bus','tram','metro']);
// A directory hit is only a reference. Resolve the exact public door
// inside the already resident signed geometry, without loading a shard or
// reading a private unit. A missing match must not prevent navigation.
export function doorBuildingArea(session,q){
 try{
  const {world,map,pin}=session;
  if(!sameRevision(pin,map.pin())||!sameRevision(pin,world.pin())||
     !world.area().districts.has(q.district)||map.view().districtFor(q.id)!==q.district||
     !Array.isArray(q.point)||
     q.point.length!==2||!q.point.every(Number.isFinite))return '';
  const hits=world.nearby(q.point,1).filter(({row:b})=>b.spec&&b.id===q.id&&b.district===q.district&&
   b.point[0]===q.point[0]&&b.point[1]===q.point[1]);
  if(hits.length!==1)return '';
  const lot=hits[0].row;
  return formatDoorArea(lot,q);
 }catch{return ''}
}
function formatDoorArea(lot,q){
  if(q.settlementId!==undefined&&q.settlementId!==lot.settlementId||
     ['type','kind','use'].some(k=>q[k]!==undefined&&q[k]!==lot.spec[k]))return '';
  const {footprintM2,levels,grossM2}=buildingSpace(lot);
  if(!Number.isFinite(footprintM2)||footprintM2<=0||!Number.isFinite(grossM2)||
     Math.abs(footprintM2*levels-grossM2)>1e-6)return '';
  return '占地 '+footprintM2.toFixed(1)+' ㎡ · '+levels+' 层 · 总楼面 '+grossM2.toFixed(1)+' ㎡'
}

// A search response contains a reference, not geometry. Resolve only the
// requested public door, never change the active scene or open a private unit.
function publicDoorReference(session,q){
 try{
  const {map,world,pin}=session;
  return sameRevision(pin,map.pin())&&sameRevision(pin,world.pin())&&
   map.view().districtFor(q.id)===q.district&&typeof q.district==='string'&&
   typeof q.settlementId==='string'&&['housing','service'].includes(q.kind)&&
   typeof q.type==='string'&&typeof q.use==='string'&&
   Array.isArray(q.point)&&q.point.length===2&&q.point.every(Number.isFinite)
 }catch{return false}
}
async function resolveDoorArea(session,q){
 const {pin,map}=session,view=map.view();
 const lot=await session.destination(q.id);
 if(!publicDoorReference(session,q)||view!==map.view()||!sameRevision(pin,session.pin)||
    !lot?.spec||lot.id!==q.id||lot.name!==q.name||lot.district!==q.district||
    lot.point?.[0]!==q.point[0]||lot.point?.[1]!==q.point[1])return '';
 return formatDoorArea(lot,q);
}

export function locateSign(world,point){
 const road=roadAt(world,point);
 const nearby=world.nearby(point,17*metre).filter(v=>v.row.spec&&addressOf(v.row));
 const front=nearby[0]?.row,addr=front&&addressOf(front);
 const place=addr&&(!road||nearby[0].distance<metre*1.6)?addr:road;
 return {place,front,nearby,road,title:place?.street||'出行',where:place?
  [place.cityName,place.districtName,place.address||place.label].filter(Boolean).join(' · '):'附近地点'};
}

export function createStreetAccess({session,population,context,navigate,actions=()=>[],onOpen=()=>{}}){
 const {world}=session,{viewport,point}=context;
 const sign=tap('xl-sign','',open,'open');sign.id='xlStreetSign';sign.hidden=true;
 sign.setAttribute('aria-haspopup','dialog');
 const icon=el('span','xl-compass');
 icon.setAttribute('aria-hidden','true');
 const title=el('span','xl-sign-title');
 sign.append(icon,title,el('span','xl-sign-end','›'));
 const panel=el('dialog','xl-city');panel.id='xlCityGuide';
 panel.setAttribute('aria-labelledby','xlGuideTitle');sign.setAttribute('aria-controls',panel.id);
 const head=el('header','xl-header'),heading=el('h2',null,'街区与出行');
 heading.id='xlGuideTitle';
 const close=tap('xl-close','×',()=>panel.close(),'close');
 close.setAttribute('aria-label','关闭街区与出行');
 head.append(heading,close);
 const location=el('div','xl-where');
 const panes=el('nav','xl-panes'),body=el('div','xl-body');
 const status=el('div','xl-access-status');
 status.setAttribute('role','status');
 panel.append(head,location,panes,body,status);viewport.append(sign,panel);
 let serial=0,last='',shown='',here;
 panel.addEventListener('close',()=>{stopWatch?.();stopWatch=null;serial++;shown='';clear(body)});
 panel.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()});
 panel.addEventListener('click',e=>{if(e.target!==panel)return;
  const r=panel.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
 });
 const say=t=>{status.textContent=t||'';status.hidden=!t};
 const note=t=>el('p','xl-note',t);
 const section=t=>el('h3','xl-section',t);
 const row=(label,hint,onTap,id,flag='›')=>{
  const b=tap('xl-destination','',onTap,id),c=el('span','xl-dest');
  c.append(el('strong',null,label),el('small',null,hint));
  b.append(c,el('span','xl-cta',flag));
  return b;
 };
 async function go(id){
  if(!panel.open)return;
  panel.close();context.close();
  if(!await navigate(id))context.tell('当前无法核实完整步行路线。请先在「找地点」查看位置和换乘条件。');
 }
 let pendingArea=null,areaReads=0;
 // Both search surfaces share the same limit, including timed-out reads.
 // Returning a function keeps typing and listing free of district loads.
 function finderMeasure(q){
  if(!publicDoorReference(session,q))return;
  let view;
  try{view=session.map.view()}catch{return}
  const pin=session.pin;
  const valid=()=>view===session.map.view()&&sameRevision(pin,session.pin)&&publicDoorReference(session,q);
  return async()=>{
   if(!valid())return '';
   const local=doorBuildingArea(session,q);
   if(local)return local;
   if(areaReads>=2||typeof session.destination!=='function')return '';
   areaReads++;
   let timer;
   try{
    const job=resolveDoorArea(session,q).finally(()=>{areaReads--});
    const area=await Promise.race([job,new Promise(resolve=>{timer=setTimeout(()=>resolve(''),15000)})]);
    return valid()?area:'';
   }finally{clearTimeout(timer)}
  };
 }
 function withAreaLookup(rowEl,q){
  const wrap=el('div','xl-door-pair'),version=serial;
  const current=()=>panel.open&&serial===version&&body.contains(wrap);
  const measure=tap('xl-chip xl-measure','查面积',async()=>{
   if(!current()||measure.getAttribute('aria-disabled')==='true')return;
   if(pendingArea?.version===version){say('正在核对另一栋楼的面积，请稍候。');return}
   if(areaReads>=2){say('前面的楼门查询还未完成，请稍后重试。');return}
   if(!publicDoorReference(session,q)){say('地图已更新，请重新查找楼门。');return}
   const ticket={version};pendingArea=ticket;
   measure.setAttribute('aria-disabled','true');measure.textContent='核对中';
   say('正在读取这栋楼的地图数据…');
   let timer;
   try{
    // Keep counting an unfinished shared district read after a UI timeout.
    areaReads++;
    const job=resolveDoorArea(session,q).finally(()=>{areaReads--});
    const area=await Promise.race([job,
     new Promise(resolve=>{timer=setTimeout(()=>resolve(''),15000)})]);
    if(!current())return;
    if(!area||!publicDoorReference(session,q))throw Error('unverified door');
    rowEl.firstElementChild.append(el('small','xl-building-area',area));
    // A second Enter on this focused control must never start navigation.
    if(document.activeElement===measure){
     measure.textContent='已查';
     measure.setAttribute('aria-label',q.name+' · '+area);
     measure.addEventListener('blur',()=>measure.remove(),{once:true});
    }else measure.remove();
    say('');
   }catch{
    if(current())say('暂时查不到这栋楼的面积。可重试或直接导航。');
   }finally{
    clearTimeout(timer);
    if(pendingArea===ticket)pendingArea=null;
    if(current()&&!rowEl.querySelector('.xl-building-area')){measure.removeAttribute('aria-disabled');measure.textContent='重试'}
   }
  },'measure');
  rowEl.firstElementChild.setAttribute('aria-live','polite');
  measure.setAttribute('aria-label','查询'+q.name+'的建筑面积');
  wrap.append(rowEl,measure);
  return wrap;
 }
 function doorRow(q,distance){
  const place=q.place||addressOf(q);
  const label=place?.kind&&place.label?place.label+' · '+q.name:q.name;
  const hint=[place?.fullAddress||q.settlementName,typeof distance==='number'?'直线 '+km(distance):'',place?.detail]
   .filter(Boolean).join(' · ');
  const rowEl=row(label,hint,()=>go(q.id),'door','导航');
  const area=doorBuildingArea(session,q);
  if(area)rowEl.firstElementChild.append(el('small','xl-building-area',area));
  rowEl.dataset.destination=q.id;
  if(place?.kind)rowEl.dataset.placeKind=place.kind;
  if(!area&&!q.spec&&publicDoorReference(session,q)&&typeof session.destination==='function')
   return withAreaLookup(rowEl,q);
  return rowEl;
 }
 function nearby(){
  const form=el('form','xl-lookup'),query=el('input');
  query.type='search';query.placeholder='输入路名、楼号或地点';query.maxLength=80;
  query.setAttribute('aria-label','查街道和楼门');
  const search=el('button','xl-search','查找');search.type='submit';form.append(query,search);
  const results=el('section','xl-results'),detail=el('div','xl-chips');
  const lookup=async value=>{
   const term=value.trim();if(!term)return query.focus();
   const expected=++serial;query.value=term;search.disabled=true;
   say('正在核对楼门和路线…');clear(results);
   try{
    const found=await session.search(term);if(serial!==expected||!panel.open)return;
    const p=point();
    for(const [i,q] of found.entries()){
     if(i===1&&found[0].place?.kind==='business'&&q.place?.kind!=='business')results.append(section('周边配套'));
     results.append(doorRow(q,Math.hypot(q.point[0]-p[0],q.point[1]-p[1])/metre));
     if(q.place?.kind==='business'&&q.place.status)results.append(note(q.place.status));
    }
    say(found.length?'': '没找到匹配的楼门。也可以按街名查找人行道。');
    results.append(row('在「找地点」中查看',term,()=>{panel.close();context.find(term)},'more'));
   }catch{if(serial===expected)say('地点暂时无法核对，请稍后再试。')}
   finally{if(serial===expected)search.disabled=false}
  };
  form.onsubmit=e=>{e.preventDefault();void lookup(query.value)};
  for(const [label,term] of [['本街',here.place?.street],['商务中心','商务中心'],['政务服务','政务服务'],['商店','商店']]){
   if(term)detail.append(tap('xl-chip',label,()=>lookup(term)));
  }
  const centre=businessAt(session.pin,point());
  if(centre)results.append(row(centre.label,centre.detail,()=>lookup('商务中心'),'district','查看'));
  results.append(section('街边楼门'));
  const doors=here.nearby.slice(0,6);
  if(!doors.length)results.append(note('身边 17 米内没有登记楼门。试试查找道路或建筑名称。'));
  for(const {row:q,distance} of doors)results.append(doorRow(q,distance/metre));
  body.append(form,detail,results);
 }
 function travel(){
  const choices=actions();
  body.append(section('交通方式'));
  for(const a of choices)body.append(row(a.label,a.hint,()=>{
   panel.close();context.close();void a.start();
  },a.id,'打开'));
  if(!choices.length)body.append(row('查线路与换乘','选择站点后步行前往',()=>{panel.close();context.find('地铁')},'rail','查找'));
  if(sameRevision(session.pin,airPin)){
   body.append(section('附近通航点'));
   for(const {site,distanceM} of nearestSites(point(),3)){
    body.append(row(site.name,site.doorName+' · 直线 '+km(distanceM),()=>go(site.door),'pad','导航'));
   }
  }
 }
 function fare(){
  const labels=Object.entries(fareKinds);
  const card=el('section','xl-card');card.append(el('b',null,'市内交通卡'),el('span','xl-tag','试算'));
  const paid=el('strong',null,'每月 '+monthlyLimit+' 币封顶');
  card.append(paid,el('p',null,'公交、电车和地铁通用。跨方式 '+(transferMs/60000)+' 个交通运行分钟内减 1 币，每次付费可享一次。'));
  const box=el('div','xl-estimator');
  const list=el('select');list.setAttribute('aria-label','票种');
  for(const [key,label] of labels)list.append(new Option(label,key));
  const field=el('input');field.type='number';field.inputMode='decimal';field.value='12';field.min='.001';field.max='10000';field.step='.001';field.setAttribute('aria-label','行驶公里');
  const inputs=el('div','xl-tariff-row');inputs.append(list,field,el('span',null,'公里'));
  const result=el('output'),tip=note('');
  const calc=()=>{
   try{
    const q=quoteRide({mode:list.value,km:field.valueAsNumber});
    result.textContent=fareDescription(q);
    tip.textContent=list.value==='metro'?'站内换乘按乘车总里程算一次，每 10 公里 1 币，最多 5 币。':
     cities.has(list.value)?'按次试算，实际以运营线路的现行车票为准。':list.value==='rail'?'K102 试运行仍免费。这里显示普通铁路拟定价格。':
     list.value==='helicopter'?'原民用包机单独计费。':'城际票按整币向上取整，不计入市内交通卡月封顶。';
   }catch{result.textContent='请输入有效里程';tip.textContent='0.001 至 10,000 公里。'}
  };
  list.onchange=calc;field.oninput=calc;calc();
  box.append(section('单程费用试算'),inputs,result,tip);
  const billing=el('div','xl-bill-panel');
  body.append(card,billing,box,note('试算不扣款、不占座。购票以确认时显示的金额为准。'));
  const expected=serial;
  if(session.statement)void session.statement().then(q=>{
   if(!q||expected!==serial||!panel.open)return;
   billing.append(cardSummary(q,card),bookSummary(q));
   if(q.pending&&q.claim){
    const collect=tap('','领取待付班薪',async()=>{
     collect.disabled=true;
     let ok=false;
     try{ok=await session.claimWage(q.claim)}catch{}
     if(expected!==serial||!panel.open)return;
     if(ok){show(2);say('该班工资已记入游戏存款。')}
     else {say('未能入账，请核对账户后再试。');collect.disabled=false}
    },'claim');
    billing.prepend(collect);
   }
  }).catch(()=>{if(expected===serial)billing.append(note('本期交通卡暂时无法核对。'))});
 }
 async function civic(){
  const expected=serial;
  body.append(section('线上办事'));
  for(const [href,label,hint] of [['/city-hall','市政大厅','查看本市公共事务'],['/elections','选举服务','查看可参加的选举和资格']]){
   if(!publicLinks.has(href))continue;
   const a=el('a','xl-destination');a.href=href;
   const text=el('span','xl-dest');text.append(el('strong',null,label),el('small',null,hint));
   a.append(text,el('span','xl-cta','打开'));body.append(a);
  }
  body.append(note('选民资格和投票归属以选举服务的正式记录为准。'));
  say('正在查询本市政务地址…');
  const responses=await Promise.allSettled([session.search('选举服务'),session.search('政务服务')]);
  if(expected!==serial||!panel.open)return;
  const p=point(),seen=new Set();
  for(const q of responses.flatMap(v=>v.status==='fulfilled'?v.value:[])){
   const kind=q.place?.kind;
   if(!['municipal','reception'].includes(kind)||seen.has(q.id))continue;
   if(!seen.has(kind))body.append(section(kind==='municipal'?'本市选举服务入口':'本区政务接待'));
   seen.add(kind);seen.add(q.id);
   body.append(doorRow(q,Math.hypot(q.point[0]-p[0],q.point[1]-p[1])/metre));
  }
  say(responses.some(v=>v.status==='rejected')?'部分地点暂时查不到，请稍后再试。':seen.size?'':'暂未查到本地政务入口。');
 }
 let stopWatch;
 function pedestrians(){
  body.append(section('全国活动 · 匿名行人'),note('只显示能从住宅门口沿人行道走到公共场所的活动。匿名行人不能交谈、作证或交易。正式居民单独显示。'));
  const strip=el('div','xl-people-switch'),statusBox=note('');
  const hint=note('');
  statusBox.setAttribute('aria-live','polite');
  for(const [key,title] of [['live-v1','实时'],['historical-v1','历史快照'],['off','关闭']]){
   const b=tap('',title,()=>population.setMode(key),'people-'+key);
   b.dataset.choice=key;strip.append(b);
  }
  body.append(strip,statusBox,hint);
  stopWatch=population.watch(info=>{
   for(const b of strip.children)b.setAttribute('aria-pressed',String(info.mode===b.dataset.choice));
   statusBox.textContent=streetPopulationText(info);
   hint.textContent=info.mode==='historical-v1'?'历史快照停在封存时刻。行人的位置由当时的活动计划推算。':
    info.mode==='live-v1'?'资料超过 5 个游戏分钟就停止显示。未确认的工作地点不参与投影。':'';
  });
 }
 const tabs=[['附近',nearby],['出行',travel],['票价',fare],['政务',civic]];
 if(population)tabs.push(['行人',pedestrians]);
 panes.style.gridTemplateColumns='repeat('+tabs.length+',minmax(0,1fr))';
 function show(i){
  stopWatch?.();stopWatch=null;
  serial++;clear(body);say('');panel.scrollTop=0;
  [...panes.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  tabs[i][1]();
 }
 tabs.forEach(([label],i)=>panes.append(tap('',label,()=>show(i),'tab-'+i)));
 function open(){
  if(panel.open||session.scene()!=='street'||session.locked())return;
  const p=point();if(!world.ready(...p))return;
  onOpen();here=locateSign(world,p);location.textContent=here.where;
  show(0);panel.showModal();
 }
 function refresh(p,on=true){
  if(!on){
   if(panel.open)panel.close();
   sign.hidden=true;last='';return;
  }
  if(!world.ready(...p))return;
  const key=Math.floor(p[0]/(2*metre))+'/'+Math.floor(p[1]/(2*metre));
  if(key===last&&!sign.hidden)return;
  last=key;
  const place=locateSign(world,p);
  if(place.where!==shown||sign.hidden){
   sign.title=place.where+' · 街区与出行';sign.setAttribute('aria-label',sign.title);
   title.textContent=place.title;shown=place.where;
  }
  sign.hidden=false;
 }
 return {refresh,open,finderMeasure,visible:()=>panel.open,dispose(){if(panel.open)panel.close();sign.remove();panel.remove()}};
}
