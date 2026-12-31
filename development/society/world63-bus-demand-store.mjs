import {projectBusDemand} from './world63-bus-demand.mjs';

// In-process only. The caller must read a single trusted historical snapshot,
// never JSON input from a player. No schema changes on module import.
// Association rules from 5d3a168, generalized only to the two audited routes.
const sources=new Map([['silver-bus:01','silver-reviewed-timetable-v1'],
 ['federal-avenue-bus:01','federal-reviewed-timetable-v1']]);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_./-]{0,127}$/.test(x);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const time=x=>Number.isSafeInteger(x)&&x>=0;
const verdict=(status,missing)=>({status,missing,mayCharge:false,mayEdit:false});
const own=(x,key)=>x!==null&&typeof x==='object'&&Object.hasOwn(x,key);
const source=(x,tag)=>own(x,'source')&&x.source===tag;

function inspectProductionBusTariffLink({route,operator,decision}={}){
 const missing=[];
 if(!sources.has(route?.route)||!source(route,sources.get(route.route))||
    !id(route.routeRevision)||!time(route.worldMs))missing.push('reviewed-physical-route');
 if(!source(operator,'approved-world63-transit-operator-v1')||!id(operator.operatorId)||
    !id(operator.revenueLedgerId)||!id(operator.operatorAuthorizationId)||
    !digest(operator.authorizationDigest))missing.push('approved-operator-and-revenue-ledger');
 if(!source(decision,'verified-world63-fare-decision-v1')||!id(decision.decisionId)||
    !digest(decision.approvalDigest)||!id(decision.tariffId)||!id(decision.tariffRevision)||
    !time(decision.effectiveMs)||!time(decision.endsMs)||decision.endsMs<=decision.effectiveMs)
  missing.push('verified-decision-and-tariff-revision');
 if(missing.length)return verdict('unavailable',missing);
 if(decision.route!==route.route||decision.routeRevision!==route.routeRevision||
    decision.operatorId!==operator.operatorId||decision.revenueLedgerId!==operator.revenueLedgerId||
    decision.operatorAuthorizationId!==operator.operatorAuthorizationId||
    decision.operatorAuthorizationDigest!==operator.authorizationDigest||
    route.worldMs<decision.effectiveMs||route.worldMs>=decision.endsMs)
  return verdict('unavailable',['matching-current-route-operator-decision']);
 return verdict('linked-review-only',[]);
}


// Quote rules from fff9733. Private route argument is pinned by the check above.
const label=v=>typeof v==='string'&&/^[0-9A-Za-z:_-]{1,192}$/.test(v);

const fail=code=>({ok:false,state:'unavailable',code});

// Inputs and readers are supplied by the world service, not a browser request
// body. readApprovedFares must return all applicable published approvals, and
// readOfficialReceivable must resolve their account through formal accounting.
async function readReviewedBusFare(routeKey,{serviceId,worldMs}={},
 {readOperatingService,readApprovedFares,readOfficialReceivable}={}){
 if(!label(serviceId)||!time(worldMs))return fail('bad-fare-scope');
 if([readOperatingService,readApprovedFares,readOfficialReceivable].some(x=>typeof x!=='function'))
  return fail('fare-authority-unavailable');
 try{
  const service=await readOperatingService(serviceId,worldMs);
  if(service?.status!=='operating'||service.serviceId!==serviceId||service.routeKey!==routeKey||
     !label(service.worldEpoch)||!time(service.openedWorldMs)||!time(service.departWorldMs)||
     worldMs<service.openedWorldMs||worldMs>=service.departWorldMs)return fail('service-not-current');
  if(!label(service.operatorId))return fail('fare-authority-unavailable');
  const scope=Object.freeze({routeKey,worldEpoch:service.worldEpoch,operatorId:service.operatorId,serviceId,worldMs});
  const rates=await readApprovedFares(scope);
  if(!Array.isArray(rates)||rates.length>32)return fail('fare-authority-unavailable');
  // Half-open windows, expressed in the same authoritative game clock.
  const inScope=rates.filter(r=>r?.routeKey===routeKey&&r.worldEpoch===scope.worldEpoch&&r.operatorId===scope.operatorId);
  if(inScope.some(r=>!time(r.validFromWorldMs)||!time(r.validUntilWorldMs)||r.validFromWorldMs>=r.validUntilWorldMs))
   return fail('rate-invalid');
  const current=inScope.filter(r=>r.validFromWorldMs<=worldMs&&worldMs<r.validUntilWorldMs);
  if(current.length!==1)return fail(current.length?'rate-ambiguous':'rate-unavailable');
  const rate=current[0];
  if(rate.state!=='approved'||!label(rate.approvalId)||!label(rate.fareVersion)||!label(rate.receivableRef)||
     rate.currency!=='federal-coins'||!Number.isSafeInteger(rate.amount)||rate.amount<=0)return fail('rate-invalid');
  const payee=await readOfficialReceivable(rate.receivableRef,scope);
  if(payee?.state!=='active'||payee.kind!=='operator-receivable'||payee.currency!==rate.currency||
     payee.ref!==rate.receivableRef||payee.operatorId!==scope.operatorId||payee.worldEpoch!==scope.worldEpoch)
   return fail('payee-unverified');
  return {ok:true,state:'quoted',routeKey,serviceId,worldEpoch:scope.worldEpoch,operatorId:scope.operatorId,
   fareVersion:rate.fareVersion,approvalId:rate.approvalId,amount:rate.amount,currency:rate.currency,
   receivableRef:rate.receivableRef,validFromWorldMs:rate.validFromWorldMs,
   validUntilWorldMs:Math.min(rate.validUntilWorldMs,service.departWorldMs)};
 }catch{return fail('fare-authority-unavailable')}
}


// Internal isolated Node SQLite pilot only. This capability is not a formal
// operator grant; never mount these writes on the official Worker or DB.
export const isolatedBusDemandScope=Symbol('world63-isolated-bus-demand-v1');
const forbiddenTables=['society_world','society_entities','society_receipts','users','sessions','bank_accounts','society_presence'];
const hasFormalTables=db=>db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND lower(name) IN ("+forbiddenTables.map(()=>'?').join(',')+")").get(...forbiddenTables).n!==0;
function isolatedStore(db,scope){
 if(scope!==isolatedBusDemandScope||!db?.prepare)return false;
 try{if(hasFormalTables(db))return false;const rows=db.prepare('SELECT mode FROM bus_demand_isolated_marker').all();return rows.length===1&&rows[0].mode==='isolated-bus-demand-v1'}catch{return false}
}
export function installDemandStore(db,scope){
 if(scope!==isolatedBusDemandScope||!db?.prepare||hasFormalTables(db))throw Error('isolated demand store required');
 db.exec(`
 CREATE TABLE IF NOT EXISTS bus_demand_isolated_marker(mode TEXT PRIMARY KEY CHECK(mode='isolated-bus-demand-v1')) STRICT;
 INSERT INTO bus_demand_isolated_marker VALUES('isolated-bus-demand-v1') ON CONFLICT(mode) DO NOTHING;
 CREATE TABLE IF NOT EXISTS bus_demand_runs (
  run_key TEXT PRIMARY KEY NOT NULL, evidence TEXT NOT NULL, outcome TEXT NOT NULL
 ) STRICT;
 CREATE TABLE IF NOT EXISTS bus_demand_complaints (
  filing_key TEXT PRIMARY KEY NOT NULL, first_run TEXT NOT NULL REFERENCES bus_demand_runs(run_key),
  reasons TEXT NOT NULL, filed_world_ms INTEGER NOT NULL
 ) STRICT;
 CREATE TABLE IF NOT EXISTS bus_demand_gatherings (
  incident_key TEXT PRIMARY KEY NOT NULL, first_run TEXT NOT NULL REFERENCES bus_demand_runs(run_key),
  participants TEXT NOT NULL
 ) STRICT;`);
}

const same=(obj,ref,keys)=>keys.every(k=>obj?.[k]===ref[k]);
const rateScope=['worldEpoch','routeKey','operatorId'];

// Independent snapshots can safely race. The final revision comparison must be
// synchronous and read through this exact SQLite connection under its write lock.
export async function recordDemand(db,point,readAuthorities,readCurrentRevision,scope){
 if(!isolatedStore(db,scope))return fail('isolated-store-required');
 if(!label(point?.serviceId)||!time(point.worldMs)||!sources.has(point.routeKey)||
   !label(point.worldEpoch)||typeof readAuthorities!=='function'||typeof readCurrentRevision!=='function')
  return fail('invalid-scope');
 let writing=false;
 try{
  const p=Object.freeze({serviceId:point.serviceId,worldMs:point.worldMs,routeKey:point.routeKey,worldEpoch:point.worldEpoch});
  const {service:s,route,operator,decision,rates,receivable,cohort,conditions,revision}=structuredClone(await readAuthorities(p));
  if(!label(revision)||!same(s,p,['serviceId','worldEpoch','routeKey'])||s.decisionWorldMs!==p.worldMs||
    s.doors!==true||!label(s.topologyVersion)||s.routeKey!==route?.route||s.topologyVersion!==route.routeRevision||
    route.worldMs!==p.worldMs||operator?.operatorId!==s.operatorId||
    ![operator,decision,route].every(row=>row?.worldEpoch===s.worldEpoch)||
    inspectProductionBusTariffLink({route,operator,decision}).status!=='linked-review-only')
   return fail('unverified-tariff-link');
  const q=await readReviewedBusFare(s.routeKey,p,{
   readOperatingService:()=>s,readApprovedFares:()=>rates,readOfficialReceivable:()=>receivable
  });
  if(!q.ok)return q;
  const rate=rates.find(r=>same(r,q,rateScope)&&r.validFromWorldMs<=p.worldMs&&p.worldMs<r.validUntilWorldMs);
  if(!same(rate,decision,['approvalDigest','tariffId','amount','currency'])||
     rate.approvalId!==decision.decisionId||rate.fareVersion!==decision.tariffRevision||
     rate.validFromWorldMs!==decision.effectiveMs||rate.validUntilWorldMs!==decision.endsMs||
     q.receivableRef!==operator.revenueLedgerId)return fail('rate-decision-mismatch');
  const result=await projectBusDemand(p,()=>({service:s,quote:q,cohort,conditions}));
  if(!result.ok)return result;
  const run=JSON.stringify([s.worldEpoch,s.routeKey,s.serviceId]);
  const evidence=JSON.stringify([s.operatorId,s.topologyVersion,s.from,s.to,s.vehicleId,s.arrivalPhase,
    s.decisionWorldMs,q.approvalId,q.fareVersion,q.amount,q.receivableRef,decision.approvalDigest,
    operator.authorizationDigest,cohort.cohortVersion,conditions.incidentId,revision]);
  const outcome=JSON.stringify(result);
  db.exec('BEGIN IMMEDIATE');writing=true;
  if(!isolatedStore(db,scope)||readCurrentRevision(db,p)!==revision){
   db.exec('ROLLBACK');writing=false;return fail('snapshot-changed');
  }
  const old=db.prepare('SELECT evidence,outcome FROM bus_demand_runs WHERE run_key=?').get(run);
  if(old){
   db.exec('ROLLBACK');writing=false;
   if(old.evidence!==evidence||old.outcome!==outcome)return fail('conflicting-run');
   return {...result,replay:true,newComplaints:0,newGatherings:0};
  }
  db.prepare('INSERT INTO bus_demand_runs VALUES (?,?,?)').run(run,evidence,outcome);
  const file=db.prepare('INSERT INTO bus_demand_complaints VALUES (?,?,?,?) ON CONFLICT(filing_key) DO NOTHING');
  let newComplaints=0,newGatherings=0;
  for(const c of result.complaints)
   newComplaints+=file.run(c.key,run,JSON.stringify(c.reasons),s.decisionWorldMs).changes;
  if(result.gathering){
   const key=JSON.stringify([s.worldEpoch,s.operatorId,s.routeKey,conditions.incidentId]);
   newGatherings=db.prepare('INSERT INTO bus_demand_gatherings VALUES (?,?,?) ON CONFLICT(incident_key) DO NOTHING')
    .run(key,run,JSON.stringify(result.gathering.participants)).changes;
  }
  db.exec('COMMIT');writing=false;
  return {...result,replay:false,newComplaints,newGatherings};
 }catch(e){
  if(writing)db.exec('ROLLBACK');
  return fail(e?.errcode===5?'store-busy':'demand-write-failed');
 }
}
