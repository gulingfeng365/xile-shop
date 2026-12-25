// Runtime-neutral, server-only action coordinator for the dedicated, non-player POP pilot.
// Browser input supplies only an approved map ID and idempotency request identifier.
// All identity, qualification, wages, role capacity, and authorization are read server-side.
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {evaluatePilotHire,pilotHireCommand,careerPilotScope} from './world63-career-pilot.mjs';
import {occupationScope,occupationRole} from './world63-occupation-roster.mjs';
export const occupationCoordinatorScope='isolated-world63-occupation-coordinator-v1';
const fail=reason=>({ok:false,formal:false,reason:typeof reason==='string'&&/^[a-z0-9-]{1,80}$/.test(reason)?reason:'pilot-store-unavailable'});
const slug=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,80}$/.test(s);
const local=s=>typeof s==='string'&&/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(s);
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const scopeOK=s=>s?.mode==='isolated-nonplayer-v1'&&slug(s.pilotId)&&slug(s.epoch);
const validInput=x=>x&&Object.keys(x).length===2&&Object.keys(x).every(k=>['requestId','selection'].includes(k))&&slug(x.requestId)&&local(x.selection);
function validProof(p,map,scope,id){
 return p?.ok===true&&p.synthetic===true&&p.formal===false&&p.principalKind==='npc'&&p.localId===id&&p.pilotId===scope.pilotId&&
 p.epoch===scope.epoch&&typeof p.cid==='string'&&p.cid.startsWith('npc-pilot:')&&int(p.generation,1)&&int(p.identityRevision,1)&&
 int(p.actorIndex,3780)&&int(p.city,0,62)&&typeof p.districtId==='string'&&p.homePlotId===map.home?.plotId&&p.city===map.city&&
 map.mapIdentity?.student===false&&int(p.age,18,120)&&int(p.education,0,20)&&int(p.experience)&&int(p.minWage)&&
 Array.isArray(p.certificates)&&p.certificates.every(c=>typeof c==='string'&&c.length>0&&c.length<=160)&&
 Array.isArray(p.preferences)&&p.preferences.length===12&&p.preferences.every(v=>int(v,-10000,10000));
}
function roleDisplay(config,id,roleKey){
 const e=config.employers.find(e=>e.id===id);
 return e?occupationRole(e,roleKey,e.roleCatalog)?.title??null:null;
}
function present(r,selection,replay=false,name=null){
 if(!r?.ok)return fail(r?.reason??'transition-unavailable');
 if(r.formal!==false||r.moneyMoved!==undefined&&r.moneyMoved!==0)return fail('unexpected-ledger-result');
 // A population placement alone is never published as named employment.
 if(!r.assignmentId)return {ok:true,formal:false,state:'placed-awaiting-identity-binding',localId:selection,replay,
   populationRevision:r.populationRevision??null,actualWagesPaid:0};
 return {ok:true,formal:false,state:'employed-in-pilot',localId:selection,name,replay,assignmentId:r.assignmentId,
   populationRevision:r.populationRevision??null,moneyMoved:r.moneyMoved??0,actualWagesPaid:0};
}
export function createPilotOccupationCoordinator({openEconomy,readPilotIdentity,readApprovedConfig,authorizeTransition}={}){
 if([openEconomy,readPilotIdentity,readApprovedConfig,authorizeTransition].some(v=>typeof v!=='function'))
   throw new TypeError('trusted occupation coordinator services required');
 async function prepare(db,scope,selection,economy){
   if(!scopeOK(scope)||!local(selection))return fail('invalid-selection');
   const person=await readPilotIdentity(db,{pilotId:scope.pilotId,epoch:scope.epoch,localId:selection});
   if(!person?.ok)return fail('identity-unavailable');
   const map=readLocalResidentEvidence({city:person.city,localId:selection});
   if(!map?.ok||!validProof(person,map,scope,selection))return fail('map-or-civil-evidence-mismatch');
   const existing=await economy.readAssignmentForPilot('local-assignment:'+selection);
   if(existing){
     if(existing.formal!==false||existing.epoch!==scope.epoch||existing.cid!==person.cid||existing.generation!==person.generation||existing.identityRevision!==person.identityRevision||
        existing.active!==true)return fail('assignment-identity-mismatch');
     return {ok:true,person,map,existing};
   }
   if(person.employmentStatus!=='unemployed')return fail('not-in-labor-market');
   const config=await readApprovedConfig(db,scope,person);
   if(!config||config.syntheticOnly!==true||!slug(config.approvalId)||!slug(config.principal)||
      !int(config.workingAge,18,120)||!int(config.retirementAge,config.workingAge+1,120)||
      !Array.isArray(config.employers)||!config.employers.length||config.employers.length>32)return fail('pilot-policy-unavailable');
   const snapshot=await economy.careerSnapshot();
   if(!snapshot||!int(snapshot.revision)||typeof snapshot.population!=='function'||typeof snapshot.quote!=='function')
      return fail('career-snapshot-unavailable');
   const group=snapshot.population(person.city,person.districtId);
   if(!group||group.scope!==occupationScope||group.formal!==false||!int(group.counts?.unemployed,1))return fail('no-pilot-seeking-population');
   // Only one independently approved existing local participant may be selected per request.
   // Freeze the remainder of this isolated clone; it is not a full formal NPC census.
   const g={...group,pinned:{...group.counts,unemployed:group.counts.unemployed-1}};
   const pilot={ok:true,scope:careerPilotScope,formal:false,syntheticOnly:true,approvalId:config.approvalId,
     group:g,workingAge:config.workingAge,retirementAge:config.retirementAge,
     cohort:{id:'pilot:'+person.localId,revision:person.identityRevision,city:person.city,districtId:person.districtId,count:1,
       age:person.age,education:person.education,experience:person.experience,minWage:person.minWage,
       status:'unemployed',job:null,certificates:[...person.certificates],preferences:[...person.preferences]}};
   const decision=evaluatePilotHire(snapshot,pilot,config.employers,{epoch:scope.epoch,revision:snapshot.revision});
   return {ok:true,person,pilot,config,decision,map};
 }
 async function careerOptions(db,scope,selection){
   if(!scopeOK(scope)||!local(selection))return fail('invalid-selection');
   const economy=await openEconomy(db,scope);if(!economy)return fail('pilot-unavailable');
   const x=await prepare(db,scope,selection,economy);if(!x.ok)return x;
   if(x.existing)return {ok:true,formal:false,state:'employed-in-pilot',localId:selection,name:x.map.mapIdentity.name,
      assignmentId:x.existing.assignmentId,populationRevision:x.existing.populationRevision,
      jobLabel:occupationRole({sector:x.existing.sector},x.existing.roleKey)?.title??null,
      wageOffer:x.existing.wagePerShift,currency:x.existing.currency,offer:null,actualWagesPaid:0};
   const {decision,person,pilot,config,map}=x,r=decision?.receipt;
   return {ok:true,formal:false,localId:person.localId,name:map.mapIdentity.name,populationRevision:pilot.group.revision,
     state:decision.ok?'eligible-offer':'no-eligible-offer',
     offer:decision.ok?{role:roleDisplay(config,r.employerId,r.roleKey),wagePerShift:r.wageOffer,currency:'联邦币'}:null,
     reason:decision.ok?null:decision.reason,actualWagesPaid:0};
 }
 async function seekWork(db,scope,input){
   if(!scopeOK(scope)||!validInput(input))return fail('invalid-selection');
   const {requestId,selection}=input;
   const economy=await openEconomy(db,scope);if(!economy)return fail('pilot-unavailable');
   const previous=await economy.readActionReceipt(requestId);
   if(previous){
     if(previous.kind!=='transition'||previous.intent?.named?.localId!==selection)return fail('request-conflict');
     return present(previous.result,selection,true);
   }
   const x=await prepare(db,scope,selection,economy);if(!x.ok)return x;
   if(x.existing)return fail('already-employed-in-pilot');
   const {decision,person,pilot,config,map}=x;
   if(!decision.ok)return fail(decision.reason);
   const authorityId='career:'+scope.pilotId+':'+requestId,assignmentId='local-assignment:'+person.localId;
   if(!slug(assignmentId)||authorityId.length>120)return fail('request-identifier-too-long');
   const cmd=pilotHireCommand(pilot,decision,{principal:config.principal,requestId,authorityId});
   if(!cmd)return fail('transition-plan-unavailable');
   cmd.named={localId:person.localId,cid:person.cid,generation:person.generation,
     expectedIdentityRevision:person.identityRevision,assignmentId};
   // Authorization binds all fields of this command to a server-side proof;
   // D1 owner independently compares current identity revision + group/role CAS.
   const accepted=await authorizeTransition(db,scope,{person,config,decision,command:cmd});
   if(accepted!==true)return fail('authorization-unavailable');
   const result=await economy.applyTransition(cmd);
   return present(result,selection,result?.replayed===true,map.mapIdentity.name);
 }
 const protect=fn=>async(...args)=>{try{return await fn(...args)}catch{return fail('pilot-store-unavailable')}};
 return Object.freeze({seekWork:protect(seekWork),careerOptions:protect(careerOptions)});
}
