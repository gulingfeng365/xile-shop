// The actor opens a verified scope and commits this result with its ground
// pose and ticket ledger. A browser may ask for one named action. Neither
// its coordinates nor its clock, receipt or serialized journey are input.
import {expectRevision} from '../../../../site/city2d-map-contract.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';
import {isLinkPoint,motionTime,samePoint} from '../../../../site/city2d-rebuild-link-motion.js';
import {linkCall,linkVehicle,linkPose,stationEntry} from '../../../../site/city2d-rebuild-link-visit.js';
import {busFleet,busSource,clockTag} from '../../../../site/city2d-rebuild-link-bus.js';
import {linkCatalog} from './catalog.mjs';
import {tableContext,heldTable} from './tables.mjs';
import {priorStep} from './legacy-step.mjs';
import {dispatchOf} from './dispatch.mjs';
import {railConnection,railHint} from './rail-plan.mjs';
import {ferryFare,ferryReceipt} from './ferry-owner.mjs';

const format='world63-physical-links-v1';
const number=motionTime;
const token=s=>typeof s==='string'&&s.length>0&&s.length<=240&&!/[\u0000-\u001f]/.test(s);
const own=(o,k)=>Object.hasOwn(o,k);
const actionKeys={
  nearby:[],inspect:['siteId'],plan:['siteId','service','to'],wait:['siteId','service','to'],
  railPlan:['siteId','to'],waitRail:['siteId','service','to','destination'],dismissRail:[],
  board:['runId'],cancel:[],alight:[],exit:[],ack:[],resume:[]
};
const questions=new Set(['nearby','inspect','plan','railPlan']);
const labels={
  'invalid-operation':'请刷新后重试。','unverified-actor':'请先确认当前角色。','invalid-clock':'等待交通时钟同步。',
  'stale-clock':'交通时钟已变化，请重新同步。','paused':'当前交通时钟暂停。','stale-visit':'行程已更新，请刷新。',
  'changed-map':'地图版本已变化，请刷新。','busy':'请先完成当前行程。','not-on-street':'请先回到街面。',
  'not-here':'请步行到实际站口或候车位置。','unavailable':'这段交通服务暂未通过现场核验。',
  'closed':'当前班次尚未开门或已过检票时间。','wrong-run':'车次已经变化，请核对新班次。',
  'no-payment':'当前票务无法确认，未上车。','bad-receipt':'票据未通过核验，未上车。',
  'retired-run':'这次候车的时刻表已更换，请取消候车并重新选班。',
  'fare-changed':'请重新核对当前票价和班次后确认乘车。',
  'rail-changed':'当前最早到达的换乘路线已变化，请重新核对首程。',
  'tram-suspended':'电车临时停运，恢复后请重新确认班次和票价。',
  'invalid-phase':'当前行程不支持这个操作。','recovery':'行程待核实，请重新同步。'
};
class Refusal extends Error{}
const check=(condition,reason)=>{if(!condition)throw new Refusal(reason)};
const checkMap=(a,b)=>{
  try{expectRevision(a,b)}catch{throw new Refusal('changed-map')}
};
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(JSON.stringify(data)))),x=>x.toString(16).padStart(2,'0')).join('');
function actor({subject:s,scope}){
  check(typeof scope==='string'&&/^[0-9a-f]{64}$/.test(scope)&&s&&token(s.epochId)&&number(s.epochAt)&&
    token(s.cid)&&number(s.generation)&&s.generation>0,'unverified-actor');
  return [scope,s.epochId,s.epochAt,s.cid,s.generation];
}
function validBody(body,seq){
  if(body===null)return;
  check(body&&typeof body==='object'&&!Array.isArray(body)&&own(body,'id')&&
    typeof body.id==='string'&&own(actionKeys,body.id),'invalid-operation');
  const keys=actionKeys[body.id];
  const withOffer=body.id==='board'&&own(body,'offer');
  if(withOffer)check(token(body.offer)&&/^[0-9a-f]{64}$/.test(body.offer),'invalid-operation');
  check(Object.keys(body).length===keys.length+2+(withOffer?1:0)&&own(body,'seq')&&keys.every(k=>own(body,k)&&token(body[k])),
    'invalid-operation');
  check(body.seq===seq,'stale-visit');
}
function verifyTime(options,state){
  const {clock:t,nowMs,tick,ground}=options;
  check(number(tick)&&number(nowMs)&&t&&t.motionMs===nowMs&&number(t.worldMs)&&
    t.protocol===railMotionProtocol&&number(t.revision)&&typeof t.paused==='boolean','invalid-clock');
  check(ground&&number(ground.seq)&&number(ground.motionMs)&&ground.motionMs<=nowMs,'stale-clock');
  if(state)check(number(state.tick)&&state.tick<=tick&&number(state.motionMs)&&state.motionMs<=nowMs&&
    number(state.revision)&&state.revision<=t.revision&&number(state.worldMs)&&state.worldMs<=t.worldMs,'stale-clock');
}
// The incident owner records world milliseconds. An early shuttle can
// clear the hold even at the same clock value. A read never materializes
// seats, a substitute shuttle or a future departure during a hold.
function suspended(leg,{clock,rights}){
  if(leg.mode!=='tram'||rights?.tramDelayUntil==null)return false;
  const list=rights.tramDelayUntil;
  if(typeof list!=='object')return true;
  const until=list[leg.city];
  return until!=null&&(!number(until)||until>clock.worldMs);
}
const noTram=()=>({payable:false,notice:labels['tram-suspended']});

// This information is derived from a verified leg and one server clock,
// never copied from the browser or from a price shown on the previous page.
function requestOf(l,run,includeDispatch=true){
  const bus=l.mode==='bus',fleet=bus?busFleet(l.fleet):null;
  const source=bus?busSource(l.siteId):l.mode==='tram'?'tram':'rail';
  const originalTrial=source==='silver'&&l.service==='silver-bus:01'||l.mode==='rail'&&l.service==='K102';
  const operatorData={
    originCity:l.origin.city??l.city,destinationCity:l.destination.city??l.city,
    vehicleId:run.vehicleId,departMs:run.departMs,arriveMs:run.arriveMs,originalTrial,source,
    fleet:fleet?.id??null,dispatchTag:clockTag(l)??null,capacity:fleet?.capacity??null
  };
  check([operatorData.originCity,operatorData.destinationCity].every(i=>number(i)&&i<63)&&
    token(operatorData.vehicleId)&&number(run.departMs)&&number(run.arriveMs)&&run.arriveMs>run.departMs&&
    (!bus||fleet),'unavailable');
  if(includeDispatch){
    const d=dispatchOf(l,run);
    check(/^[a-zA-Z0-9._:/-]{1,160}$/.test(d.dispatchId)&&token(d.dispatchService)&&
      number(d.runMetres)&&d.runMetres>0&&number(d.capacity)&&d.capacity>0,'unavailable');
    Object.assign(operatorData,d);
  }
  return {mode:l.mode,from:l.from,to:l.to,km:l.km,service:l.service,runId:run.runId,operatorData};
}
function quote(tickets,l,run,coastPilot){
  if(l.mode==='ferry')return ferryFare(coastPilot);
  try{
    const request=requestOf(l,run),trial=request.operatorData.originalTrial;
    const q=tickets?.quote?.(request);
    if(trial&&q?.amount>0)return {payable:false,notice:labels['fare-changed']};
    if(q&&number(q.amount)&&q.currency==='联邦币'&&typeof q.payable==='boolean'&&
      (q.amount>0?q.free!==true:q.free===true)){
      const fee={amount:q.amount,currency:q.currency,free:q.free===true,payable:q.payable};
      if(token(q.notice))fee.notice=q.notice;
      for(const key of ['base','transfer','cap'])if(number(q[key]))fee[key]=q[key];
      return fee;
    }
  }catch{}
  return {payable:false,notice:labels['no-payment']};
}
// Bind the displayed price to this actor, map, trip and exact vehicle.
// An offer is a stale-price guard only. The wallet still quotes again and
// independently authorizes the fare in the owner's compare-and-set.
const offerFor=(state,l,run,fee)=>digest(['link-fare-v1',state.owner,state.pin.manifestDigest,state.seq,
  // Keep the original v1 ticket payload and field order on the wire.
  l.mode==='ferry'?{mode:l.mode,runId:run.runId,service:l.service,from:l.from,to:l.to}:requestOf(l,run,false),fee.amount,fee.currency,fee.free]);
function receiptFor(r,request){
  return !!r&&token(r.id)&&number(r.amount)&&['runId','mode','service','from','to'].every(k=>r[k]===request[k]);
}
function admit(tickets,l,run,fee){
  check(fee.payable,'no-payment');
  const request=requestOf(l,run);
  let ticket;
  try{ticket=tickets.authorize({...request})}catch{}
  check(ticket?.ok===true,'no-payment');
  const r=ticket.receipt;
  check(ticket.amount===fee.amount&&ticket.free===fee.free&&receiptFor(r,request)&&r.amount===fee.amount,
    'bad-receipt');
  return {id:r.id,amount:r.amount,mode:r.mode,service:r.service,from:r.from,to:r.to,runId:r.runId};
}
function checkAnchor(visit,ground){
  check(ground.scene==='street'&&visit.anchorSeq===ground.seq&&visit.district===ground.district&&
    samePoint(ground.point,visit.start),'recovery');
}
async function verifyHistory(s,l,visit,original){
  const valid=x=>number(x)&&x>=visit.enteredMs&&x<=s.motionMs;
  check(number(visit.enteredMs)&&visit.enteredMs<=s.motionMs&&
    (visit.cancelMs==null||valid(visit.cancelMs)),'recovery');
  if(visit.boardedMs==null){
    check(visit.receipt==null&&visit.runId==null&&visit.alightedMs==null&&visit.exitMs==null,'recovery');
    return;
  }
  check(valid(visit.boardedMs)&&visit.cancelMs==null&&
    visit.boardedMs>=visit.enteredMs+stationEntry(l,visit).durationMs,'recovery');
  const run=linkCall(l,visit.boardedMs,visit.runId);
  check(run&&run.runId===visit.runId&&linkVehicle(l,run,visit.boardedMs,original)?.canBoard&&
    (l.mode==='ferry'?!!visit.receipt&&JSON.stringify(visit.receipt)===JSON.stringify(await ferryReceipt({owner:s.owner,pin:s.pin,trip:visit,leg:l,run,boardedMs:visit.boardedMs})):
    receiptFor(visit.receipt,requestOf(l,run))),'recovery');
  if(visit.alightedMs!=null)check(valid(visit.alightedMs)&&
    linkVehicle(l,run,visit.alightedMs,original)?.canAlight,'recovery');
  if(visit.exitMs!=null)check(valid(visit.exitMs)&&
    linkPose(l,{...visit,exitMs:null},visit.exitMs,original)?.stage==='platform','recovery');
}
const action=(id,label,disabled=false,fields={})=>({id,label,disabled,...fields});
async function current(leg,trip,pose,options,state,archived=false){
  const {clock,tickets}=options;
  const disrupted=trip.boardedMs==null&&trip.cancelMs==null&&suspended(leg,options);
  const retired=archived&&leg.mode==='bus'&&trip.boardedMs==null&&trip.cancelMs==null;
  if(disrupted||retired)pose=linkPose(leg,{...trip,disrupted,retired},clock.motionMs);
  const actions=[],{stage,vehicle,run}=pose;
  let fare;
  if(stage==='wait'||stage==='enter'){
    fare=retired?{payable:false,notice:labels['retired-run']}:disrupted?noTram():quote(tickets,leg,run,options.coastPilot);
    if(stage==='wait'&&!disrupted&&!retired){
      const offer=fare.payable?await offerFor(state,leg,run,fare):null;
      actions.push(action('board',fare.payable?'上车 · '+(fare.free?'免付':fare.amount+' 币'):'票务待确认',
        !vehicle?.canBoard||!fare.payable,{runId:run.runId,...(offer?{offer}:{})}));
    }
    actions.push(action('cancel','取消候车并返回'));
  }else if(stage==='ride'){
    actions.push(action('alight','到站下车',!vehicle?.canAlight));
  }else if(stage==='platform'){
    actions.push(action('exit','步行出站'));
  }else if(stage==='outside'){
    actions.push(action('ack','返回街面'));
  }
  if(clock.paused)for(const a of actions)a.disabled=true;
  const {enteredMs,start,runId,boardedMs,alightedMs,exitMs,cancelMs,receipt}=trip;
  const nextRail=cancelMs==null?railHint(leg.destination?.siteId,trip.destination):null;
  return {pose,actions,fare,receipt,...(nextRail?{nextRail}:{}),model:{leg,visit:{enteredMs,start,runId,boardedMs,alightedMs,exitMs,cancelMs,...(disrupted?{disrupted}:{}),...(retired?{retired}:{})}}};
}

async function consultation(body,catalog,options){
  if(body.id==='nearby'){
    const survey=await catalog.nearby(),hint=options.record?.nextRail;
    const nextRail=railHint(hint?.siteId,hint?.to);
    if(nextRail&&survey.stations.some(s=>s.siteId===nextRail.siteId&&s.canStart))survey.nextRail=nextRail;
    return survey;
  }
  if(body.id==='railPlan'){
    check(railHint(body.siteId,body.to),'unavailable');
    const station=await catalog.station(body.siteId);
    check(station,'unavailable');
    const railPlan=railConnection({siteId:body.siteId,to:body.to,original:options.original,
      nowMs:options.nowMs,point:station.canStart?options.ground.point:null});
    check(railPlan,'unavailable');
    // The first leg alone gets the live signed-entrance and pricing check.
    // No quotes or seat requests are made on behalf of later services.
    const {siteId,service,to,departMs}=railPlan.legs[0];
    const {plan}=await consultation({id:'plan',siteId,service,to},catalog,options);
    check(plan.run?.departMs===departMs,'rail-changed');
    const next={siteId,service,to,destination:body.to};
    return {railPlan,plan,actions:[action('waitRail','首程候车',!plan.canStart||options.clock.paused,next)]};
  }
  if(body.id==='inspect'){
    const station=await catalog.station(body.siteId);
    check(station,'unavailable');
    return {station};
  }
  const l=await catalog.resolve(body);
  check(l,'unavailable');
  const here=await catalog.canStart(l.origin.street);
  const access=stationEntry(l,{start:here?options.ground.point:l.origin.street});
  const disrupted=suspended(l,options);
  const run=disrupted?null:linkCall(l,options.nowMs+access.durationMs);
  check(disrupted||run,'unavailable');
  const fare=disrupted?noTram():quote(options.tickets,l,run,options.coastPilot);
  const {mode,label,from,to,siteId,service,km,name,stops,origin,destination}=l;
  const plan={mode,label,from,to,siteId,service,km,name,stops,fromPoint:origin.street,
    toPoint:destination.street,accessM:access.distanceM,accessMs:access.durationMs,
    exitM:destination.access.distanceM,exitMs:destination.access.durationMs,
    canStart:here,run,fare,...(disrupted?{disrupted,travelMs:l.travelMs}:{}),...(l.retiming?{retiming:l.retiming}:{}),
    ...(l.shortTurn?{shortTurn:l.shortTurn}:{}),
    ...(l.mode==='bus'?{source:l.source,fleet:l.fleet,capacity:l.capacity,headwayMs:l.headwayMs}:{})};
  return {plan,actions:[action('wait',disrupted?'到站台等候恢复':'进站候车',!here||options.clock.paused,{siteId,service,to})]};
}

// No asynchronous action is taken by a read. The automatic alighting pose
// after a missed door is derived from the last real crossing opportunity.
// The verified owner must still commit exit and street handoff explicitly.
export async function linkStep(options){
  const {body=null,record=null,nowMs,pin,original,ground,clock,tick,tickets}=options;
  let seq=0,held=false;
  const failure=reason=>({ok:false,reason,changed:false,state:record,
    reply:{ok:false,pin,seq,nowMs,pose:null,actions:[],held,reason,notice:labels[reason]}});
  try{
    const identity=actor(options);
    checkMap(options.view?.pin,pin);checkMap(ground?.pin,pin);
    verifyTime(options,record);
    if(record){
      check(record.format===format&&number(record.seq)&&record.seq<Number.MAX_SAFE_INTEGER&&
        record.owner===await digest(identity),'unverified-actor');
      checkMap(record.pin,pin);
      seq=record.seq;held=!!record.trip;
    }
    validBody(body,seq);
    const id=body?.id,writing=!!body&&!questions.has(id);
    const base={ok:true,pin,seq,nowMs,paused:clock.paused,pose:null,actions:[]};
    const prior=!!(options.legacy?.active||options.legacy?.unclaimedArrival||record?.trip?.legacy);
    held||=prior;
    if(!body&&!held)return {ok:true,state:record,changed:false,reply:base};
    if(writing)check(!clock.paused,'paused');
    check(ground.scene==='street'&&isLinkPoint(ground.point),'not-on-street');
    const table=tableContext(options,record?.trip);
    check(table,'recovery');
    if(table.archived){
      // Rollback compatibility only. Old tables never offer or authorize
      // tickets, even for an old wait already armed on another device.
      check(!id||['cancel','alight','exit','ack'].includes(id),id==='board'?'retired-run':'busy');
      if(record.trip.boardedMs!=null)check(record.trip.receipt?.runId===record.trip.runId&&
        record.trip.receipt?.service===record.trip.service&&record.trip.receipt?.mode==='bus','recovery');
    }
    const catalog=linkCatalog(table.options);
    let ferryCompleted=record?.ferryCompleted??null;
    const save=async (trip,nextRail=null)=>writing?{format,pin,seq:seq+1,owner:record?.owner??await digest(identity),
      tick,motionMs:nowMs,revision:clock.revision,worldMs:clock.worldMs,trip,...(nextRail?{nextRail}:{}),...(ferryCompleted?{ferryCompleted}:{})}:record;
    if(prior){
      check(!record?.trip||record.trip.legacy,'busy');
      if(record?.trip)checkAnchor(record.trip,ground);
      if(writing)check(!options.journeyBusy&&!options.rights?.vehicle,'busy');
      check(!id||id==='resume'||id==='exit'||id==='ack','busy');
      const result=await priorStep(options,catalog);
      check(result&&catalog.groundAt.stable(),'recovery');
      const state=await save(result.trip);
      return {ok:true,state,changed:writing,reply:{...base,...result.reply,seq:state?.seq??0},
        ...(result.land?{land:result.land}:{})};
    }
    check(id!=='resume','invalid-phase');
    if(questions.has(id)){
      check(!held,'busy');
      const info=await consultation(body,catalog,options);
      check(catalog.groundAt.stable(),'unavailable');
      return {ok:true,state:record,changed:false,reply:{...base,...info}};
    }
    if(writing)check(!options.journeyBusy&&!options.rights?.vehicle,'busy');
    if(id==='dismissRail'){
      check(!held&&railHint(record?.nextRail?.siteId,record?.nextRail?.to),'invalid-phase');
      const state=await save(null);
      return {ok:true,state,changed:true,reply:{...base,seq:state.seq,dismissed:true}};
    }
    let trip=record?.trip?{...record.trip}:null,leg,pose,land,nextRail;
    if(id==='wait'||id==='waitRail'){
      check(!trip,'busy');
      const linked=id==='waitRail';
      if(linked)check(railHint(body.siteId,body.destination),'unavailable');
      leg=await catalog.resolve(body);
      check(leg,'unavailable');
      if(leg.mode==='ferry')check(options.coastPilot===true,'unavailable');
      check(await catalog.canStart(leg.origin.street),'not-here');
      const {siteId,service,to}=leg;
      if(linked){
        const q=railConnection({original,siteId,to:body.destination,nowMs,point:ground.point});
        const first=q?.legs[0];
        check(first?.service===service&&first.to===to,'rail-changed');
      }
      trip={siteId,service,to,...heldTable(options,siteId),...(linked?{destination:body.destination}:{}),enteredMs:nowMs,start:[...ground.point],anchorSeq:ground.seq,district:ground.district,
        ...(clockTag(leg)?{timetableTag:clockTag(leg)}:{}),...(leg.mode==='ferry'?{ferryTag:leg.ferryTag}:{})};
    }else{
      check(trip,'invalid-phase');
      checkAnchor(trip,ground);
      leg=await catalog.resolve(trip);
      check(leg&&clockTag(leg)===trip.timetableTag&&(leg.mode!=='ferry'||leg.ferryTag===trip.ferryTag)&&await catalog.canStart(leg.origin.street),'recovery');
      await verifyHistory(record,leg,trip,original);
      pose=linkPose(leg,trip,nowMs,original);
      check(pose,'recovery');
      const {stage,vehicle,run}=pose;
      if(id==='cancel'){
        check(stage==='wait'||stage==='enter','invalid-phase');
        trip.cancelMs=nowMs;
      }else if(id==='board'){
        check(stage==='wait','invalid-phase');
        check(!suspended(leg,options),'tram-suspended');
        check(body.runId===run.runId,'wrong-run');
        check(vehicle?.canBoard&&vehicle.runId===run.runId&&vehicle.vehicleId===run.vehicleId,'closed');
        check(catalog.groundAt.stable(),'unavailable');
        const fee=quote(tickets,leg,run,options.coastPilot);
        check(fee.payable,fee.notice===labels['fare-changed']?'fare-changed':'no-payment');
        if(own(body,'offer')||!fee.free)
          check(body.offer===await offerFor(record,leg,run,fee),'fare-changed');
        check(catalog.groundAt.stable(),'unavailable');
        const receipt=leg.mode==='ferry'?await ferryReceipt({owner:record.owner,pin,trip,leg,run,boardedMs:nowMs}):admit(tickets,leg,run,fee);
        check(receipt,'bad-receipt');
        trip={...trip,boardedMs:nowMs,runId:run.runId,receipt};
      }else if(id==='alight'){
        check(stage==='ride'&&vehicle?.canAlight,'closed');
        trip.alightedMs=nowMs;
      }else if(id==='exit'){
        check(stage==='platform','invalid-phase');
        trip.exitMs=nowMs;
      }else if(id==='ack'){
        check(stage==='outside','invalid-phase');
        const end=trip.cancelMs!=null?trip.start:leg.destination.street;
        check(samePoint(end,pose.point)&&(await catalog.groundAt(end))?.clear(end),'unavailable');
        land=[...end];
        if(trip.cancelMs==null){
          nextRail=railHint(leg.destination.siteId,trip.destination);
          if(leg.mode==='ferry')ferryCompleted={receipt:trip.receipt,anchorSeq:ground.seq,landingSeq:ground.seq+1,
            boardedMs:trip.boardedMs,alightedMs:pose.alightedMs,settledMs:nowMs,point:[...end],pin:pin.manifestDigest};
        }
        trip=null;
      }
    }
    check(catalog.groundAt.stable(),'unavailable');
    if(trip){
      pose=linkPose(leg,trip,nowMs,original);
      check(pose,'recovery');
    }
    const state=await save(trip,nextRail);
    const reply={...base,seq:state.seq,...(trip?await current(leg,trip,pose,options,state,table.archived):{settled:true,...(nextRail?{nextRail}:{})})};
    return {ok:true,state,changed:writing,reply,...(land?{land}:{})};
  }catch(error){
    return failure(error instanceof Refusal?error.message:'unavailable');
  }
}
