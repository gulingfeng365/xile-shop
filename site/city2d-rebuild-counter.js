import {hallId} from './city2d-rebuild-native.js';
// Rebuilt rooms are physical locations. Only the original venue registry
// can designate a school, business, institution or service post. Never set
// the legacy locationId, room, counter presence, ownership or customer data.
import {isRetailStore} from './city2d-rebuild-services.js';
import {metre} from './city2d-grid.js';
import {sameRevision} from './city2d-map-contract.js';
import {contains} from './city2d-rebuild-block.js';
import {floorClear} from './city2d-rebuild-physics.js';
import {address,industries,towns} from './city2d-jobs.js';
import {schools} from './city2d-schools.js';
import {post} from './city2d-service.js';
import {landmarks} from './city2d-institutions.js';
import {stacks} from './city2d-reading.js';

const serviceRooms=[
  'counter','registration','reception','till','checkout','produce','information','timetable','ticketing','dispatch',
  'office','production','sales','tenant','library','reading','consult','triage','pharmacy',
  'training','practice','advice','hearing','seminar','classroom','small-classroom','graduate',
  'research','lab','art','science','assembly','studio','exhibition','gym','design','quality'
];
const priority=new Map(serviceRooms.map((kind,i)=>[kind,i]));
const homeLabels={living:'客厅',bedroom:'卧室',kitchen:'厨房',study:'书房'};
const pointEqual=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
const municipal=['municipal-service','community-police-service','judicial-public-service',
  'finance-service','hospital-outpatient-and-ward','university','food-retail-production',
  'manufacturing-workshop','freight-logistics-terminal','construction-service',
  'produce-market-agricultural-service','media-cultural-service'];

// Ignore display names and unregistered xlb-* designs when choosing business
// actions. The same public floor design can serve many unrelated addresses.
function registry(b) {
  const {source:s,id,name,spec}=b;
  if(!s||id.startsWith('xlb-'))return null;
  const {city,sector,branch,schoolIndex,schoolStage,officeCode}=s;
  const validCity=Number.isInteger(city)&&!!towns[city];
  if(s.core===true) {
    if(id==='bank'&&spec.type==='finance-service')return {kind:'bank'};
    if(id==='shop'&&spec.type==='supermarket')return {kind:'shop'};
    if(id==='school'&&spec.type==='lower-secondary-school'&&city===0)return {kind:'school',city};
    return null;
  }
  if(spec.cityHall&&((spec.type==='airport'&&s.terminalMode==='航空')||
      (spec.type==='terminal'&&s.terminalMode==='高铁')))return {kind:'hall',mode:s.terminalMode};
  if(officeCode!=null){
    const office=landmarks.find(q=>q.id===id&&q.code===officeCode&&q.name===name);
    return office&&spec.type==='institutional-'+officeCode?{kind:'directory',office}:null;
  }
  if(!validCity)return null;
  if(Number.isSafeInteger(schoolIndex)){
    const q=schools[schoolIndex];
    return spec.use==='education'&&q?.id===id&&q.city===city&&q.stage===schoolStage
      ?{kind:'school',city}:null;
  }
  if(branch===1||branch===2){
    return post(city,branch).id===id&&spec.use==='civic'?{kind:'post',city}:null;
  }
  if(!Number.isSafeInteger(sector)||!industries[sector])return null;
  const door=address(city,sector);
  if(door.id===id&&door.name===name&&municipal[sector]===spec.type&&industries[sector].use===spec.use)
    return {kind:'district',city,sector};
  // A mapped support site may open its city's job directory, never claim the
  // canonical firm's inventory, medical authority or equipment cabinet.
  return id==='road-'+s.lotId&&Number.isSafeInteger(s.lotId)?{kind:'support',city,sector}:null;
}

function location(visit,pose) {
  const {x,y,plan,spec,visibleUnits,level}=pose;
  const near=visit.near(),home=spec.kind==='housing';
  const allowed=r=>Object.hasOwn(r,'unit')&&visibleUnits.includes(r.unit??'home');
  if(home){
    const room=plan.rooms.find(r=>allowed(r)&&homeLabels[r.kind]&&contains(r.rect,x,y));
    if(room)return {id:'counter-open',label:'住房信息',room,unit:room.unit??'home'};
    const target=plan.rooms.find(r=>allowed(r)&&r.kind==='living');
    return target?{id:'counter-go',label:'去客厅',point:target.point}:null;
  }
  if(near?.kind==='exit'&&level===1)return {id:'counter-guide',label:'本楼导览'};
  const rooms=plan.rooms.filter(r=>priority.has(r.kind));
  const room=rooms.find(r=>contains(r.rect,x,y))??rooms.find(r=>
    near?.kind==='room'&&r.id===near.room&&Math.hypot(r.door[0]-x,r.door[1]-y)<=metre&&
    floorClear(spec,plan,[x,y],r.door));
  if(room)return {id:'counter-open',label:'查看'+room.label,room};
  let target;
  for(const r of rooms)if(!target||priority.get(r.kind)<priority.get(target.kind))target=r;
  return target?{id:'counter-go',label:'去'+target.label,point:target.point}:null;
}
function sameVenue(venue,b){
  const q=venue?.measured;
  return venue?.plotId===hallId(b.id)&&q?.id===b.id&&q.district===b.district&&q.spec?.type===b.spec.type&&
    q.spec.levels===b.spec.levels&&pointEqual(q.point,b.point)&&venue.use===b.spec.use&&
    !venue.closed&&!venue.site&&['city','sector','schoolIndex','officeCode','branch'].every(key=>
      b.source?.[key]==null||venue[key]===b.source[key]);
}
function adjacentRooms(state) {
  const {plan,spec}=state.pose;
  if(spec.kind!=='service')return [];
  const byKind=new Map();
  for(const room of plan.rooms)if(priority.has(room.kind)&&room.kind!==state.action.room?.kind)
    if(!byKind.has(room.kind))byKind.set(room.kind,{label:room.label,point:room.point,kind:room.kind});
  return [...byKind.values()].sort((a,b)=>priority.get(a.kind)-priority.get(b.kind));
}

// .actions() is used every frame and performs no I/O. A counter-go point is
// only a walking target. Opening anything requires a second explicit action,
// a fresh position receipt and, for housing, the same room in the grant.
export function createRebuildCounter({session,identity,venue,open}) {
  let pending=false;
  function state(){
    if(!session||session.locked()||session.scene()!=='floor'||!/^[a-f0-9]{64}$/.test(session.scope)||
        identity()!==session.scope)return null;
    const visit=session.floor(),b=session.lot(),pose=visit?.pose();
    if(!pose||!b||b.spec.type!==pose.spec.type)return null;
    const v=venue(b.id);
    if(!sameVenue(v,b))return null;
    const action=location(visit,pose);
    return action?{visit,b,v,pose,action}:null;
  }
  function actions() {
    const a=state()?.action;
    if(!a)return [];
    return [{id:a.id,label:a.label,...(a.point?{point:a.point}:{})}];
  }
  async function act(id) {
    if(pending||!['counter-open','counter-guide'].includes(id))return false;
    const from=state();
    if(!from||from.action.id!==id)return false;
    const {visit,b,v,pose,action}=from;
    const {level,x,y}=pose,scope=session.scope,here=[x,y],{room,unit}=action;
    pending=true;
    try {
      const reply=await session.confirm();
      const p=reply?.pose;
      if(!p||scope!==reply.scope||!sameRevision(p.pin,session.pin)||
         p.scene!=='indoor'||p.door!==b.id||p.level!==level||p.district!==b.district||
         !pointEqual(p.point,here)||!Number.isSafeInteger(p.seq)||
         (unit&&(!Array.isArray(reply.units)||!reply.units.includes(unit)))||
         !floorClear(pose.spec,pose.plan,here))return false;
      function current(){
        try {
          const q=state(),saved=session.saved();
          return q?.visit===visit&&q.b===b&&q.v===v&&session.scope===scope&&q.pose.level===level&&
            q.pose.x===x&&q.pose.y===y&&q.action.id===id&&q.action.room?.id===room?.id&&
            q.action.unit===unit&&sameRevision(p.pin,session.map.pin())&&saved?.scene==='indoor'&&
            saved.door===b.id&&saved.district===b.district&&saved.level===level&&saved.seq===p.seq&&
            sameRevision(saved.pin,p.pin)&&pointEqual(saved.point,here);
        }catch{return false}
      }
      if(!current())return false;
      const request={door:b.id,name:b.name,level,room,unit,venue:v,spec:pose.spec,place:reply.place,
        registry:room&&!unit?registry(b):null,targets:adjacentRooms(from)};
      return (await open(request,current))!==false;
    } catch {return false}
    finally {pending=false}
  }
  return Object.freeze({actions,act});
}

// Reuse the existing game modal. All outbound operations are original menu
// callbacks, never commands. The host owns the live account and each service's
// eligibility checks. Revisiting a button after leaving a room does nothing.
const openCounterViews=new WeakMap();
export function openRebuildCounter(request,current,ui) {
  const {modal,button,clearInput,walk,dialogAt,society,retail,library,directoryPanel}=ui;
  const doc=modal.ownerDocument,win=doc.defaultView;
  if(doc.hidden||!current()||modal.open)return false;
  openCounterViews.get(modal)?.();
  const {door,name,level,room,unit,spec,venue,registry:r,targets}=request;
  const element=id=>doc.getElementById(id);
  const title=element('title'),body=element('body'),actions=element('rides'),link=element('visit');
  clearInput();actions.replaceChildren();
  link.hidden=true;link.removeAttribute('href');
  title.textContent=name+' · '+level+' 层 · '+(unit?homeLabels[room.kind]:room?.label??'楼层导览');
  const lines=[];
  let active=true;
  function cleanup(){
    if(!active)return;
    active=false;
    win?.removeEventListener?.('xile-npc-communication-scope',invalidate);
    doc.removeEventListener?.('visibilitychange',onVisibility);
    modal.removeEventListener?.('close',onClose);
    if(openCounterViews.get(modal)===cleanup)openCounterViews.delete(modal);
  }
  function invalidate(){
    if(!active)return;
    // The original scope signal also covers CID/generation changes. Do not
    // leave a rendered private room/unit or earlier counter record visible
    // just because no old action is clicked.
    cleanup();
    if(!modal.open)return;
    title.textContent='楼层信息';
    body.textContent='身份或位置已变更，原楼层资料已隐藏。请回到相应合法位置重新查看。';
    actions.replaceChildren();link.textContent='';link.hidden=true;link.removeAttribute('href');
  }
  function onVisibility(){if(doc.hidden||!current())invalidate()}
  function onClose(){if(!modal.open)cleanup()}
  function add(label,run){
    const choice=button(label,()=>{
      if(!active||!modal.open||!actions.contains(choice))return;
      if(doc.hidden||!current()){invalidate();return;}
      run();
    });
    actions.append(choice);
  }
  function leave(fn){cleanup();modal.close();fn()}
  function office(label,section){
    add(label,()=>leave(()=>society(r.city,r.sector,undefined,section)));
  }
  const {place}=request;
  if(!unit&&level===1&&place?.kind==='business')lines.push(place.label,place.detail,place.status);
  if(!unit&&level===1&&((spec.type==='municipal-service'&&place?.kind==='municipal')||
      (spec.type==='civic'&&place?.kind==='reception'))){
    lines.push(place.label,place.status);
    for(const {href,label} of place.links??[]){
      if(href==='/elections'||href==='/city-hall')add(label,()=>leave(()=>modal.ownerDocument.defaultView.location.assign(href)));
    }
  }
  if(unit){
    lines.push((unit==='home'?'家':unit+' 室')+' · 套内 '+spec.unitM2.toFixed(1)+' 平方米 · '+spec.bedsPerUnit+' 个床位。');
    add('查看我的家',()=>leave(()=>dialogAt('home')));
  }else if(!room){
    lines.push(spec.label+' · 共 '+spec.levels+' 层。'+(targets.length?'选择本层房间步行前往，到达后可查看服务。':'本层没有公共办事窗口。'));
  }else{
    lines.push(room.label+' · '+(room.rect[2]*room.rect[3]/metre**2).toFixed(1)+' 平方米。');
    if(r?.kind==='hall')lines.push('请前往原站核实实时班次、余票和登乘手续。');
    if(r?.kind==='bank')add('查看原耽银行',()=>leave(()=>dialogAt('bank')));
    if(r?.kind==='shop')add('查看超市商品',()=>leave(()=>dialogAt('shelf')));
    if(r?.kind==='directory'){
      const {office:o}=r;
      lines.push('查询机构及下属单位。');
      directoryPanel(actions,o.code);
      link.hidden=false;link.href=o.link;
      link.textContent=({assembly:'前往议会',president:'查看政治 NPC 名册',government:'前往市政厅'})[o.code];
    }
    if(r?.kind==='post')add('联合勤务',()=>leave(()=>society(r.city,0,undefined,8)));
    if(r?.kind==='school') {
      add('学籍与升学',()=>leave(()=>society(r.city,5,undefined,11)));
      if(level===3&&['reading','library'].includes(room.kind)&&library)
        stacks.forEach(({label},i)=>add(label+'书架',()=>leave(()=>library(venue,i,current))));
    }
    if(r?.kind==='district'||r?.kind==='support'){
      const district=r.kind==='district';
      if(district&&r.sector===4)office('医院护理与公共服务',5);
      if(district&&r.sector===5)office('学籍与升学',11);
      if(district&&r.sector===10)office('逛菜市场',5);
      if(district&&r.sector===1)office('联合勤务',8);
      if(district&&r.sector<3)office('查看案件',4);
      if(r.sector!==6){
        office('岗位与企业',1);
        if(district&&r.sector>=3)office('查看经营',2);
      }
    }
    if(isRetailStore(spec)&&level===1&&r?.kind!=='shop'){
      const q={...retail(venue)};
      if(q?.id===door&&q.body)lines.push(q.body);
      if(q?.mode==='firm-food'&&q.id===door&&r?.sector===6&&q.city===r.city&&
          Number.isSafeInteger(q.index)&&q.index>=0) {
        add('查看本店正式经营记录',()=>{
          const latest=retail(venue);
          if(latest?.mode!=='firm-food'||latest.id!==door||latest.city!==q.city||latest.index!==q.index){
            body.textContent='本址企业登记已变化，请重新查看。';return;
          }
          leave(()=>society(q.city,6,q.index,2));
        });
        if(q.offer&&typeof ui.shopOffers==='function'&&ui.shopOfferReady?.(q.offer)===true)
          add('查看本店购买报价',()=>{
            const latest=retail(venue);
            if(latest?.mode!=='firm-food'||latest.id!==door||latest.city!==q.city||latest.index!==q.index||
               !ui.shopOfferReady(q.offer)){
              body.textContent='本址企业登记、身份或报价已变化，请重新查看。';return;
            }
            leave(()=>ui.shopOffers(q.offer));
          });
      }
    }
    if(!r&&lines.length===1)lines.push('此处尚无已核验的办事窗口。');
  }
  for(const target of targets)add('去'+target.label,()=>leave(()=>walk(target.point)));
  body.textContent=lines.join('\n');
  modal.showModal();
  openCounterViews.set(modal,cleanup);
  win?.addEventListener?.('xile-npc-communication-scope',invalidate);
  doc.addEventListener?.('visibilitychange',onVisibility);
  modal.addEventListener?.('close',onClose);
  return true;
}
