// Internal operator only. Prepare a new isolated D1 (schemas, verified empty
// marker, no formal tables, v2 install guard) before calling. Do not expose
// this bootstrap or input to HTTP. No real player/NPC admissions or wallets.
import {libraryQualified,libraryRoles} from './world63-pop-library-qualification.mjs';
import {libraryScope,libraryEmployer,seedLibraryCopy,libraryBootstrap} from './world63-pop-library-ledger.mjs';
import {multiSceneVersion,readMultiSceneConfig} from './world63-occupation-pilot-scene-v2.mjs';
import {createPilotSceneOwner} from './world63-occupation-pilot-scene.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {initializeD1OccupationPilot,createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope as scope,occupationCurrency as currency} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
export const approvedLibrarySceneBootstrap=Symbol('operator-approved isolated sector scene bootstrap');
const tag={scope,formal:false},city=1,districtId='YD-XL-02-D01';
const specs=[{sector:5,cfg:libraryScope,employer:libraryEmployer,roles:[['teacher',0],['staff',3]]}];
const people=['local-10633-10690-0','local-10631-10691-0','local-10635-10690-0'];
export function librarySceneManifest(sector){
 const s=specs.find(x=>x.sector===sector);if(!s)return null;
 return structuredClone({...s,city,districtId,capacity:3,initialClock:Date.UTC(2026,11,26,0,0),actors:s.roles.map(([role,slot],i)=>({role,slot,localId:people[i],actorIndex:4380+i})),formal:false});
}
const fail=reason=>({ok:false,reason,formal:false});
// A failed bootstrap remains a private inactive staging DB; do not publish or
// reinitialize over partially seeded state. Operator verifies and discards only
// that new independent DB when necessary.
export async function bootstrapLibraryScene(db,sector,approval){
 if(approval!==approvedLibrarySceneBootstrap)return fail('no-bootstrap-approval');
 const m=librarySceneManifest(sector);if(!m||!db?.prepare||!db?.batch)return fail('invalid-sector-scope');
 const {cfg,employer,actors}=m,read=(s,...v)=>db.prepare(s).bind(...v).first(),run=(s,...v)=>db.prepare(s).bind(...v).run();
 try{
  const realm=await read("SELECT count(*) n FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1' AND (SELECT count(*) FROM pop_pilot_meta)=1 AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))",cfg.pilotId,cfg.epoch);
  if(realm?.n!==1||!(await read('SELECT allowed FROM pop_pilot_scene_v2_install_guard WHERE id=1'))?.allowed)return fail('not-new-isolated-realm');
  for(const table of ['pop_pilot_scene_v2_config','pop_pilot_duty_head','pop_pilot_identity_proofs','pop_pilot_economy_head','pop_pilot_scene_state','pop_pilot_duty_binding'])if((await read('SELECT count(*) n FROM '+table)).n!==0)return fail('pilot-not-empty');
  const homes=actors.map(a=>readLocalResidentEvidence({city,localId:a.localId}));if(homes.some(h=>!h.ok||h.mapIdentity.student))return fail('mapped-homes-unavailable');
  await run('INSERT INTO pop_pilot_scene_v2_config VALUES(?,?,?,?,?)',cfg.pilotId,cfg.epoch,multiSceneVersion,employer,m.capacity);
  await run('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)',cfg.epoch,'private-pop-duty-d1-v1',1,1,m.initialClock,0);
  const plan=occupationCapacityPlan(),base=populationGroup(plan,city,districtId),count=actors.length;
  const group=populationGroup(plan,city,districtId,{minor:0,retired:0,unemployed:count,otherInactive:0,unclassified:base.counts.unclassified-count});
  group.pinned={...group.counts,unemployed:0};
  const ids=[];
  for(const [i,a] of actors.entries()){
   const p={source:'synthetic-independent-civil-register',localId:a.localId,proofId:cfg.pilotId+':civil:'+i,proofRevision:1,actorIndex:a.actorIndex,generation:1,city,districtId,homePlotId:homes[i].home.plotId,originDistrictId:null,age:31,education:12,experience:3,minWage:12,certificates:[libraryRoles[a.role].certificate],preferences:Array.from({length:12},(_,k)=>k===sector?1000:0),employmentStatus:'unemployed'};
   const reg=await registerApprovedPilotLocalProof(db,cfg,p,approvedPilotIdentityBootstrap);if(!reg.ok)return fail(reg.code);
   const adm=await activatePilotLocalIdentity(db,{...cfg,localId:a.localId,proofId:p.proofId,proofRevision:1,expectedRevision:0,requestId:cfg.pilotId+':admit:'+i});if(!adm.ok)return fail(adm.code);
   const id=await readPilotLocalIdentity(db,{...cfg,localId:a.localId});if(!id.ok||!libraryQualified(id,a.role))return fail('private-library-qualification-unavailable');ids.push(id);
  }
  const principal='server:'+cfg.pilotId,auth=new Map(),opts={requestedScope:scope,pilotId:cfg.pilotId,epoch:cfg.epoch,plan,serverPrincipal:principal,readAuthority:key=>auth.get(key)},plotId='district-'+city+'-'+sector;
  const init=await initializeD1OccupationPilot(db,{...opts,seed:{...tag,epoch:cfg.epoch,groups:[group],members:ids.map((p,i)=>({...tag,localId:p.localId,cid:p.cid,generation:p.generation,identityRevision:p.revision,wallet:'pilot-wallet:'+i})),wallets:ids.map((_,i)=>({...tag,id:'pilot-wallet:'+i,balance:0})),employers:[{...tag,id:employer,city,districtId,sector,revision:1,capacity:count,open:true,hiring:true,existing:true,institution:'enterprise',funding:{kind:'operating',sourceRef:cfg.pilotId+':isolated-operating-fund',amount:100,isolated:true},roles:actors.map(a=>({key:'base:'+a.slot,capacity:1,verifiedIncumbents:0,wagePerShift:14,currency})),worksite:{city,sector,plotId,floor:1},desk:{source:'mapped-default-service-point',room:plotId+':1',position:[420,250]},shifts:[{startMinute:480,durationMinutes:240}],shiftMs:14400000}]}});
  if(!init.ok)return fail(init.reason);
  const econ=createD1OccupationEconomy(db,opts);
  // Explicit trial employment, no official vacancies or wages. The original
  // economy owner processes each normal transition and enforces unique custody.
  for(const [i,id] of ids.entries()){
   const intent={principal,city,districtId,expectedGroupRevision:i,from:'unemployed',to:'employed:'+sector,count:1,source:null,target:{employerId:employer,roleKey:'base:'+actors[i].slot,expectedRevision:i+1},named:{localId:id.localId,cid:id.cid,generation:id.generation,expectedIdentityRevision:id.revision,assignmentId:cfg.pilotId+':job:'+i}};
   const authorityId=cfg.pilotId+':permit:'+i,requestId=cfg.pilotId+':hire:'+i;
   auth.set(authorityId,{id:authorityId,scope,epoch:cfg.epoch,kind:'transition',approved:true,intent,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
   const placed=await econ.applyTransition({...intent,authorityId,requestId});if(!placed.ok)return fail(placed.reason);
  }
  const copy=await seedLibraryCopy(db,libraryBootstrap);if(!copy.ok)return fail('library-copy-seed-failed');
  return {ok:true,formal:false,synthetic:true,actors:count,commuteRecords:0,attendanceRecords:0,wagesPaid:0};
 }catch{return fail('private-bootstrap-failed')}
}
export function librarySceneActions(db,sector){
 const m=librarySceneManifest(sector);
 if(!m)return null;const roles=Object.fromEntries(m.actors.map(a=>[a.role,a.localId]));
 const open=async()=>{const cfg=await readMultiSceneConfig(db,m.cfg);return cfg?.employerId===m.employer?createPilotSceneOwner(db,m.cfg,{sceneVersion:multiSceneVersion}):null};
 const keys={'start-commute':'startCommute','advance-commute':'advanceCommute','check-in':'checkIn','wait-for-shift':'waitForShift'};
 return {
  async get(role){
   const o=await open();if(!o)return null;
   if(!Object.hasOwn(roles,role))return null;
   const v=await o.view(roles[role]);return v.ok?{ok:true,formal:false,scene:v.scene}:null
  },
  async action(input,role){
   const o=await open();const method=keys[input?.action];
   if(!o||!method||!Object.hasOwn(roles,role)||typeof input.requestId!=='string'||Object.keys(input).some(k=>!['action','requestId',...(method==='startServiceTask'?['task']:[])].includes(k)))return null;
   return o[method]({selection:roles[role],requestId:input.requestId,...(method==='startServiceTask'?{task:input.task}:{})});
  }
 }
}
