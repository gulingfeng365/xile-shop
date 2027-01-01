import {bindCaseTiming,finishDispatch,finishPlayerInjuries} from './world63-case-timing.mjs';
import {mountedQuery,prepareArmoryField} from './world63-armory-field.mjs';
import {municipalAction,municipalView} from './world63-municipal-formal.mjs';
import {highwayEnabled} from './highway-authority.mjs';
import {farmAction,farmAllowed} from './world63-farm-trade.mjs';
import {ordinarySeatRecoveryAvailable,mayStopOrdinaryCar,stagedParkingMapWitness,readReviewedMapParkingFoot,reviewedMapFootSource} from '../map-versioning/rebuild/official/registered-park-handoff.mjs';
import {combineStaticMotionFences} from './world63-static-motion-release-adapter.mjs';
import {currentExamCancellation} from './world63-exam-cancel.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {prepareVehicleWaterActionWorld} from './world63-vehicle-water-map.mjs';
import {waterCommandFence} from './world63-vehicle-water-presence-fence.mjs';
import {formalHighSpeedBoard} from './rail-life.mjs';
import {hasRailwayRoleBinding,railwayRoleBinding,sameRailwayRole,railMotionProtocol} from '../../site/city2d-rail-resume.js';
import {homeMarketView} from './home-market.mjs';
import {keepOfficialPayEvidence} from './world63-official-pay-evidence.mjs';
import {continuationBlocked,continuationBlockedMessage,world63LifePolicy} from './world63-life-policy.mjs';
import {beginWorld63LifeCommit,finishWorld63LifeCommit} from './world63-life-growth-admission.mjs';
import {existingWorld63,validWorld63,xlGearEntry,xlGearSession,xlGearTake} from './world63-boundary.mjs';
import {readOfficialInventory} from '../../site/xile-owned-inventory.mjs';
import {admittedWorldClock,trafficClockProjection} from './world-clock-contract.mjs';
import {rotateIsolatedRelayIfNeeded} from '../freedom/shark/event-archive.mjs';
import {readEmploymentHistory} from '../freedom/shark/employment-history.mjs';
import {projectFarmTrial,farmTrialConfig,farmPlotSite} from './farm-trial.mjs';
import {farmPresenceSite,indoorFarmTrialId} from '../../site/city2d-farm-sites.js';
import {cultureView} from './culture.mjs';
import {readRecentLineage,recentAppointmentOutcomes,recordSocietyReceipt} from '../freedom/shark/world-events.mjs';
import {dueForCustody} from './npc-property.mjs';
import {statute} from './statutes.mjs';
import {caseDesk} from './legal.mjs';
import {presence,walkingPresenceSince} from './presence.mjs';
import {formalManufacturingPresenceEntry,captureManufacturingPresence,matchingManufacturingEntry,readManufacturingPresence} from './world63-manufacturing-presence.mjs';
import {verifiedParkingResume} from './world63-vehicle-parking.mjs';
import {readState,writeState} from './storage.mjs';
import {create,advance,act,view,RuleError} from './model.mjs';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function hash(token){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}
export async function readClock(env){
 let t;
 try{
  const res=await env.WORLD_CLOCK.fetch(new Request('https://xn--fjqs1p.shop/api/world/clock'));
  if(!res.ok)throw new Error('clock status');
  t=await res.json()
 }catch(cause){
  // Keep upstream transport and JSON errors distinct from bad client commands.
  throw new Error('clock',{cause})
 }
 return admittedWorldClock(t,{dual:env.SOCIETY==='sandbox'&&env.WORLD63_DUAL_PHASE==='isolated-v1'||
   env.SOCIETY==='enabled'&&env.WORLD63_DUAL_PHASE==='cutover-v1'});
}
export async function sample(env){
 const {worldMs,paused,calendar}=await readClock(env);
 return {now:worldMs,paused,...(calendar?{calendar}:{})}
}
// Request-local elapsed time only. The Worker clock advances across I/O.
// Aggregate retries without publishing any command, actor or state data.
function xlGearTiming(start=performance.now()){
 const totals=new Map();
 return {
  mark(stage){
   const end=performance.now();
   totals.set(stage,(totals.get(stage)??0)+Math.max(0,end-start));
   start=end;
  },
  get active(){return totals.has('state')||totals.has('reuse')},
  header(){
   return Array.from(totals,([stage,ms])=>'gear-'+stage+';dur='+Math.round(ms)).join(', ');
  }
 };
}

export async function processWorld(env,user=null,command=null,focus,policeFeed=false,gearTimer=null,initialRow=null){
 const lifeRule=env[existingWorld63]===true?world63LifePolicy:null;
 const cultureEnabled=env.SOCIETY==='sandbox'&&env.SOCIETY_CULTURE==='isolated';
 const homeMarketEnabled=env[existingWorld63]===true||env.SOCIETY==='sandbox'&&env.SOCIETY_HOME_MARKET==='isolated'&&!env[existingWorld63];
 const farmEnabled=env.SOCIETY==='sandbox'&&env.SOCIETY_FARM==='isolated';
 if(command?.type==='farmTrial'&&!farmEnabled)throw new RuleError('此环境未开放农业示范');

 if((command?.type==='culture'||command?.type==='association'&&['reprint','reviewDraft','reviewPublish','reviewWithdraw'].includes(command.op))&&!cultureEnabled)throw new RuleError('当前没有隔离阅览架');
 const db=env.XILE_DB;
 const query=(sql,...args)=>db.prepare(sql).bind(...args);
 const manufacturingPresence=matchingManufacturingEntry(env[formalManufacturingPresenceEntry],user,command,env[existingWorld63]===true)??await captureManufacturingPresence(query,user,command,env[existingWorld63]===true);
 for(let attempt=0;attempt<5;attempt++){
  let row;
  // A conflicting attempt can mutate its row. Always retry from storage.
  try{row=attempt===0&&initialRow?initialRow:await readState(db)}catch(cause){throw new Error('state',{cause})}
  // For an already authenticated armory command, the idempotency lookup
  // and the clock are independent. Read after this attempt's world state,
  // never reuse either across a CAS retry. Position checks still run later.
  const admitted=env[existingWorld63]&&validWorld63(row.state)&&Object.hasOwn(row.state.people??{},user);
  const directGear=env[existingWorld63]===true&&user&&command?.type==='armory'&&
   ['issue','equip','stow','unequip','reload','fire'].includes(command.op)&&
   typeof command.request==='string'&&admitted;
  if(directGear)gearTimer?.mark(row===initialRow?'reuse':'state');
  // The farm projection needs only the immutable initialization receipt
  // and this attempt's admitted player. Settle it before advancing the
  // world. A missing scope stays missing, and retries re-read everything.
  const readFarmScope=async()=>user&&env[existingWorld63]&&await farmAllowed(env,user)?
   await world63VisualReturnScope(db,user,row.state.people[user]):null;
  // Observe errors immediately but keep clock, pause and admission errors
  // first. A paused action does not wait for this optional projection.
  const gearScope=directGear?readFarmScope().then(value=>({value}),error=>({error})):null;
  const [clock,gearReceipt]=directGear?await Promise.all([
   readClock(env),query('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?',user,command.request).first()
  ]):[await readClock(env),null];
  const {worldMs:now,paused,calendar}=clock;
  if(paused&&command)throw new RuleError('世界时钟已暂停');
  if(env[existingWorld63]&&!admitted)
   throw new RuleError('全国世界或角色尚未建立，未写入数据');
  const scopeResult=directGear?await gearScope:null;
  gearTimer?.mark('preflight');
  if(scopeResult&&'error' in scopeResult)throw scopeResult.error;
  const farmScope=directGear?scopeResult.value:await readFarmScope();
  const farmAccess=farmScope?{scope:farmScope}:farmEnabled&&!env[existingWorld63]?{sandbox:true}:null;
  if(farmAction(command)&&(!farmAccess||farmScope&&command.scope!==farmScope))
   throw new RuleError('请核对农场权限与当前角色');
  if(['vehicleWater','vehicleParking'].includes(command?.type)){
   const scope=env[existingWorld63]&&user?await world63VisualReturnScope(db,user,row.state.people[user]):null;
   if(!scope||scope!==command.scope)throw new RuleError('请核对正式角色及登记车辆');
  }
  if(municipalAction(command)){const scope=env[existingWorld63]&&user?await world63VisualReturnScope(db,user,row.state.people[user]):null;if(!scope||scope!==command.scope)throw new RuleError('正式角色已变化，请重新核对办件');}
  if(env[existingWorld63]&&command?.type==='homeMarket'){
   const scope=await world63VisualReturnScope(db,user,row.state.people[user]);
   if(!scope||scope!==command.scope)throw new RuleError('角色已变化，请重新核对住房报价')
  }
  if(env[existingWorld63]&&command?.type==='attemptSpecial')throw new RuleError('正式街区须先核实实际车辆；此车型演练只在隔离试玩版开放。');
 if(env[existingWorld63]&&command?.type==='highway'&&command.op==='board')
  throw new RuleError('正式车辆须从实际车门上车。');
  if(continuationBlocked(lifeRule)&&command?.type==='continueLife')throw new RuleError(continuationBlockedMessage);
  const s=row.state??create(now),before=s.tick,shipments=s.shipments;
  const lifeBefore=lifeRule&&!paused?beginWorld63LifeCommit(s):null;
  if(!cultureEnabled&&command?.type==='association'&&command.op==='buy'&&
     s.associations?.find(g=>g.id===command.group)?.issues.some(q=>q.id===command.issue&&q.sourceEdition!=null))
   throw new RuleError('当前没有隔离发行服务');
  if(!paused&&row.version&&now<s.now)throw new Error('clock behind persisted world');
  const observers=new Map();
  if(!paused){
   for(const [index,npc] of s.npcs.entries()){
    const c=npc.armory?.case;
    if(!c?.criminal||!dueForCustody(c,now))continue;
    const {x,y}=c.target;
    const rows=await query('SELECT actor,x,y FROM society_presence WHERE room=? AND vehicle=0 AND seen>? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? LIMIT 64',
     c.room,Date.now()-3000,x-195,x+195,y-195,y+195).all();
    observers.set(index,rows.results);
   }
  }
  if(!paused){
   for(const [actor,person] of Object.entries(s.people||{})){
    if(!person?.armory?.case||person.armory.case.stage==='criminalHold')continue;
    const at=await query('SELECT room,x,y FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?',actor,walkingPresenceSince()).first();
    if(at)person.armory.lastSpot={room:at.room,x:at.x,y:at.y,at:now};
   }
  }
  // An idle map may still send a pursuit heartbeat after the expiry deadline.
  gearTimer?.mark('world');
  const pursuitBefore=env[existingWorld63]===true&&command?.type==='armory'&&command.op==='police'
   ?s.people[user]?.armory?.case:null;
  // A successful surrender cannot also take return fire in its own tick.
  // Validation failures abort the whole transaction. A replay cannot claim protection.
  const priorCase=s.people[user]?.armory?.case;
  const surrender=env[existingWorld63]===true&&command?.type==='armory'&&command.op==='surrender';
  const surrenderReceipt=surrender?await query('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?',user,command.request).first():null;
  if(env[existingWorld63]===true)bindCaseTiming(s,clock,surrender&&!surrenderReceipt?s.people[user]:null);
  const courtChanged=!paused&&advance(s,now,observers,{formalWorld63:env[existingWorld63]===true});
  let delta=0,replay=false,payout,parkingFence,stagedParkFoot;
  if(command){
   const receipt=directGear?gearReceipt:surrenderReceipt??await query('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?',user,command.request).first();
   if(receipt&&receipt.command!==JSON.stringify(command))throw new RuleError('请求编号已被使用');
   if(env[existingWorld63]===true&&command.type==='exam'&&command.op==='cancel'){
    const actor=s.people[user],scope=await world63VisualReturnScope(db,user,actor);
    if(!scope||scope!==command.scope)throw new RuleError('请刷新页面，重新核对当前角色和试卷。');
    if(!receipt&&!currentExamCancellation(actor?.exam,command,scope))throw new RuleError('原岗位考核已变化，请重新查看当前试卷。');
   }
   // Authenticate the existing passage even for a repeated request. No client
   // scope, new receipt or historical identity is manufactured on a replay.
   const railActor=command.type==='railLife'&&!['lighter','matches','stock'].includes(command.op)?s.people[user]:null;
   const newRail=!!railActor&&env[existingWorld63]===true&&!receipt&&formalHighSpeedBoard(command,clock);
   const boundRail=hasRailwayRoleBinding(railActor?.railJourney)?railActor.railJourney:null;
   const boundHistory=receipt&&railActor?.railHistory?.find(q=>hasRailwayRoleBinding(q)&&q.id===
    (command.op==='board'?command.request:command.journey));
   let railBinding=null;
   if(newRail||boundRail||boundHistory){
    const scope=env[existingWorld63]===true?await world63VisualReturnScope(db,user,railActor):null;
    if(boundRail&&!sameRailwayRole(boundRail,railActor,scope)||boundHistory&&!sameRailwayRole(boundHistory,railActor,scope))
     throw new RuleError('铁路行程不属于当前正式角色或世界，请重新同步。');
    if(newRail){
     railBinding=railwayRoleBinding(railActor,scope);
     if(!railBinding)throw new RuleError('当前角色身份或正式世界尚未核实，请重新同步后检票。');
    }
   }
   // Same original authoritative role binding, also for ordinary Metro 2.
   const metroActor=command.type==='metro2'?s.people[user]:null;
   const newMetro=!!metroActor&&env[existingWorld63]===true&&!receipt&&command.op==='board'&&clock?.protocol===railMotionProtocol;
   const boundMetro=hasRailwayRoleBinding(metroActor?.metro2Journey)?metroActor.metro2Journey:null;
   const mh=metroActor?.metro2History,boundMetroHistory=receipt&&hasRailwayRoleBinding(mh)&&
    (mh.boardRequest===command.request||mh.arrivalRequest===command.request)?mh:null;
   let metroBinding=null;
   if(newMetro||boundMetro||boundMetroHistory){
    const scope=env[existingWorld63]===true?await world63VisualReturnScope(db,user,metroActor):null;
    if(boundMetro&&!sameRailwayRole(boundMetro,metroActor,scope)||boundMetroHistory&&!sameRailwayRole(boundMetroHistory,metroActor,scope))
     throw new RuleError('地铁行程不属于当前正式角色或世界，请重新同步。');
    if(newMetro){metroBinding=railwayRoleBinding(metroActor,scope);if(!metroBinding)
     throw new RuleError('当前角色身份或正式世界尚未核实，请重新同步后检票。')}
   }
   if(receipt){if(row.version<receipt.version){gearTimer?.mark('retry');continue}replay=true}
   else{
    if(env.SOCIETY==='sandbox'&&env.SOCIETY_WORLD_EVENTS==='isolated'&&env.SOCIETY_WORLD_EVENT_ARCHIVE==='auto-isolated'){
     const rotation=await rotateIsolatedRelayIfNeeded(env,s.worldEventRelay);
     if(!rotation.ok)throw new RuleError('隔离事件归档尚未就绪，请重试');
     if(rotation.rotated)continue;
    }
    let at,peers;
    if(command.type==='vehicleWater'){at=await query(`SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$.style') AS style,json_extract(o.detail,'$.angle') AS angle FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=? AND p.seen>?`,user,Date.now()-5000).first();
     if(at){
      try{
       const waterWorld=await prepareVehicleWaterActionWorld(db,s,user,command,at);
       if(waterWorld){
        Object.defineProperty(at,'waterWorld',{value:waterWorld});
        // This and vehicleParking are mutually exclusive owner commands.
        // Reuse the original receipt transaction's authoritative CAS guard.
        parkingFence=waterCommandFence(user,at,Date.now()-5000);
       }
      }catch{throw new RuleError('正式地图涉水地形未核实，请保留当前车辆位置后重试')}
     }
    }
    if(command.type==='vehicleParking'){
     at=await query(`SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$.style') AS style,json_extract(o.detail,'$.angle') AS angle,json_extract(o.detail,'$.registeredMotion') AS motion FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=? AND p.seen>?`,user,Date.now()-5000).first();
     if(!at&&command.op==='footStep')at={};
     if(at){at.registeredMotion=JSON.parse(at.motion||'null');delete at.motion;at.serverNow=Date.now();
      if(command.op==='park')at.allowRoadsideExit=mayStopOrdinaryCar(env,user,s.people[user]);
      if(command.op==='startArrivalFoot'){
       const {readParkingRailArrival}=await import('./world63-parking-arrival-anchor.mjs');
       const arrival=await readParkingRailArrival(env,user,{person:s.people[user],now,worldVersion:row.version});
       if(arrival){at.arrivalAuthority=arrival.proof;at.parkingMap=arrival.map;at.parkingContext=arrival.proof;at.serverNow=Date.now()}
      }else if(['footStep','park'].includes(command.op)||(['preparePickup','depart'].includes(command.op)&&s.people[user]?.caravan?.vehicleParking?.footHead)){
       const {readParkingCurrentMap}=await import('./world63-parking-arrival-anchor.mjs');
       const q=await readParkingCurrentMap(env,user,s.people[user],row.version);
       if(q){at.parkingMap=q.map;at.parkingContext=q;at.serverNow=Date.now()}
      }
      if(['preparePickup','depart'].includes(command.op)&&!(s.people[user]?.caravan?.vehicleParking?.footHead&&s.people[user]?.caravan?.vehicleParking?.status==='parked')){
       const {readParkingFootProof,parkingHeadFence}=await import('./world63-parking-foot-proof.mjs');
       at.footAuthority=await readParkingFootProof(env,user,{resume:command.op==='depart'});at.serverNow=Date.now();
       const expiresAt=command.op==='depart'?s.people[user]?.caravan?.vehicleParking?.pickup?.expiresAtReal:null;
       if(at.footAuthority&&(expiresAt===null||Number.isSafeInteger(expiresAt)))parkingFence=parkingHeadFence(at.footAuthority,expiresAt);
      }
      // The reviewed national map may be the sole genuine current foot
      // source. Do not switch an already-issued permit's authority.
      if(['preparePickup','depart'].includes(command.op)){
       const me=s.people[user],permitSource=me?.caravan?.vehicleParking?.pickup?.proof?.source;
       const native=command.op==='depart'&&permitSource!==reviewedMapFootSource?null:
        (!at.footAuthority||permitSource===reviewedMapFootSource)?await (await import('./world63-parking-arrival-anchor.mjs')).readParkingCurrentMap(env,user,me,row.version):null;
       if(native){
        const mapped=await readReviewedMapParkingFoot(env,user,command,me,clock,native);
        if(mapped){at.allowSeatedAnchor=mapped.allowSeatedAnchor===true;at.footAuthority=mapped.proof;at.parkingMap=native.map;at.parkingContext=native;parkingFence=mapped.fence}
       }
       if(command.op==='depart'&&permitSource===reviewedMapFootSource&&at.footAuthority?.source!==reviewedMapFootSource)at.footAuthority=null;
      }
      if(Number.isSafeInteger(at.x)&&Number.isSafeInteger(at.y)){const {results}=await query(`SELECT p.x,p.y,json_extract(o.detail,'$.style') AS style,json_extract(o.detail,'$.angle') AS angle FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor<>? AND p.room='street' AND p.vehicle=1 AND p.seen>? AND p.x BETWEEN ? AND ? AND p.y BETWEEN ? AND ? LIMIT 64`,user,Date.now()-5000,at.x-400,at.x+400,at.y-400,at.y+400).all();peers=results;}
     }
    }
    if(['returnCar','serviceCar'].includes(command.type)&&s.people[user]?.caravan?.waterIncident?.depotRecoveredAt!=null)at=await query('SELECT room,x,y,vehicle FROM society_presence WHERE actor=? AND seen>?',user,walkingPresenceSince()).first();
    if(command.type==='highwayJourney')at=await query("SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$.angle') AS heading FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=? AND p.seen>?",user,Date.now()-5000).first();
    if(command.type==='highway')at=await query('SELECT room,x,y,vehicle FROM society_presence WHERE actor=? AND seen>?',user,Date.now()-5000).first();
    if(manufacturingPresence)at=await readManufacturingPresence(query,user,manufacturingPresence);
    else if(['start','pulse','duty','backup','handover','cancel','deliver'].includes(command.type)){
     at=await query(`SELECT p.room,p.x,p.y,json_extract(o.detail,'$.onlineSince') AS onlineSince
      FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor
      WHERE p.actor=? AND p.seen>?`,user,Date.now()-5000).first();
    }
    if(command.type==='railLife'&&['board','cabinRest','cabinRestFinish','askNextStop','cabinLuggageStow','cabinLuggageRetrieve'].includes(command.op)||['clinic','metro2','traffic','association','produce','farmTrial','works','stall','school','enterprise','develop','flight','social','daylife','leisure','outing','legal','lesson','counter','setDown','pickUp','throwObject'].includes(command.type)||command.type==='compete'&&(command.seat!=null||command.kind==='seize')){
     at=await query('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?',user,walkingPresenceSince()).first();
    }
    if(command.type==='armory'){
     const drivingCannon=command.mounted===true&&['fire','reload'].includes(command.op);
     at=await query(drivingCannon
      ?mountedQuery
      :'SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?',user,walkingPresenceSince()).first();
     gearTimer?.mark('position');
     await prepareArmoryField(env,command,at);
     gearTimer?.mark('map');
    }
    if(at&&(command.type==='social'||command.type==='leisure'&&command.op==='join')&&typeof command.alias==='string'){
     peers=(await query('SELECT actor,alias,x,y FROM society_presence WHERE alias=? AND actor<>? AND room=? AND vehicle=0 AND seen>? LIMIT 1',
      command.alias,user,at.room,Date.now()-3500).all()).results;
    }
    if(command.type==='counter'){
     const i=command.firm;
     if(!Number.isInteger(i)||at?.room!=='district-'+Math.floor(i/12)+'-'+i%12+':1'||Math.hypot(at.x-166,at.y-236)>65)
      throw new RuleError('请走到一楼物品柜前，等位置同步后再试')
    }
    if(at&&command.type==='armory'&&command.op==='fire'){
     // Only bound the candidate read. armoryAction still verifies equipment,
     // clips the ray to its authoritative range and resolves walls/protection.
     const {room,x,y}=at,dx=Number(command.dx),dy=Number(command.dy);
     const maxRange=310,playerRadius=12; // catalog maximum and armory-impact player circle
     const length=Math.hypot(dx,dy);
     peers=[];
     if(Number.isFinite(length)&&length>=1){
      const scale=Math.min(1,maxRange/length),pad=playerRadius+1e-6;
      const endX=x+dx*scale,endY=y+dy*scale;
      const ux=dx/length,uy=dy/length;
      // Keep the 64-row budget. Drop bodies ignored by hitCircle before
      // limiting. Centre order is a broad phase, not exact entry order.
      peers=(await query(`SELECT actor,alias,x,y FROM society_presence
       WHERE room=? AND actor<>? AND vehicle=0 AND seen>?
       AND x BETWEEN ? AND ? AND y BETWEEN ? AND ?
       AND (x-?)*(x-?)+(y-?)*(y-?) >= 4
       AND (x-?)*?+(y-?)*? > 0 AND abs((x-?)*?-(y-?)*?) <= ?
       AND (x-?)*?+(y-?)*? <= ?
       ORDER BY (x-?)*?+(y-?)*?,actor LIMIT 64`,
       room,user,Date.now()-3000,Math.min(x,endX)-pad,Math.max(x,endX)+pad,
       Math.min(y,endY)-pad,Math.max(y,endY)+pad,
       x,x,y,y,x,ux,y,uy,x,uy,y,ux,pad,x,ux,y,uy,Math.min(maxRange,length)+pad,x,ux,y,uy).all()).results;
     }
    }else if(at&&(command.type==='armory'&&command.op==='surrender'||command.type==='legal'&&command.op==='verbal')){
     const {room,x,y}=at;
     peers=(await query('SELECT actor,alias,x,y FROM society_presence WHERE room=? AND actor<>? AND vehicle=0 AND seen>? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? LIMIT 64',
      room,user,Date.now()-3000,x-252,x+252,y-252,y+252).all()).results;
    }
    gearTimer?.mark('peers');
    const captureEvents=env.SOCIETY==='sandbox'&&env.SOCIETY_WORLD_EVENTS==='isolated';
    const employee=captureEvents&&['quit','pay','cancel'].includes(command.type)?s.people[user]:null;
    const previousJob=employee?{firm:employee.firm,role:employee.role}:null;
    const previousWork=employee?.work?{done:employee.work.done,escrow:employee.work.escrow,elapsed:employee.work.elapsed}:null;
    const acceptedGift=captureEvents&&command.type==='social'&&command.op==='giftAccept'?
      s.people[user]?.incomingGift?.item:undefined;
    const previousDiplomas=captureEvents&&command.type==='school'&&command.op==='answer'&&command.person==='self'?
      (s.people[user]?.students?.self?.diplomas?.length??0):undefined;
    const previousAppointment=captureEvents&&command.type==='outing'?
      s.people[user]?.streetBonds?.[command.resident]?.appointment:undefined;
    const previousFirmCount=captureEvents&&command.type==='found'?s.firms.length:undefined;
    const oldPerson=captureEvents&&command.type==='continueLife'?s.people[user]:undefined;
    const previousLife=oldPerson&&{stage:oldPerson.incident?.stage,number:oldPerson.incident?.number,
      generation:oldPerson.generation||1};
    const archiveCutoff=s.worldEventRelay?.archivedThrough??0;
    const previousLoan=captureEvents&&command.type==='social'&&command.op==='loanReturn'?
      s.people[user]?.loanCustody:undefined;
    let archivedAppointment,archivedLoan;
    const loanSeq=previousLoan?.eventSequence;
    if(Number.isSafeInteger(loanSeq)&&loanSeq>0&&loanSeq<=archiveCutoff){
     const entry=await query('SELECT body FROM freedom_event_archive WHERE sequence=? AND actor=?',loanSeq,user).first();
     if(entry)archivedLoan=JSON.parse(entry.body);
    }
    if(archiveCutoff>0&&typeof command.resident==='string'&&Number.isSafeInteger(previousAppointment)&&
       (command.op==='cancelReunion'||command.op==='topic'&&command.index===5)){
     const row=await query(`SELECT body FROM freedom_event_archive
       WHERE actor=? AND sequence<=? AND json_extract(body,'$.kind')='appointment.scheduled'
         AND json_extract(body,'$.data.resident')=? AND json_extract(body,'$.data.at')=?
       ORDER BY sequence DESC LIMIT 1`,user,archiveCutoff,command.resident,previousAppointment).first();
     if(row)archivedAppointment=JSON.parse(row.body);
    }
    const formalEmployee=env[existingWorld63]===true&&command.type==='pay'?s.people[user]:null;
    const formalBefore= formalEmployee?.work?{firm:formalEmployee.firm,role:formalEmployee.role,
     done:formalEmployee.work.done,elapsed:formalEmployee.work.elapsed,escrow:formalEmployee.work.escrow}:null;
    let railBoardReceipt=null;
    if(command.type==='railLife'&&command.op==='legacyArrive'){
     const saved=s.people[user]?.railJourney;
     if(env[existingWorld63]===true&&saved&&!saved.motionProtocol&&saved.line===command.line&&
       saved.from===command.from&&saved.to===command.to&&Number.isSafeInteger(saved.departedAt)&&saved.departedAt===command.departedAt&&now>=saved.until){
      // Only committed, zero-fee board commands of the same authenticated actor and snapshot.
      const proofs=(await query(`SELECT request_id,command,world_ms FROM society_receipts
       WHERE actor=? AND world_ms=? AND delta=0 AND version<=?
       AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='railLife' AND json_extract(command,'$.op')='board' ELSE 0 END
       AND CASE WHEN json_valid(command) THEN json_extract(command,'$.line')=? AND json_extract(command,'$.from')=? AND json_extract(command,'$.to')=? ELSE 0 END
       LIMIT 2`,user,saved.departedAt,row.version,saved.line,saved.from,saved.to).all()).results;
      if(proofs.length===1&&JSON.parse(proofs[0].command).request===proofs[0].request_id)railBoardReceipt=proofs[0];
     }
    }
    // Acknowledge only an existing dispatch/pursuit cleared by this advance.
    // Running the stale action would throw and roll back expiry and rescue.
    const pursuitExpired=pursuitBefore&&['dispatch','pursuit'].includes(pursuitBefore.stage)&&
     at&&at.room===pursuitBefore.room&&now>=pursuitBefore.arrival&&
     !s.people[user].incident&&!s.people[user].armory?.case;
    const witnessedPark=env[existingWorld63]===true&&command.type==='vehicleParking'&&['depart','park'].includes(command.op)?s.people[user]?.caravan?.vehicleParking:null;
    if(!pursuitExpired)delta=act(s,user,command,(actor,amount,offer)=>{payout={actor,amount,offer}},at,peers,lifeRule,clock,railBoardReceipt,env[existingWorld63]===true,homeMarketEnabled,
     env.WORLD63_VEHICLE_INSTANCE==='new-issues-v1'&&(env[existingWorld63]===true||env.SOCIETY==='sandbox'),
     command.type==='highwayJourney'&&highwayEnabled(env,env[existingWorld63]===true)?{stamp:Date.now(),scope:env[existingWorld63]===true?await world63VisualReturnScope(db,user,s.people[user]):user}:null);
    if(witnessedPark&&delta===0){
     const mapPark=await stagedParkingMapWitness(env,user,s.people[user],witnessedPark,command,clock);
     stagedParkFoot=mapPark?.staged;
     parkingFence=combineStaticMotionFences(parkingFence,mapPark);
    }
    if(railBinding){
     const issued=s.people[user]?.railJourney;
     if(!issued||issued.id!==command.request||issued.generation!==railBinding.generation)
      throw new RuleError('未核对到本次正式铁路行程，未写入数据。');
     Object.assign(issued,railBinding);
    }
    if(metroBinding){
     const issued=s.people[user]?.metro2Journey;
     if(!issued||issued.id!==command.service||issued.generation!==metroBinding.generation||clock?.protocol!==railMotionProtocol)
      throw new RuleError('未核对到本次正式地铁行程，未写入数据。');
     Object.assign(issued,metroBinding,{boardRequest:command.request,boardedWorldMs:now,boardedMotionMs:clock.motionMs});
    }
    if(formalBefore)keepOfficialPayEvidence(s.people[user],{command,before:formalBefore,amount:delta,worldMs:now});
    if(captureEvents)recordSocietyReceipt(s,{actor:user,command,delta,worldMs:now,previousJob,previousWork,previousAppointment,archivedAppointment,resale:payout?.offer,acceptedGift,previousDiplomas,previousFirmCount,previousLoan,archivedLoan,previousLife});
    // Pin the short-lived visual to the most recent presence sample, not
    // to a position chosen in the command or to the actor's next stop.
    if(command.type==='compete'&&(command.kind==='scuffle'||command.kind==='seize'&&statute(s,'theft').enabled)){
     const spot=await query('SELECT room,x,y FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?',user,Date.now()-3000).first();
     if(spot)s.people[user].contests[0].spot={...spot,number:row.version+1}
    }
   }
  }
  if(lifeRule&&!paused&&!finishWorld63LifeCommit(lifeBefore,s))
   throw new RuleError('开发阶段不允许写入角色死亡、移除或替换，原有伤情和记录保持不变。');
  let shotCommit;
  if(!paused&&(!row.version||before!==s.tick||courtChanged||s.shipments!==shipments||command&&!replay)){
   const version=(row?.version||0)+1;
   const posted=command&&!replay;
   if(posted&&env[existingWorld63]===true)finishDispatch(s,s.people[user],priorCase);
   if(env[existingWorld63]===true)finishPlayerInjuries(s);
   try{
    await db.batch([
     ...(posted&&parkingFence&&stagedParkFoot?[stagedParkFoot]:[]),
     posted&&parkingFence?query('INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN '+parkingFence.sql+' THEN ? ELSE -1 END,?)',user,command.request,JSON.stringify(command),delta,...parkingFence.bind,version,now):
     query('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',posted?user:'',posted?command.request:crypto.randomUUID(),posted?JSON.stringify(command):'tick',delta,version,now),
     ...(payout?[query('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',payout.actor,'sale:'+version,'sale',payout.amount,version,now)]:[]),
     ...writeState(db,s,version,row.previous)
    ]);
    gearTimer?.mark('commit');
    // The original CAS batch has committed. A replay, refusal or failed
    // attempt cannot supply the ordering proof for a new trigger input.
    if(posted&&env[existingWorld63]===true&&command.type==='armory'&&command.op==='fire')shotCommit=version;
   }catch(e){
    if(/society_conflict|UNIQUE constraint/.test(e.message)){gearTimer?.mark('retry');continue}
    if(e.message.includes('society_bank'))throw new RuleError('请检查银行开户、冻结状态和存款余额');
    throw e
   }
  }
  if(!user)return;
  if(policeFeed)return caseDesk(db,s,user,{worldMs:now,paused});
  // Keep the financial view after the write, including on replay. Group
  // the two existing SELECTs into one read batch, never into the CAS.
  const accountRead=query('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?',user);
  const ledgerRead=query('SELECT delta,world_ms FROM society_receipts WHERE actor=? AND delta!=0 ORDER BY version DESC LIMIT 8',user);
  const [account,ledger]=directGear?
   await db.batch([accountRead,ledgerRead]).then(([a,b])=>[a.results[0]??null,b.results]):
   [await accountRead.first(),(await ledgerRead.all()).results];
  gearTimer?.mark('account');
  let appointmentHistory,employmentHistory,lineageHistory;
  if(env.SOCIETY==='sandbox'&&env.SOCIETY_WORLD_EVENTS==='isolated'){
   employmentHistory=await readEmploymentHistory(db,s,user);
   lineageHistory=await readRecentLineage(db,s,user);
   appointmentHistory=recentAppointmentOutcomes(s,user);
   const cutoff=s.worldEventRelay?.archivedThrough??0;
   // Bound reads to this world snapshot; concurrent rotation cannot duplicate a hot event.
   if(cutoff>0&&appointmentHistory.length<5){
    const archived=await query(`SELECT body FROM freedom_event_archive
      WHERE actor=? AND sequence<=? AND json_extract(body,'$.kind') IN ('appointment.kept','appointment.cancelled')
      ORDER BY sequence DESC LIMIT 5`,user,cutoff).all();
    appointmentHistory=recentAppointmentOutcomes(s,user,archived.results.map(q=>JSON.parse(q.body)).reverse());
   }
  }
  const projected=view(s,user,focus);
  if(env[existingWorld63]===true&&user&&projected.me&&ordinarySeatRecoveryAvailable(env,user,s.people[user]))projected.me.ordinarySeatRecovery=true;
  if(env[existingWorld63]===true&&s.people[user]?.caravan?.vehicleParking?.status==='driving'){
   const ownMotion=await query("SELECT json_extract(detail,'$.registeredMotion') AS motion FROM society_outfits WHERE actor=?",user).first();
   const resume=verifiedParkingResume(s.people[user].caravan,s.people[user],JSON.parse(ownMotion?.motion||'null'));
   if(resume)projected.me.verifiedVehicleResume=resume;
  }
  if(env[existingWorld63]===true&&user)projected.municipal=municipalView(s,user,focus?.length?focus:[0]);
  if(highwayEnabled(env,env[existingWorld63]===true))projected.highwayToll={enabled:true,fee:2};
  if(farmAccess)projected.farmAccess=farmAccess;
  if(user&&homeMarketEnabled)projected.homeMarket=homeMarketView(s,user);
  if(!cultureEnabled)for(const g of projected.associations.groups)for(const i of g.issues){
   delete i.reviews;delete i.ownReview;delete i.mayReview;
  }
  return {...projected,...(shotCommit?{shotCommit}:{}),account,ledger,paused,...(lifeRule?{worldLifePolicy:lifeRule}:{}),...(env[existingWorld63]?{trafficClock:trafficClockProjection(clock)}:{}),...(calendar?{calendar}:{}),replay,...(env.SOCIETY==='sandbox'&&env.SOCIETY_OFFICIAL_BACKPACK==='isolated'?{officialBackpackAvailable:true}:{}),preview:env.SOCIETY==='sandbox',appointmentHistory,employmentHistory,lineageHistory,...(farmEnabled?{farmTrial:projectFarmTrial(s,user)}:{}),...(cultureEnabled?{culture:cultureView(s,user)}:{})}
 }
 throw new RuleError('城市繁忙，请重试')
}
export default {
 async scheduled(event,env){
  if(env.SOCIETY==='enabled')await processWorld(env)
 },
 async fetch(req,env){
  const url=new URL(req.url);
  const backpack=url.pathname==='/api/world/society/official-backpack';
  if(backpack&&(env.SOCIETY!=='sandbox'||env.SOCIETY_OFFICIAL_BACKPACK!=='isolated'))return reply({},404);
  if(backpack&&req.method!=='GET')return reply({},405);
  if(!backpack&&(!['enabled','sandbox'].includes(env.SOCIETY)||!['/api/world/society','/api/world/society/presence'].includes(url.pathname)))return reply({},404);
  try{
   if(!['GET','POST'].includes(req.method))return reply({},405);
   const cookie=env.SOCIETY==='sandbox'?'trial_id':'__Host-xile_session';
   const token=req.headers.get('cookie')?.split(/; */).find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1);
   const entry=env[existingWorld63]===true?env[xlGearEntry]:null;
   const timer=entry?xlGearTiming(entry.start):null;
   timer?.mark('admission');
   const session=token&&await env.XILE_DB.prepare(entry?xlGearSession:'SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
    .bind(await hash(token),new Date().toISOString()).first();
   if(!session||entry&&entry.user!==session.user_id)return reply({error:'请登录官网账号'},401);
   if(backpack){
    try {
     const inventory=await readOfficialInventory(env.XILE_DB,session.user_id);
     const items=inventory.slice(0,100).map(({id,name,quantity})=>({id,name,quantity}));
     return reply({source:'official-owned-sku',access:'read-only',items,truncated:inventory.length>items.length});
    } catch {
     return reply({error:'官网背包暂不可用',code:'official_inventory_unavailable'},503);
    }
   }
   let a=null;
   if(req.method==='POST'){
    if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return reply({},403);
    const raw=await req.text();
    if(raw.length>800)return reply({},413);
    a=JSON.parse(raw);
    if(url.pathname.endsWith('/presence')){
     let clock=await sample(env);
     // Piggyback the already-authoritative clock sample on this room's normal
     // presence response. The crop read is indexed by the authenticated actor.
     let farmCrop;
     const farmSite=env.SOCIETY==='sandbox'&&env.SOCIETY_FARM==='isolated'&&!a?.leave?farmPresenceSite(a):null;
     if(farmSite){
      const row=await env.XILE_DB.prepare("SELECT json_extract(body,'$.farmTrial') AS field FROM society_entities WHERE kind='people' AND entity_id=?").bind(session.user_id).first();
      const raw=row?.field?JSON.parse(row.field):null;
      const plot=raw&&farmPlotSite(raw)===farmSite&&Number.isSafeInteger(raw.startedAt)&&raw.startedAt>=0&&Number.isSafeInteger(raw.readyAt)&&
        raw.readyAt-raw.startedAt===farmTrialConfig.cropMs?{startedAt:raw.startedAt,readyAt:raw.readyAt}:null;
      farmCrop={worldMs:clock.now,paused:clock.paused,plot,...(farmSite===indoorFarmTrialId?{}:{site:farmSite})};
     }
     const crop=farmCrop?{farmCrop}:{};
     if(clock.paused)return reply({nearby:[],paused:true,...crop});
     let head;
     try{
      head=await env.XILE_DB.prepare("SELECT json_extract(body,'$.now') AS world_ms FROM society_world WHERE singleton=1").first();
     }catch(cause){throw new Error('state',{cause})}
     if(env[existingWorld63]&&!head)throw new RuleError('全国世界尚未建立，未写入位置');
     // Formal presence only: a real concurrent world advance may land between the
     // first authoritative clock sample and the one-row head read. Resample once
     // and re-read that same head before the unchanged existing writer.
     if(env[existingWorld63]===true&&head&&Number.isSafeInteger(head.world_ms)&&head.world_ms>clock.now&&!farmCrop){
      clock=await sample(env);
      if(clock.paused)return reply({nearby:[],paused:true,...crop});
      head=await env.XILE_DB.prepare("SELECT json_extract(body,'$.now') AS world_ms FROM society_world WHERE singleton=1").first();
      if(!head)throw new RuleError('全国世界尚未建立，未写入位置');
     }
     if(head&&(!Number.isSafeInteger(head.world_ms)||head.world_ms>clock.now))throw new Error('clock behind persisted world');
     const view=await presence(env.XILE_DB,session.user_id,a,Date.now(),clock.now,async event=>{
      const data=await processWorld(env,session.user_id,{type:'camera',request:crypto.randomUUID(),event});
      return data.me.tickets?.find(t=>t.at===event.at&&t.key===event.key)
     },env[existingWorld63]===true,env);
     return reply({...view,...crop});
    }
    if(a?.type==='camera')return reply({error:'仅限路口自动抓拍'},403);
    if(typeof a?.request!=='string'||!/^[-a-zA-Z0-9]{8,64}$/.test(a.request))return reply({},400)
   }
   if(url.pathname.endsWith('/presence'))return reply({},405);
   if(req.method==='GET'&&url.searchParams.get('feed')==='police')
    return reply(await processWorld(env,session.user_id,null,undefined,true));
   const focus=url.searchParams.get('crew')?.split(',').slice(0,2).map(Number);
   const gearTimer=env[existingWorld63]===true&&req.method==='POST'&&a?.type==='armory'&&
    ['issue','equip','stow','unequip','reload','fire'].includes(a.op)&&typeof a.request==='string'?(timer??xlGearTiming()):null;
   timer?.mark('session');
   const initialRow=gearTimer?xlGearTake(entry,session,a):null;
   const response=reply(await processWorld(env,session.user_id,a,focus,false,gearTimer,initialRow));
   if(gearTimer?.active){
    gearTimer.mark('result');
    response.headers.append('Server-Timing',gearTimer.header());
   }
   return response
  }catch(e){
   if(backpack)return reply({error:'官网背包暂不可用',code:'official_inventory_unavailable'},503);
   if(e instanceof RuleError)return reply({error:e.message},409);
   if(e instanceof SyntaxError||e instanceof TypeError)return reply({error:'操作参数无效'},400);
   return reply({error:'共享世界或时钟暂不可用'},503)
  }
 }
}
