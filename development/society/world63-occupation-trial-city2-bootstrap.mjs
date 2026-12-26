// Trusted, fixed, non-player trial-city2 bootstrap manifest. Never accept
// citizen names, coordinates, population, wages or approval from HTTP input.
// Does not create the shared marker, run schema, access official D1 or start
// a scene. Parent may invoke it only in an approved independent pilot DB.
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {registerApprovedPilotLocalProof,activatePilotLocalIdentity,approvedPilotIdentityBootstrap} from './world63-occupation-pilot-identity-d1.mjs';
import {occupationScope} from './world63-occupation-roster.mjs';
import {byCity,scaleOf} from '../../site/city2d-employment.js';
import {address,jobAt} from '../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';

export const approvedTrialCity2Bootstrap=Symbol('trusted-trial-city2-bootstrap');
const scope={pilotId:'trial-city2',epoch:'synthetic.pop.city2.v1',mode:'isolated-nonplayer-v1'};
const city=2,modelCopyDistrictId='YD-XL-03-D04',sector=5,plotId='district-2-5';
const economyScope='isolated-world63-occupation-economy-v1',careerScope='isolated-world63-career-pilot-v1';
const principal='pilot:trial-city2:owner',employerId='pilot:trial-city2:university';
const roleKey='base:0',desk={source:'mapped-default-service-point',room:plotId+':1',position:[420,250]};
const worksite={city,sector,plotId,floor:1};
const expectedDoor=[7013838,7837560];
const sourceRef={epochId:'national-initial-world.formal.v2',worldVersion:3086,epochAt:1802479753842,
 dayUTC:'2026-12-25',sqlRowsRead:725,sqlRowsWritten:0,kind:'saved-model-aggregate-copy-not-active-formal-registry'};
// Verified formal READ ONLY D1 aggregate on 25 Dec 2026 at exact world 3086.
// Twelve market keys 168..179 in the D04 packaged census. Absent key 178
// equals initialized sparse delta 0; no private citizen record was copied.
const delta=[[0,1],[0,1],[0,-12],[0,9],[0,0],[0,-4],[0,-6],[0,0],[0,4],[0,2],[0,0],[0,1]],seeking=4;
const residents=[
 {localId:'local-8350-10885-0',actorIndex:4000,homePlotId:'road-906968061',door:[7014716,7837468],age:35,education:16,experience:8,expectedRouteMetres:41.48570226039552},
 {localId:'local-8349-10886-0',actorIndex:4001,homePlotId:'road-907051372',door:[7013284,7838188],age:29,education:16,experience:4,expectedRouteMetres:91.48570226039551}
];
const policy={minAge:22,minEducation:12,minExperience:2,rank:1,openings:1,capacity:1,certificates:['pilot-teacher']};
const clone=o=>structuredClone(o);
const fail=reason=>({ok:false,formal:false,reason});
const samePoint=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&a.every((x,i)=>x===b[i]);
// Fixed read-only server config. This is a teaching-role sandbox, not an
// authority to issue actual qualifications or claim a formal employer.
export function readTrialCity2ApprovedConfig(){
 return {approvalId:'trial-city2',principal,workingAge:18,retirementAge:65,syntheticOnly:true,
  employers:[{id:employerId,city,districtId:modelCopyDistrictId,sector,capacity:1,open:true,syntheticOnly:true,
    roles:[{roleKey,policy:clone(policy)}]}]};
}
function modelCopy(){
 const rows=byCity[city]?.filter(r=>r.id===modelCopyDistrictId);
 if(rows?.length!==12||rows.some((r,i)=>r.key!==168+i||r.sector!==i||r.population!==50461))return null;
 const sectors=rows.map((r,i)=>{
  const v=scaleOf(r,{[r.key]:delta[i]});
  if(![v.units,v.slots,v.workers].every(n=>Number.isSafeInteger(n)&&n>=0)||v.workers>v.slots)return null;
  return {sector:r.sector,marketKey:r.key,baselineJobs:r.slots,baselineEmployed:r.workers,
   unitDelta:delta[i][0],employmentDelta:delta[i][1],modelUnits:v.units,modelJobs:v.slots,modelEmployed:v.workers};
 });
 if(sectors.some(r=>!r))return null;
 const sum=k=>sectors.reduce((n,s)=>n+s[k],0),population=rows[0].population,employed=sum('modelEmployed'),
 unclassified=population-employed-seeking;
 if(sum('baselineEmployed')!==employed+seeking||employed!==21588||unclassified!==28869||seeking<residents.length)return null;
 const counts={minor:0,retired:0,unemployed:seeking,otherInactive:0,unclassified};
 for(const s of sectors)counts['employed:'+s.sector]=s.modelEmployed;
 const group={scope:occupationScope,formal:false,city,districtId:modelCopyDistrictId,population,counts,
  jobs:sectors.map(r=>r.modelJobs),pinned:{...counts,unemployed:seeking-residents.length},revision:0};
 const source={ok:true,scope:'world63-saved-occupation-flow-v1',epochId:sourceRef.epochId,worldVersion:sourceRef.worldVersion,
  epochAt:sourceRef.epochAt,city,districtId:modelCopyDistrictId,population,
  baseline:{jobs:sum('baselineJobs'),employed:sum('baselineEmployed')},sectors,
  savedSimulation:{jobs:sum('modelJobs'),employed,seeking,unclassified},
  verifiedNamedWorkers:null,completePinnedCounts:false,demographics:{minor:null,retired:null,otherInactive:null},assignmentVerified:false};
 // This pilot group is a COPY of the count envelope; the only named synthetic
 // participants are the two independently admitted existing map residents.
 const pilot={ok:true,scope:careerScope,formal:false,syntheticOnly:true,approvalId:'trial-city2',
  sourceRef:{epochId:source.epochId,worldVersion:source.worldVersion},group,workingAge:18,retirementAge:65,actualWorkers:0};
 return {source,group,pilot};
}
function geometry(){
 const map=expand(region(simulate(0)),0,()=>{}),site=address(city,sector),tile=map.at(site.i*width,originY(site.j));
 const lot=tile?.lots.find(l=>l.plotId===plotId),door=tile?.stops?.[plotId]?.slice(0,2);
 if(site.id!==plotId||lot?.use!=='education'||lot.city!==city||lot.sector!==sector||lot.closed||
 !samePoint(door,expectedDoor)||map.venues.get(plotId)!==lot||jobAt({sector},0)?.title!=='教师'||
 blocker(desk.room,...desk.position,map))return null;
 const pass=(x,y)=>!blocker('street',x,y,map,true)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
 const edge=(x,y,u,v)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
  for(let i=0;i<=n;i++)if(!pass(x+(u-x)*i/n,y+(v-y)*i/n))return false;
  return true;
 };
 if(!pass(...door))return null;
 const accepted=[];
 for(const r of residents){
  const q=readLocalResidentEvidence({city,localId:r.localId});
  if(!q.ok||q.mapIdentity.student!==false||q.home.plotId!==r.homePlotId||!samePoint(q.home.door,r.door))return null;
  const start=q.home.door,raw=findFootPath(start,door,{width:map.w,passable:pass,edgePassable:edge,cell:12,maxNodes:12000});
  const path=[start,...raw,door],distance=path.reduce((n,p,i)=>i?n+Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1]):n,0)/24;
  if(!raw.length||!Number.isFinite(distance)||distance<=0||Math.abs(distance-r.expectedRouteMetres)>.001||
   !path.every((p,i)=>!i||edge(...path[i-1],...p)))return null;
  const proof={source:'synthetic-independent-civil-register',localId:r.localId,proofId:'trial-city2.civil.'+r.actorIndex,
   proofRevision:1,actorIndex:r.actorIndex,generation:1,city,districtId:modelCopyDistrictId,homePlotId:q.home.plotId,
   originDistrictId:null,age:r.age,education:r.education,experience:r.experience,minWage:12,certificates:['pilot-teacher'],
   preferences:Array.from({length:12},(_,i)=>i===sector?1000:0),employmentStatus:'unemployed'};
  accepted.push({proof,name:q.mapIdentity.name,physicalMapHome:{plotId:q.home.plotId,room:q.home.room,door:[...q.home.door]},
   routeProof:{distanceMetres:distance,segments:path.length-1,edgeSweepUnits:2,baseMapOnly:true,unmarkedRoadAllowed:false}});
 }
 return {participants:accepted,physicalMapWorksite:{...worksite,name:lot.name,room:plotId+':1',door:[...door],desk:clone(desk),
  candidateBoundary:{districtId:'YD-XL-03-D01',version:'XL-GEO-1.0-rc1',status:'candidate',
   evidence:'design/world/administrative-boundaries.geojson blob 76a6775e60b72685b492929bee2d100516d9d8c0; independent candidate geometry review'},
  formalDistrictId:null}};
}
function economyEmployer(){
 return {scope:economyScope,formal:false,existing:true,id:employerId,city,districtId:modelCopyDistrictId,sector,revision:1,
  capacity:1,open:true,hiring:true,institution:'public',
  funding:{kind:'appropriation',sourceRef:'trial-city2:synthetic-appropriation',amount:100,isolated:true,approved:true},
  roles:[{key:roleKey,capacity:1,verifiedIncumbents:0,wagePerShift:12,currency:'联邦币',requiredService:'lesson'}],
  worksite:clone(worksite),desk:clone(desk),shifts:[{startMinute:480,durationMinutes:240}]};
}
export function prepareTrialCity2Bootstrap(){
 try{
  const m=modelCopy(),g=geometry();
  if(!m||!g||g.participants.length!==2)return fail('manifest-source-or-geometry-changed');
  return {ok:true,formal:false,syntheticOnly:true,scope:clone(scope),manifest:readTrialCity2ApprovedConfig(),
   modelCopyDistrictId,physicalMapWorksite:g.physicalMapWorksite,
   warning:'D04 is the copied model and independently synthetic civil/employer accounting district. The real map university/home geometry is city2; candidate boundary locates the university in D01, not formal D04. No proof of actual D04 residents, employers, formal assignment or cross-district commute.',
   sourceRef:clone(sourceRef),source:m.source,pilot:m.pilot,
   participants:g.participants,proofs:g.participants.map(p=>p.proof),addedPopulation:0,actualWorkers:0,actualWagesPaid:0};
 }catch{return fail('manifest-preparation-unavailable')}
}
// Only the trusted parent bootstrap (not an HTTP route) calls this after
// separately verifying marker/schema and user authorization. Enrollment is
// idempotent per participant; if interrupted, retry this exact manifest.
// Does not initialize wages, cohort/role ledger, scene, clocks or actual
// identity tables. Returns actual committed pilot IDs for economy seeding.
export async function bootstrapTrialCity2Identities(db,authority){
 if(authority!==approvedTrialCity2Bootstrap)return fail('bootstrap-not-authorized');
 const manifest=prepareTrialCity2Bootstrap();
 if(!manifest.ok)return manifest;
 const records=[];
 for(const p of manifest.proofs){
  const seed=await registerApprovedPilotLocalProof(db,scope,p,approvedPilotIdentityBootstrap);
  if(!seed.ok)return {...fail('identity-proof-not-admitted'),completed:records.length,detail:seed.code};
  const active=await activatePilotLocalIdentity(db,{...scope,localId:p.localId,proofId:p.proofId,proofRevision:p.proofRevision,
   requestId:'trial-city2.activate.'+p.actorIndex,expectedRevision:0});
  if(!active.ok)return {...fail('identity-not-admitted'),completed:records.length,detail:active.code};
  const r=active.record;
  if(!r||r.formal!==false||r.synthetic!==true||r.actorIndex!==p.actorIndex||r.generation!==p.generation||
   r.localId!==p.localId||r.districtId!==modelCopyDistrictId||r.homePlotId!==p.homePlotId||r.identityRevision!==1||
   r.employmentStatus!=='unemployed')return {...fail('identity-result-mismatch'),completed:records.length};
  records.push(r);
 }
 // Initialize by the single economy owner using pilotEconomyPlan(basePlan,
 // manifest.pilot) and the exact identity rows returned by this function.
 const wallets=records.map(r=>({scope:economyScope,formal:false,id:'trial-city2.wallet.'+r.actorIndex,balance:0}));
 const members=records.map((r,i)=>({scope:economyScope,formal:false,localId:r.localId,cid:r.cid,generation:r.generation,
  identityRevision:r.identityRevision,wallet:wallets[i].id}));
 const economySeed={scope:economyScope,formal:false,epoch:scope.epoch,groups:[manifest.pilot.group],
  employers:[economyEmployer()],members,wallets};
 return {...manifest,identities:records,economySeed,identityEnrollments:records.length};
}
