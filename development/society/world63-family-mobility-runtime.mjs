// Explicit owner assembly. The HTTP worker exposes only signed self-service
// projections. Dispatch and the licence / activity / budget offices stay
// server-side. Neither startup nor a request performs a schema migration.
import {familyVehiclePath,createFamilyVehicleGateway,familyGatewayAuthority} from './world63-family-mobility-gateway.mjs';
import {createFamilyService,familyServiceAuthority} from './world63-family-mobility-service.mjs';
import {familyVehicleReadAuthority} from './world63-family-vehicle-feed-core.mjs';
import {createNationalVehicleRegister} from './world63-family-vehicle-feed-national.mjs';
import {createFamilyHandoff,hasFamilyDrivingGrant,familyHandoffAuthority,familyHandoffPath} from './world63-family-mobility-handoff.mjs';
import {createFamilyFinance,familyFinanceAuthority,familyFinancePath} from './world63-family-mobility-loans.mjs';
import {readFamilyLicence,licensedAssignment} from './world63-family-mobility-rights.mjs';
import {assignedFamilyUse} from './world63-family-mobility-assignment.mjs';
import {readFamily} from './world63-family-mobility-roster.mjs';
import {createFamilyDispatch,familyDispatchAuthority,readDispatchPin} from './world63-family-mobility-dispatch.mjs';
import {openNationalFamilyObservation,familyObservationAuthority} from './world63-family-mobility-observe.mjs';
import * as drive from './world63-family-mobility-driving.mjs';

export const familyRuntimeAuthority=Symbol('approved national Worker assembly');
const denied=(status=404)=>Response.json({error:'unavailable'},{status,headers:{'Cache-Control':'private, no-store'}});

// Extra nearby blockers only. The market independently reads both real
// spaces, including live family bodies, again inside the same debit batch.
async function readPeers(env,q){
 const {results}=await env.XILE_DB.prepare(`SELECT p.x,p.y FROM world63_formal_motion_heads h
  CROSS JOIN society_presence p INDEXED BY society_nearby
  WHERE h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=? AND h.cid=? AND h.generation=?
   AND h.topology_hash=? AND p.actor<>h.subject_key AND p.room='street' AND p.vehicle=1
   AND p.x BETWEEN h.x-300 AND h.x+300 AND p.y BETWEEN h.y-300 AND h.y+300
   AND p.seen>=CAST(unixepoch('subsec')*1000 AS INTEGER)-2000 LIMIT 129`)
  .bind(q.epochId,q.epochAt,q.uid,q.cid,q.generation,q.topologyHash).all();
 if(results.length>128)throw Error('附近车辆过多，暂缓交车');
 return results;
}

export function createFamilyVehicleRuntime({site,bank=site,manifestId,readModes,readFrame,readServices,projectionProof,mapLink=false,
 channels=null}={},authority){
 if(authority!==familyRuntimeAuthority||typeof site?.fetch!=='function'||typeof bank?.fetch!=='function'||typeof manifestId!=='string'||
   !manifestId||manifestId.length>128||manifestId.trim()!==manifestId||
   [readModes,readFrame,readServices].some(f=>f!=null&&typeof f!=='function')||readServices&&!projectionProof)return null;
 const readAssignment=licensedAssignment(assignedFamilyUse(manifestId));
 const readAccess=async(env,subject,identity)=>{
  const db=env.XILE_DB,q={...subject,manifestId};
  const family=await readFamily(db,q);
  const m=family?.members.find(p=>p.ordinal===q.ordinal&&p.sourceKind==='player'&&p.sourceKey===q.uid&&p.stateHash===q.stateHash);
  if(!m)return null;
  const licence=await readFamilyLicence(db,q,m);
  const modes=readModes?await readModes(env,subject):['walk'];
  const selection=licence&&await readAssignment(env,subject);
  return {...q,verified:true,canRead:true,canPurchase:false,availableModes:modes,
   licenceRemainingMs:licence?licence.until-q.worldMs:null,
   canDrive:await hasFamilyDrivingGrant(env,identity,selection,drive,familyHandoffAuthority)};
 };
 // Only the owner's private snapshot pass can request a demand projection.
 // The signed map can receive a count for its own household, never a list
 // of instance IDs, individual incomes or underwriting criteria.
 const openObservation=(env,pin,planning)=>openNationalFamilyObservation(env,pin,{
  readServices:planning&&readServices?scope=>readServices(env,scope):undefined,projectionProof,
  readFrame:readFrame?scope=>readFrame(env,scope):undefined
 },familyObservationAuthority);
 const snapshot=async env=>{
  const pin=await readDispatchPin(env,manifestId,familyDispatchAuthority);
  return pin?openObservation(env,pin,true):null;
 };
 const readRegistry=async(env,q,world)=>{
  if(readFrame){
   const source=await openObservation(env,q,false);
   return source?.readMobility(env,q)??null;
  }
  return createNationalVehicleRegister({manifestId,world},familyVehicleReadAuthority).readRegistry(env,q);
 };
 const routes=new Map([
  [familyVehiclePath,createFamilyVehicleGateway({readAccess,readRegistry},familyGatewayAuthority)],
  [familyFinancePath,createFamilyFinance({manifestId,bank,readPeers,mapLink},familyFinanceAuthority)],
  [familyHandoffPath,createFamilyHandoff({drive,readAssignment,mapLink},familyHandoffAuthority)]
 ]);
 const dispatch=createFamilyDispatch({manifestId},familyDispatchAuthority);
 if(!dispatch||[...routes.values()].some(handle=>!handle))return null;
 const service=channels===null?null:createFamilyService({manifestId,channels,step:dispatch.step},familyServiceAuthority);
 if(channels!==null&&!service)return null;
 const worker=Object.freeze({...site,async fetch(request,env,ctx){
  const path=new URL(request.url).pathname;
  if(path==='/open-world'){
   const page=await site.fetch(request,env,ctx);
   if(!page.ok||!page.headers.get('Content-Type')?.startsWith('text/html'))return page;
   const policy=page.headers.get('Content-Security-Policy'),origin=new URL(request.url).origin;
   const existing=origin+'/api/world/world63/society';
   const directives=policy?.split(';');
   const clauses=directives?.filter(line=>line.trim().startsWith('connect-src '));
   if(clauses?.length!==1||!clauses[0].split(/\s+/).includes(existing))return page;
   const urls=[...routes.keys()].map(p=>origin+p);
   const headers=new Headers(page.headers);
   headers.set('Content-Security-Policy',directives.map(line=>line===clauses[0]?
    [line,...urls.filter(url=>!line.split(/\s+/).includes(url))].join(' '):line).join(';'));
   return new Response(page.body,{status:page.status,statusText:page.statusText,headers});
  }
  if(path!==familyVehiclePath&&!path.startsWith(familyVehiclePath+'/'))return site.fetch(request,env,ctx);
  const handle=routes.get(path);
  if(!handle)return denied();
  // Cash, loan and loan repayments have a single posting path.
  if(path===familyVehiclePath&&request.method!=='GET')return denied(405);
  return handle(request,env);
 }});
 return Object.freeze({worker,step:dispatch.step,snapshot,...(service?{service}:{})});
}
