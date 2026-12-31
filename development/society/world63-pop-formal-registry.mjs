// Read-only formal POP bridge. Existing economic roster slots and verified civil
// identities are deliberately different populations; no synthetic trial input.
import {byCity} from '../../site/city2d-employment.js';
import {industries,jobAt} from '../../site/city2d-jobs.js';
import {requirements} from '../../site/city2d-schools.js';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {readLegacyNpcRegistryCounts,legacyNpcRegistryAuthority} from './world63-pop-formal-legacy-registry.mjs';
const nat=n=>Number.isSafeInteger(n)&&n>=0,positive=n=>nat(n)&&n>0;
const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const decimal=x=>typeof x==='string'&&/^(0|[1-9][0-9]*)$/.test(x)&&nat(Number(x))&&String(Number(x))===x;
const limit=10000; // explicit fail-closed transition point before full civil-registry scaling
const epochs=new Set(['national-initial-world.formal.v1','national-initial-world.formal.v2']);
const parse=(v,otherwise=null)=>{try{return typeof v==='string'?JSON.parse(v):v??otherwise}catch{return otherwise}};
const roleValid=(n,f)=>nat(n)&&n<5&&!!jobAt(f,n);
const alive=r=>r.dead!==1&&r.life!=='deceased'&&r.stage!=='dead';
const firmValid=r=>decimal(r.id)&&r.kindType==='object'&&nat(r.revision)&&nat(r.city)&&r.city<63&&nat(r.sector)&&r.sector<industries.length&&
 [0,1].includes(r.open)&&[0,1].includes(r.sealed);
const modelPopulation=()=>byCity.reduce((sum,rows)=>sum+(rows||[]).filter(r=>r.sector===0).reduce((n,r)=>n+r.population,0),0);

const registrySQL=`WITH head AS MATERIALIZED(
 SELECT version,json_extract(body,'$.now') now FROM society_world WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2
 AND EXISTS(SELECT 1 FROM society_entities p JOIN users u ON u.id=p.entity_id WHERE p.kind='people' AND p.entity_id=? AND json_type(p.body)='object')
), epoch AS (
 SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
), bounded AS (
 SELECT entity_id,kind,revision,body FROM society_entities WHERE kind='firms' LIMIT 10001
), nbounded AS (
 SELECT entity_id,kind,revision,body FROM society_entities WHERE kind='npcs' LIMIT 10001
), pbounded AS (
 SELECT entity_id,kind,revision,body FROM society_entities WHERE kind='people' LIMIT 10001
), listed AS (
 SELECT * FROM bounded UNION ALL SELECT * FROM nbounded UNION ALL SELECT * FROM pbounded
)
 SELECT 'head' kind, '' id, h.version revision, NULL kindType, NULL cid, NULL cidType, NULL generation,NULL generationType,NULL districtId,NULL dead,NULL life,NULL stage,
 NULL city,NULL sector,NULL open,NULL sealed,NULL form,NULL hiring,NULL staff,NULL ownerKind,NULL firm,NULL role,NULL accountExists,NULL ownRecord,
 epoch.request_id epochId,epoch.world_ms epochAt,h.now processedMs FROM head h CROSS JOIN epoch
 UNION ALL SELECT e.kind,e.entity_id,e.revision,json_type(e.body),json_extract(e.body,'$.cid'),json_type(e.body,'$.cid'),json_extract(e.body,'$.generation'),json_type(e.body,'$.generation'),
 json_extract(e.body,'$.districtId'),json_extract(e.body,'$.deceased'),json_extract(e.body,'$.lifeStatus'),json_extract(e.body,'$.incident.stage'),
 json_extract(e.body,'$.city'),json_extract(e.body,'$.sector'),json_extract(e.body,'$.open'),json_extract(e.body,'$.sealed'),json_extract(e.body,'$.form'),json_extract(e.body,'$.hiring'),
 CASE WHEN e.kind='firms' THEN json_extract(e.body,'$.staff') END,
 CASE WHEN e.kind='firms' THEN CASE WHEN json_type(e.body,'$.owner')='null' THEN 'public-or-unassigned'
 WHEN json_type(e.body,'$.owner')='text' AND EXISTS(SELECT 1 FROM users u WHERE u.id=json_extract(e.body,'$.owner')) THEN 'registered-account-reference'
 WHEN json_type(e.body,'$.owner')='text' THEN 'other-owner-reference' ELSE 'unknown' END END,
 json_extract(e.body,'$.firm'),json_extract(e.body,'$.role'),CASE WHEN e.kind='people' THEN EXISTS(SELECT 1 FROM users u WHERE u.id=e.entity_id) END,
 CASE WHEN e.kind='people' AND e.entity_id=? THEN json_object('xp',json_extract(e.body,'$.xp'),'students',json_extract(e.body,'$.students'),
 'training',json_extract(e.body,'$.training'),'certificates',json_extract(e.body,'$.certificates'),'suspended',json_extract(e.body,'$.suspended')) 
 WHEN e.kind='firms' AND e.entity_id=? THEN json_object('privateOwner',json_extract(e.body,'$.privateOwner'),'registry',json_extract(e.body,'$.registry'),
 'collective',json_extract(e.body,'$.collective'),'ownership',json_extract(e.body,'$.ownership'),'positions',json_extract(e.body,'$.positions'),'reputation',json_extract(e.body,'$.reputation')) END,
 NULL,NULL,NULL FROM listed e CROSS JOIN head h CROSS JOIN epoch`;

function prepareRows(rows,uid,epochId,epochAt,version,processedMs){
 if(!Array.isArray(rows)||!nat(version)||!positive(version))return null;
 const h=rows.filter(r=>r.kind==='head');
 if(h.length!==1||h[0].epochId!==epochId||h[0].epochAt!==epochAt||h[0].revision!==version||h[0].processedMs!==processedMs)return null;
 const groups={firms:[],npcs:[],people:[]},seen=new Set();
 for(const r of rows){if(r.kind==='head')continue;
  if(!Object.hasOwn(groups,r.kind)||!key(r.id)||seen.has(r.kind+':'+r.id)||!nat(r.revision)||r.revision>version)return null;
  seen.add(r.kind+':'+r.id);groups[r.kind].push(r);
 }
 if(Object.values(groups).some(list=>list.length>limit)||!groups.people.some(r=>r.id===uid&&r.accountExists===1&&r.kindType==='object'))return null;
 return groups;
}

export function projectFormalRegistry(rows,{uid,epochId,epochAt,version,processedMs,target=null}={}){
 if(!epochs.has(epochId)||!nat(epochAt)||!nat(processedMs)||!key(uid))return null;
 const groups=prepareRows(rows,uid,epochId,epochAt,version,processedMs);if(!groups)return null;
 const all=[...groups.people,...groups.npcs],cidOwners=new Map();
 for(const r of all)if(r.cidType==='text'&&key(r.cid))cidOwners.set(r.cid,(cidOwners.get(r.cid)||0)+1);
 const identityVerified=r=>r.kindType==='object'&&alive(r)&&r.cidType==='text'&&key(r.cid)&&r.generationType==='integer'&&positive(r.generation)&&
 cidOwners.get(r.cid)===1&&!/^(?:npc-pilot|local-pilot|pop-pilot|synthetic):/.test(r.cid)&&(r.kind!=='people'||r.accountExists===1);
 const firms=new Map(),refs=new Map();
 const sectors=industries.map((i,sector)=>({sector,label:i.name,registeredEmployers:0,openEmployers:0,knownEconomicNpcSlots:0,
  activeEconomicNpcSlots:0,verifiedCivilNpcSlots:0,verifiedPlayerAppointments:0}));
 const employerOwnership={publicOrUnassigned:0,registeredAccountReference:0,otherOwnerReference:0,unknown:0};
 let invalidFirm=0,malformedStaff=0;
 for(const r of groups.firms){
  if(!firmValid(r)){invalidFirm++;continue;}
  const f={...r,staff:parse(r.staff)};
  f.staffValid=Array.isArray(f.staff)&&f.staff.every(key)&&new Set(f.staff).size===f.staff.length;
  if(!f.staffValid){malformedStaff++;f.staff=[]}
  firms.set(Number(f.id),f);
  sectors[f.sector].registeredEmployers++;if(f.open===1&&f.sealed===0)sectors[f.sector].openEmployers++;
  employerOwnership[{'public-or-unassigned':'publicOrUnassigned','registered-account-reference':'registeredAccountReference','other-owner-reference':'otherOwnerReference'}[f.ownerKind]||'unknown']++;
  for(const id of f.staff){const list=refs.get(id)||[];list.push(f);refs.set(id,list);}
 }
 const peopleById=new Map(groups.people.map(r=>[r.id,r]));
 const roleCounts=new Map();let orphanStaffReferences=0;
 for(const [id,list] of refs){
  const p=peopleById.get(id);if(!p){orphanStaffReferences+=list.length;continue;}
  if(list.length===1&&p.firm===Number(list[0].id)&&roleValid(p.role,list[0])){
   const k=p.firm+':'+p.role;roleCounts.set(k,(roleCounts.get(k)||0)+1)
  }
 }
 const classifyPlayer=p=>{
  if(!identityVerified(p))return 'identity-unverified';
  const links=refs.get(p.id)||[];
  if(p.firm==null&&p.role==null&&links.length===0)return malformedStaff||invalidFirm?'assignment-unverified':'no-recorded-appointment';
  const f=firms.get(p.firm);
  if(!f||!f.staffValid||links.length!==1||links[0]!==f||!roleValid(p.role,f)||roleCounts.get(p.firm+':'+p.role)!==1||f.open!==1||f.sealed!==0)return 'assignment-unverified';
  return 'verified-appointment';
 };
 const player={records:groups.people.length,verifiedCivilIdentity:0,identityUnverified:0,verifiedAppointments:0,noRecordedAppointment:0,assignmentUnverified:0};
 let own=null;
 for(const p of groups.people){
  const state=classifyPlayer(p);const idOk=identityVerified(p);if(idOk)player.verifiedCivilIdentity++;else player.identityUnverified++;
  if(state==='verified-appointment'){player.verifiedAppointments++;sectors[firms.get(p.firm).sector].verifiedPlayerAppointments++;}
  if(state==='no-recorded-appointment')player.noRecordedAppointment++;
  if(state==='assignment-unverified')player.assignmentUnverified++;
  if(p.id===uid)own={identityVerified:idOk,appointment:state,sector:state==='verified-appointment'?firms.get(p.firm).sector:null,
   roleTitle:state==='verified-appointment'?jobAt(firms.get(p.firm),p.role).title:null,eligibilityQuote:null};
 }
 const npc={records:groups.npcs.length,knownEconomicSlots:0,activeEconomicSlots:0,unverifiedEconomicSlots:0,verifiedCivilIdentity:0,identityUnverified:0,verifiedCivilSlots:0};
 for(const r of groups.npcs){
  // NPC economic slots are historically 5 per employer; civic-32 is
  // explicitly excluded from the ordinary fixed character catalog.
  const index=decimal(r.id)?Number(r.id):-1,f=firms.get(Math.floor(index/5));
  const linked=index>=0&&index!==32&&r.kindType==='object'&&alive(r)&&!!f&&(index>=3780||(f.city===Math.floor(index/60)&&f.sector===Math.floor(index/5)%12))&&roleValid(index%5,f);
  const idOk=linked&&identityVerified(r);if(idOk)npc.verifiedCivilIdentity++;else npc.identityUnverified++;
  if(!linked){npc.unverifiedEconomicSlots++;continue;}
  npc.knownEconomicSlots++;sectors[f.sector].knownEconomicNpcSlots++;
  if(f.open===1&&f.sealed===0){npc.activeEconomicSlots++;sectors[f.sector].activeEconomicNpcSlots++;}
  if(idOk){npc.verifiedCivilSlots++;sectors[f.sector].verifiedCivilNpcSlots++;}
 }
 if(!own)return null;
 if(target){
  const f=firms.get(target.firm),p=peopleById.get(uid);
  if(!f||!roleValid(target.role,f))own.eligibilityQuote={status:'target-unavailable',canApply:null};
  else if(!own.identityVerified||(!f.staffValid||malformedStaff||invalidFirm))own.eligibilityQuote={status:'identity-or-roster-unverified',canApply:null};
  else try{
   const extra=parse(f.ownRecord,{}),person=parse(p.ownRecord,{}),firm={...f,...extra},job=jobAt(firm,target.role),req=requirements(firm,target.role,person);
   const occupied=f.staff.some(id=>peopleById.get(id)?.role===target.role);
   const cert=!!person.certificates?.[target.firm+'-'+target.role];
   own.eligibilityQuote={status:'advisory-existing-apply-rules',firm:target.firm,role:target.role,roleTitle:job.title,
    recruiting:f.hiring===1&&f.open===1&&f.sealed===0,roleOccupied:occupied,examRequirement:req.pass,existingCertificate:cert,
    examSatisfied:!!job.requires||!req.pass||cert,appointmentExperienceMinimum:job.requires,
    appointmentExperienceSatisfied:!job.requires||(p.firm===target.firm&&((person.xp?.[p.firm]||0)+(person.training?.[p.firm]||0))>=job.requires&&firm.reputation>=50),
    canApply:null,authority:'existing-apply-action-revalidates'};
  }catch{own.eligibilityQuote={status:'qualification-record-unverified',canApply:null}}
 }
 const duplicates=[...cidOwners.values()].filter(n=>n>1).reduce((n,k)=>n+k,0);
 if(player.verifiedCivilIdentity+player.identityUnverified!==player.records||player.verifiedAppointments+player.noRecordedAppointment+player.assignmentUnverified!==player.verifiedCivilIdentity||
 npc.knownEconomicSlots+npc.unverifiedEconomicSlots!==npc.records||npc.verifiedCivilIdentity+npc.identityUnverified!==npc.records)return null;
 return {schema:'world63-formal-pop-registry-v1',source:'official-society-entities-snapshot',readOnly:true,epochId,epochAt,worldVersion:version,asOfWorldMs:processedMs,
  model:{population:modelPopulation(),basis:'anonymous-planning-envelope',addedPopulation:0,registeredTotal:null,unregisteredRemainder:null},
  formal:{players:player,npcs:npc,employers:{records:groups.firms.length,valid:firms.size,invalid:invalidFirm,malformedStaff,orphanStaffReferences,ownerReferences:employerOwnership},
   duplicateCidRecords:duplicates,knownUniqueCivilIdentity:player.verifiedCivilIdentity+npc.verifiedCivilIdentity,
   registeredTotal:null,nationalEmploymentTotal:null,actualDutyTotal:null,districtResidenceTotal:null},
  sectors,own,coverage:{scope:'existing-formal-economic-and-player-rows',completeCivilRegister:false,completeOccupationRegister:false,formalPopulationMigration:false,recordCapPerKind:limit}};
}

export function formalPopTarget(url){
 const firm=url.searchParams.getAll('firm'),role=url.searchParams.getAll('role');
 if(!firm.length&&!role.length)return {ok:true,target:null};
 if(firm.length!==1||role.length!==1||!decimal(firm[0])||!decimal(role[0])||Number(role[0])>4)return {ok:false};
 return {ok:true,target:{firm:Number(firm[0]),role:Number(role[0])}};
}
export async function readAuthorizedFormalRegistry(db,{uid,version,processedMs,target=null}={}){
 if(!key(uid)||!positive(version)||!nat(processedMs)||target&&(!nat(target.firm)||!nat(target.role)||target.role>4))return null;
 try{
  const epoch=await readWorld63Epoch(db);if(!epoch)return null;
  const {results}=await db.prepare(registrySQL).bind(version,processedMs,uid,uid,target?String(target.firm):'').all();
  const result=projectFormalRegistry(results,{uid,epochId:epoch.request_id,epochAt:epoch.world_ms,version,processedMs,target});
  if(!result)return null;
  const legacy=await readLegacyNpcRegistryCounts(db,{epochId:epoch.request_id,epochAt:epoch.world_ms,expectedVersion:version},legacyNpcRegistryAuthority);
  const head=await db.prepare(`SELECT 1 ok FROM society_world h WHERE singleton=1 AND version=? AND json_extract(body,'$.now')=? AND json_extract(body,'$.format')=2
    AND EXISTS(SELECT 1 FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND e.entity_id=? AND json_type(e.body)='object')
    AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
      AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE e.request_id=? AND e.world_ms=?)`).bind(version,processedMs,uid,epoch.request_id,epoch.world_ms).first();
  return head?.ok===1?{...result,formal:{...result.formal,legacyRegistry:legacy?.sourceRecords===result.formal.npcs.records?legacy:null}}:null;
 }catch{return null}
}

