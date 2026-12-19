// Isolated and read-only. Accepts fixture data, not a DB binding, service
// connector, HTTP client, production login, or runnable successor transaction.
import {chooseOwnHumanContinuation} from '../development/society/world63-lineage-candidate.mjs';
import {apartment,wards} from '../site/city2d-atlas.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {checkIsolatedRecoveryEvidence} from './isolated-lineage-recovery.mjs';

export const lineageDryRunUrl='https://lineage-preflight.invalid/isolated/lineage-check';
const r139='afc5a7d085476981b0533808cbe2d21cdc81a632';
const initIds=new Set(['national-initial-world.formal.v1','national-initial-world.formal.v2']);
const releaseGate='development-nonlethal-v1';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(v);
const nonnegative=v=>Number.isSafeInteger(v)&&v>=0;
const pos=v=>Number.isSafeInteger(v)&&v>0;
const values=o=>o&&typeof o==='object'?Object.values(o):[];
const list=v=>Array.isArray(v)?v:[];
const policyDisabled=p=>p?.mortality==='disabled'&&p.revision===releaseGate;
const json=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',Vary:'Authorization'}});
const failure=(status,code)=>json(status,{status:code,executed:false,production:false});
const hex=async input=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 new TextEncoder().encode(JSON.stringify(input)))),x=>x.toString(16).padStart(2,'0')).join('');

export function createIsolatedLineagePreflight(options={}){return preflight(options,false)}
export function createRecoveryVerifiedLineagePreflight(options={}){return preflight(options,true)}
function preflight({enabled=false,fixture=null,recoveryEvidence=null}={},requireRecoveryEvidence){
 // Isolation is explicit on both factory and fixture. Data only: no implicit
 // prod readers or generic callback can be attached to this inspection API.
 const src=fixture?.mode==='lineage-dry-run-fixture-v1'?structuredClone(fixture):null;
 const open=enabled===true&&src!==null;
 const passes=new Map();
 for(const subject of list(src?.approvedQa)){
  if(open&&subject?.role==='ordinary-qa'&&subject.approval==='approved-readonly-lineage'&&
      id(subject.uid)&&!passes.has(subject.uid))
   passes.set(subject.uid,crypto.randomUUID());
 }
 const tokenOwner=new Map([...passes].map(([uid,token])=>[token,uid]));
 return Object.freeze({
  sessionFor(uid){return passes.get(uid)??null;},
  async fetch(request){
   if(!open||!request)return failure(404,'preflight-disabled');
   const url=new URL(request.url);
   if(url.origin+url.pathname!==lineageDryRunUrl)return failure(404,'preflight-disabled');
   if(request.method!=='GET'||url.search)return failure(405,'read-only-no-selectors');
   const token=request.headers.get('authorization');
   const uid=token?.startsWith('Bearer ')?tokenOwner.get(token.slice(7)):null;
   if(!uid)return failure(403,'qa-scope-required');
   const missing=new Set(),want=(ok,key)=>{if(!ok)missing.add(key);};
   const world=src.world,epoch=world?.epoch,p=world?.state?.people?.[uid],state=world?.state;
   const verifiedEpoch=initIds.has(epoch?.request_id)&&epoch.command==='initial-national-world'&&nonnegative(epoch.world_ms);
   const clockOk=verifiedEpoch&&nonnegative(world?.tick)&&nonnegative(world?.worldMs)&&world.worldMs>=epoch.world_ms&&
    world.paused===false;
   want(src.baseline?.git===r139&&src.baseline.schemaPinned===true&&policyDisabled(src.baseline.policy),
    'pinned-release-schema-and-nonlethal-policy');
   want(pos(world?.version)&&verifiedEpoch&&clockOk,'current-world-epoch-and-clock');
   const recovery=requireRecoveryEvidence?checkIsolatedRecoveryEvidence(recoveryEvidence,{
    uid,cid:p?.cid,generation:p?.generation,epoch,version:world?.version,worldMs:world?.worldMs
   }):null;
   want(requireRecoveryEvidence?recovery==='verified-isolated':
    src.restoreDrill?.result==='isolated-restore-verified'&&src.restoreDrill?.git===r139,
    'verified-isolated-restore-drill');
   const roleOk=p&&id(p.cid)&&pos(p.generation)&&p.generation<Number.MAX_SAFE_INTEGER&&!p.suspended;
   want(roleOk,'native-old-role');
   const terminal=src.terminals?.[uid];
   const terminalOk=roleOk&&terminal?.source==='verified-fixture-terminal'&&terminal.actorKind==='human'&&
    terminal.state==='confirmed-death'&&id(terminal.eventId)&&terminal.ownerId===uid&&terminal.cid===p.cid&&
    terminal.generation===p.generation&&nonnegative(terminal.worldMs)&&clockOk&&terminal.worldMs<=world.worldMs&&
    terminal.epoch===epoch.request_id&&terminal.epochMs===epoch.world_ms&&
    (p.deceased===true||p.lifeStatus==='deceased'||p.incident?.stage==='dead');
   want(terminalOk,'authoritative-terminal-receipt');
   const registry=list(src.registry?.rows),identityRegistryOk=verifiedEpoch&&Array.isArray(src.registry?.rows)&&src.registry?.complete===true&&
    src.registry?.epoch===epoch.request_id&&src.registry.epochMs===epoch.world_ms&&src.registry.version===world.version;
   const archived=roleOk?registry.filter(x=>x?.cid===p.cid):[];
   want(identityRegistryOk&&archived.length===1&&archived[0].uid===uid&&archived[0].generation===p.generation&&
    archived[0].state==='historical-terminal','old-cid-history-and-complete-registry');
   const selection=src.selections?.[uid];
   const matching=selection&&id(selection.nextCid)?registry.filter(x=>x?.cid===selection.nextCid):[];
   const row=matching.length===1?matching[0]:null;
   const approved=terminalOk&&identityRegistryOk&&row?.uid===uid&&row.state==='reserved'&&
    row.reservedFor===terminal.eventId&&row.generation===p.generation+1&&
    src.registry.claimsComplete===true&&Array.isArray(src.registry.existingClaims)&&
    !src.registry.existingClaims.some(x=>x?.eventId===terminal.eventId)&&
    !registry.some(x=>x?.uid===uid&&x.state==='active')&&
    chooseOwnHumanContinuation({terminal,authenticatedUid:uid,selection,
     avatar:{cid:row.cid,ownerId:row.uid,state:'available',reservedFor:row.reservedFor}}).status==='candidate';
   want(approved,'sole-authorized-new-cid-and-unclaimed-event');
   const lease=p?.lease,layout=p?.leasedHomeBuild;
   const nowTick=clockOk?Math.max(world.tick,Math.floor(world.worldMs/shiftMs)):null;
   const occupancyKnown=clockOk&&Array.isArray(src.occupancy?.leases)&&src.occupancy?.version===world.version&&src.occupancy?.complete===true;
   const rowsForUnit=list(src.occupancy?.leases).filter(l=>l?.unit===lease?.unit);
   const leases=rowsForUnit.filter(l=>l.until>nowTick);
   const leaseProven=roleOk&&occupancyKnown&&lease&&nonnegative(lease.unit)&&wards[lease.unit]&&apartment(lease.unit).city===lease.city&&
    rowsForUnit.every(l=>id(l.uid)&&nonnegative(l.until)&&nonnegative(l.city))&&
    nonnegative(lease.until)&&lease.until>nowTick&&leases.length===1&&leases[0].uid===uid&&
    leases[0].city===lease.city&&leases[0].until===lease.until;
   const layoutProven=leaseProven&&pos(layout?.revision)&&Object.hasOwn(layout,'diff')&&
    layout.leaseKey===await hex([uid,p.cid,p.generation,epoch.request_id,epoch.world_ms,lease.unit,lease.until]);
   want(layoutProven,'same-effective-lease-and-saved-layout');
   const scopeKnown=pos(world?.version)&&Array.isArray(state?.firms)&&Array.isArray(state?.associations)&&
    state?.enterprises&&typeof state.enterprises==='object'&&!Array.isArray(state.enterprises)&&
    src.scopeProof?.complete===true&&src.scopeProof.version===world.version;
   want(scopeKnown,'current-transit-and-enterprise-scope');
   if(p&&['railJourney','metro2Journey','flight','busRide','coastRide','tram','ride'].some(key=>p[key]!=null))
    missing.add('unsettled-journey');
   if(p?.caravan!=null||p?.specialRoleEntitlement===true)missing.add('vehicle-or-special-rights-outside-first-batch');
   if(p&&(p.firm!=null||p.role!=null||p.work!=null||p.unit!=null||p.assignment!=null||
     values(state.firms).some(x=>x?.owner===uid||list(x?.staff).includes(uid))||
     values(state.enterprises).some(x=>x?.owner===uid)||values(state.associations).some(x=>x?.owner===uid&&x.form!=null)))
    missing.add('enterprise-or-employment-review');
   return json(200,{status:missing.size?'missing-proof':'isolated-evidence-complete',missing:[...missing],
    executed:false,production:false,...(requireRecoveryEvidence?{recovery}:{})});
  }
 });
}
