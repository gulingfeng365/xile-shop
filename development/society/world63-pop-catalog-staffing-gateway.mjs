// Protected, synthetic-only occupational market using the existing D1 writer.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {occupationEconomyScope,popPilotMode} from './world63-occupation-economy-contract.mjs';
import {createD1OccupationEconomy,namedMarketLifecycleScope} from './world63-occupation-market-economy-d1.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {compileCatalogStaffing,staffingScope,previewCatalogApplication,classifyCatalogFirm} from './world63-pop-catalog-staffing-bridge.mjs';
import {address,resident,industries} from '../../site/city2d-jobs.js';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
export const catalogStaffingPath='/api/world/world63/pop-catalog-staffing';
export const catalogPilotId='catalog-staffing',catalogEpoch='synthetic.catalog-staffing.v1',catalogCity=2,catalogDistrict='YD-XL-03-D04';
export const catalogPrincipal='isolated-catalog-employment-authority';
const marker={pilotId:catalogPilotId,epoch:catalogEpoch,mode:popPilotMode};
const cfg={requestedScope:occupationEconomyScope,pilotId:catalogPilotId,epoch:catalogEpoch,serverPrincipal:catalogPrincipal,namedMarketMode:namedMarketLifecycleScope};
const localIds=['local-8347-10883-0','local-8347-10883-1','local-8347-10884-0','local-8347-10884-1','local-8347-10885-0','local-8347-10885-1','local-8347-10887-0','local-8347-10887-1','local-8347-10888-0','local-8347-10888-1','local-8348-10883-0','local-8348-10883-1','local-8348-10884-0','local-8348-10884-1'];
export function catalogFixtures(){
 const firms=[],books=[],jobKeys=[];
 for(let s=0;s<12;s++){
  const i=catalogCity*12+s,d=address(catalogCity,s),sectorRoles=roleCatalogForSector(s),key=sectorRoles[0].key;
  // Independently approved synthetic representative units, mapped to the
  // existing default firm templates and legacy seats. No formal employer read.
  const f={city:catalogCity,sector:s,name:d.name,form:null,open:true,hiring:true,sealed:0,staff:[],crew:Array.from({length:5},(_,r)=>({...resident(i,r),index:i*5+r}))};
  firms[i]=f;jobKeys.push(key);
  books.push({scope:staffingScope,formal:false,syntheticOnly:true,...marker,city:catalogCity,districtId:catalogDistrict,sector:s,firmIndex:i,firmName:f.name,form:null,revision:1,
   institution:s<3?'public':'enterprise',additionalPosts:1,funding:{sourceRef:'approved-synthetic-sector-budget:'+s,kind:s<3?'appropriation':'operating',currency:'联邦币',
    amount:s===9?10:40,retained:10,isolated:true,approved:true},shifts:[{startMinute:480,durationMinutes:240},{startMinute:840,durationMinutes:240}],
   posts:[{roleKey:key,capacity:1,incumbents:0,incumbentsConfirmed:true,wagePerShift:12+s,
    requirements:{minAge:18,minEducation:4,minExperience:1,rank:1,certificates:['catalog-pilot:'+key]}}]});
 }
 const compiled=compileCatalogStaffing({...marker,city:catalogCity,districtId:catalogDistrict,workingAge:18,retirementAge:67,revision:1,firms,books});
 if(!compiled.ok)throw Error(compiled.reason);
 return {compiled,jobKeys,people:localIds.map((localId,i)=>({localId,label:'试点居民 '+(i+1),certificates:i===13?[]:['catalog-pilot:'+jobKeys[i%12]],age:26,education:8,experience:2,minWage:1,preferences:Array(12).fill(0)})),
  labels:books.map(b=>({employerId:'pilot:'+catalogPilotId+':firm:'+b.firmIndex,title:classifyCatalogFirm(firms[b.firmIndex],b.firmIndex).entries.find(e=>e.key===b.posts[0].roleKey).title,sectorName:industries[b.sector].name,unit:b.firmName,roleKey:b.posts[0].roleKey}))};
}
const blocked=()=>({ok:false,formal:false,synthetic:true,reason:'catalog-pilot-unavailable'});
const hidden=()=>Response.json({error:'独立招聘试点未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'}});
function admitted(env){
 const db=env?.POP_CATALOG_STAFFING_DB;
 return env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&env.WORLD63_POP_CATALOG_ACTIVE===popPilotMode&&
 env.WORLD63_POP_CATALOG_ID===catalogPilotId&&env.WORLD63_POP_CATALOG_EPOCH===catalogEpoch&&typeof env.WORLD63_POP_CATALOG_UID==='string'&&!!env.WORLD63_POP_CATALOG_UID&&
 !!db?.prepare&&!!db?.batch&&!!env.XILE_DB?.prepare&&Object.keys(env).filter(k=>k!=='POP_CATALOG_STAFFING_DB').every(k=>env[k]!==db);
}
export function catalogStaffingPage(url,env,uid){
 if(!admitted(env)||uid!==env.WORLD63_POP_CATALOG_UID||url?.pathname!=='/open-world'||url.searchParams.getAll('pop-catalog-staffing').length!==1||url.searchParams.get('pop-catalog-staffing')!=='1')return false;
 return Array.from(url.searchParams.keys()).every(k=>k==='pop-catalog-staffing'||!k.startsWith('pop-'));
}
export function createProtectedCatalogStaffing({authorize}={}){
 if(typeof authorize!=='function')return async()=>hidden();
 const {compiled,people,labels}=catalogFixtures();
 async function context(db,scope){
  if(scope.pilotId!==catalogPilotId||scope.epoch!==catalogEpoch)return null;
  const proofs=new Map(),economy=createD1OccupationEconomy(db,{...cfg,readAuthority:id=>proofs.get(id)});
  const snapshot=await economy.careerSnapshot();
  if(!snapshot?.namedSubject||snapshot.marketEpoch!==catalogEpoch)return null;
  const citizens=await Promise.all(people.map(p=>readPilotLocalIdentity(db,{...scope,localId:p.localId})));
  if(citizens.some((c,i)=>!c?.ok||JSON.stringify(c.certificates)!==JSON.stringify(people[i].certificates)))return null;
  const known=citizens.map(c=>snapshot.namedSubject(c));if(known.some(k=>!k?.known))return null;
  return {proofs,economy,snapshot,citizens,known};
 }
 async function readView(db,scope,result=null){
  const x=await context(db,scope);if(!x)return blocked();
  const jobs=labels.map(l=>{const q=x.snapshot.quote(l.employerId,l.roleKey);return q&&{...l,wage:q.evidence.wagePerShift,vacancies:q.vacancies,affordableShifts:q.affordableShifts,assignments:q.namedRehearsalAssignments}});
  if(jobs.some(j=>!j))return blocked();
  const applicants=await Promise.all(x.known.map(async(k,i)=>{
   const a=k.appointment&&await x.economy.readAssignmentForSubject(x.citizens[i]);
   return {selector:'resident-'+i,label:people[i].label,licensedFor:labels.filter(l=>people[i].certificates.includes('catalog-pilot:'+l.roleKey)).map(l=>l.title),assignment:a?{title:labels.find(l=>l.roleKey===a.roleKey&&l.employerId===a.employerId)?.title,shift:a.shifts[a.shiftGroup]??null,wage:a.wagePerShift}:null,
    mayApply:!k.active};
  }));
  const g=x.snapshot.population(catalogCity,catalogDistrict);if(!g)return blocked();
  const summary=await x.economy.readTrial();if(!summary?.ok||summary.revision!==x.snapshot.revision||applicants.filter(a=>a.assignment).length!==summary.assigned)return blocked();
  return {ok:true,formal:false,synthetic:true,revision:x.snapshot.revision,searchableRoles:204,approvedDemoRoles:jobs.length,jobs,applicants,assigned:summary.assigned,wagesPaid:summary.wagesPaid,result};
 }
 async function apply(db,scope,{requestId,selection}){
  const i=people.findIndex((_,i)=>selection==='resident-'+i);if(i<0)return blocked();
  const x=await context(db,scope);if(!x)return blocked();
  const rid='catalog-'+requestId;
  const prior=await x.economy.readActionReceipt(rid);
  if(prior)return readView(db,scope,{accepted:prior.kind==='market-hire'&&prior.intent?.named?.localId===x.citizens[i].localId,
    reason:prior.intent?.named?.localId===x.citizens[i].localId?'replayed':'request-conflict'});
  if(x.known[i].active)return readView(db,scope,{accepted:false,reason:'already-employed'});
  const plan=await previewCatalogApplication(x.economy,compiled,x.citizens[i],{
   principal:catalogPrincipal,requestId:rid,authorityId:'catalog-proof-'+requestId,nextAssignmentId:'catalog-assignment-'+i});
  if(!plan.ok||plan.transaction.kind!=='market-hire')return readView(db,scope,{accepted:false,reason:plan.reason??'not-eligible'});
  const {command,kind}=plan.transaction,{requestId:_,authorityId,...intent}=command;
  x.proofs.set(authorityId,{scope:occupationEconomyScope,epoch:catalogEpoch,id:authorityId,kind,approved:true,intent,reason:'hire',workerChoiceVerified:true,currentMarketPlanVerified:true,
   qualificationVerified:true,assignmentAuthorized:true,eligibilityVerified:true,materializedInSource:0});
  const result=await x.economy.applyNamedMarketHire(command);
  return readView(db,scope,{accepted:result.ok,reason:result.replayed?'replayed':result.ok?'hired':result.reason});
 }
 return async(request,env)=>{
  const u=new URL(request.url);if(u.pathname!==catalogStaffingPath||!admitted(env))return hidden();
  u.pathname=occupationPilotPath;
  return occupationPilotGateway({authorize:()=>authorize(request,env),readView,actions:{apply}})(new Request(u,request),
   {XILE_DB:env.XILE_DB,POP_PILOT_DB:env.POP_CATALOG_STAFFING_DB,WORLD63_POP_PILOT_ACTIVE:popPilotMode,WORLD63_POP_PILOT_ID:catalogPilotId,WORLD63_POP_PILOT_EPOCH:catalogEpoch,WORLD63_POP_PILOT_UID:env.WORLD63_POP_CATALOG_UID});
 };
}
export const catalogBootstrapConfig=Object.freeze(cfg);

