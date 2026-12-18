// Privately exercisable transport bridge; not registered in the production Worker.
import {handuRoute,handuVehicle,handuFrom,handuTo,handuDestination} from './world63-handu-bus-finder-pilot.mjs';

export const handuLoopbackURL='http://127.0.0.1/__isolated/finder/handu-bus';
const url=new URL(handuLoopbackURL);
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{
 'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'
}});
export function makeHanduFinderLoopbackWorker({enabled=false,engine,resolveBoundSession}={}){
 return {async fetch(req){
  if(enabled!==true||typeof engine!=='function'||typeof resolveBoundSession!=='function'||
     req?.url!==handuLoopbackURL)return json({state:'disabled'},404);
  if(!['GET','POST'].includes(req.method))return json({state:'method-not-allowed'},405);
  const origin=req.headers.get('origin'),type=req.headers.get('content-type')?.split(';')[0];
  if(origin&&origin!==url.origin||req.method==='POST'&&type!=='application/json')return json({state:'invalid-request'},400);
  let session,body;
  try{
   session=await resolveBoundSession(req);
   if(!session)return json({state:'identity-unavailable'},401);
   if(req.method==='GET'){
    if(typeof engine.readCurrent!=='function')return json({state:'unavailable'},503);
    try{return json(engine.readCurrent(session))}
    catch{return json({state:'unavailable'},503)}
   }
   const text=await req.text();
   if(text.length>512)return json({state:'invalid-request'},400);
   body=JSON.parse(text);
  }catch{return json({state:'invalid-request'},400)}
  try{
   const result=engine(session,body);
   return result?json(result,result.state==='invalid-request'?400:200):json({state:'unavailable'},503);
  }catch{return json({state:'unavailable'},503)}
 }};
}
const pt=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const validPlan=plan=>plan?.kind==='bus'&&plan.legs?.length===1&&plan.legs[0].line?.mode==='公交'&&
 plan.legs[0].line?.route===handuRoute&&plan.legs[0].from===handuFrom&&plan.legs[0].to===handuTo;

// The caller owns the genuine Finder preview dialog and startFootGuide. This
// adapter handles only an existing selected target and explicitly confirmed
// bus plan. It does not read or send player positions, or move a camera/actor.
export function createHanduFinderLoopbackController({enabled=false,send,readAllowedModes,
  startFootGuide,publish,nextRequestId}={}){
 if(enabled!==true||[send,readAllowedModes,startFootGuide,publish,nextRequestId].some(f=>typeof f!=='function'))
  return null;
 let view='idle',candidate=null,serial=0,pending=false,unconfirmed=null;
 const bodyKeys={begin:'walk-to-approved-stop',wait:'waiting',board:'riding',alight:'alighted',continue:'continue-on-foot'};
 const expected={begin:['idle','preview'],wait:['approach'],board:['waiting'],alight:['riding'],continue:['alighted']};
 let requestIds=new Map();
 function preview(entry,plan){
  if(pending||unconfirmed||!['idle','preview','finished'].includes(view))return null;
  candidate=null;view='idle';
  if(entry?.key!=='door:'+handuDestination||!readAllowedModes()?.has('公交')||!validPlan(plan))return null;
  requestIds=new Map();candidate=Object.freeze({id:++serial,destinationId:handuDestination});view='preview';
  return candidate;
 }
 function cancelPreview(){
  if(pending||unconfirmed||view!=='preview')return false;
  candidate=null;view='idle';serial++;return true
 }
 async function step(action){
  if(pending||unconfirmed||!expected[action]?.includes(view))return false;
  const ticket=serial;
  if(!requestIds.has(action))requestIds.set(action,nextRequestId());
  const message={action,requestId:requestIds.get(action)};
  if(action==='begin')message.destinationId=handuDestination;
  pending=true;
  try{
   const req=new Request(handuLoopbackURL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(message)});
   const res=await send(req);
   if(ticket!==serial)return false;
   if(!res?.ok){unconfirmed={ticket,action,requestId:message.requestId};publish({state:view,notice:'尚未核对到当前服务端回执，保持原状态。'});return false}
   const data=await res.json();
   if(ticket!==serial||data.state!==bodyKeys[action]){
    if(ticket===serial&&data.state==='already-applied')unconfirmed={ticket,action,requestId:message.requestId};
    publish({state:view,notice:'尚未取得本动作的正式隔离回执，保持原状态。'});return false
   }
   if(action==='begin'){
    if(data.stop!==handuFrom||!pt(data.walkTo)||!startFootGuide({point:data.walkTo,name:data.stop}))return false;
    view='approach';publish({state:view,stop:data.stop});return true
   }
   if(action==='wait'){
    if(data.stop!==handuFrom)return false;view='waiting';publish({state:view,stop:data.stop});return true
   }
   if(action==='board'){
    if(data.vehicleId!==handuVehicle||data.stop!==handuTo||typeof data.seat!=='string')return false;
    view='riding';publish({state:view,vehicleId:data.vehicleId,stop:data.stop});return true
   }
   if(action==='alight'){
    if(data.stop!==handuTo||!pt(data.landing))return false;
    view='alighted';publish({state:view,stop:data.stop});return true
   }
   if(!pt(data.destination)||!pt(data.origin)||!Array.isArray(data.walkingPoints)||!data.walkingPoints.length||
      !startFootGuide({point:data.destination,name:data.destination.name,origin:data.origin,points:data.walkingPoints}))return false;
   view='finished';publish({state:'continue-on-foot',name:data.destination.name,metres:data.metres});return true
  }catch{
   if(ticket===serial){unconfirmed={ticket,action,requestId:message.requestId};publish({state:view,notice:'线路暂不可核对，未改变行程。'});}
   return false
  }
  finally{pending=false}
 }
 async function reconcile(){
  if(!unconfirmed||pending)return false;
  const lost=unconfirmed;
  pending=true;
  try{
   const res=await send(new Request(handuLoopbackURL,{method:'GET'}));
   if(!res?.ok||unconfirmed!==lost||serial!==lost.ticket)return false;
   const next=await res.json();
   const phases={begin:'approach',wait:'waiting',board:'riding',alight:'alighted',continue:'finished'};
   if(serial!==lost.ticket||next.state!=='current-trip'||next.route!==handuRoute||
      next.ack?.action!==lost.action||next.ack?.requestId!==lost.requestId||next.phase!==phases[lost.action]){
    publish({state:view,notice:'没有核对到同一次回执，保持原状态。'});return false
   }
   view=next.phase;unconfirmed=null;
   // This is explicitly a recovered record, not a second action. Do not
   // move feet, re-board, or claim a final foot route has started/arrived.
   publish({state:next.phase==='finished'?'foot-plan-ready':view,recovered:true,readOnly:true});
   return true
  }catch{return false}
  finally{pending=false}
 }
 async function confirm(c,refreshPlan){
  if(view!=='preview'||!c||c!==candidate||!readAllowedModes()?.has('公交')||!validPlan(refreshPlan))return false;
  return step('begin')
 }
 return {preview,cancelPreview,confirm,reconcile,onStreetProgress:()=>step('wait'),onDoorFrame:()=>step('board'),
  onArrivingDoorFrame:()=>step('alight'),continueFromExit:()=>step('continue'),state:()=>view};
}
