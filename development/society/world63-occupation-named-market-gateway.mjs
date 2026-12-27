// Fixed isolated two-resident rehearsal. No payroll, formal identity or movable
// scene. Server selects each action and reconstructs authority from D1 facts.
import {occupationPilotGateway,occupationPilotPath} from './world63-occupation-pilot-gateway.mjs';
import {createD1OccupationEconomy,namedMarketLifecycleScope} from './world63-occupation-market-economy-d1.mjs';
import {occupationEconomyScope,popPilotMode} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {planNamedMarket,namedMarketCommand} from './world63-occupation-named-market.mjs';
export const namedMarketPath='/api/world/world63/pop-named-market';
export const marketPilotId='named-shop-market',marketEpoch='synthetic.pop.shopmarket.v1';
const principal='private-market-simulation-authority',city=2,districtId='YD-XL-03-D04',roleKey='base:0',sector=6;
const localIds=['local-8350-10885-0','local-8349-10886-0'],doors=['road-903635414','road-903635415'];
const employers=doors.map(d=>'pilot:'+marketPilotId+':'+d);
const stage=[
 ['hire-a',0,'seek','market-assignment-a-first',0],
 ['hire-b',1,'seek','market-assignment-b-first',1],
 ['exit-a',0,'separate',null,null],
 ['transfer-b',1,'seek','market-assignment-b-better',0],
 ['rehire-a',0,'seek','market-assignment-a-second',1]
];
const hidden=()=>Response.json({error:'独立劳动市场未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'}});
const policy={scope:namedMarketLifecycleScope,formal:false,syntheticOnly:true,epoch:marketEpoch,city,districtId,workingAge:18,retirementAge:65,
 employers:employers.map(id=>({id,city,districtId,sector,roles:[{roleKey,policy:{minAge:18,minEducation:0,minExperience:0,rank:0,openings:1,capacity:1,certificates:[]}}]}))};
const denied=()=>({ok:false,formal:false,synthetic:true,reason:'market-ineligible',capabilities:[]});
const approvedDb=env=>env?.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.SOCIETY==='enabled'&&env.WORLD63_POP_MARKET_ACTIVE===popPilotMode&&env.WORLD63_POP_MARKET_ID===marketPilotId&&env.WORLD63_POP_MARKET_EPOCH===marketEpoch&&
 typeof env.WORLD63_POP_MARKET_UID==='string'&&env.WORLD63_POP_MARKET_UID&&env.POP_MARKET_PILOT_DB?.prepare&&env.POP_MARKET_PILOT_DB?.batch&&env.XILE_DB?.prepare&&
 ['XILE_DB','POP_PILOT_DB','POP_CLINIC_PILOT_DB','POP_CLEANING_PILOT_DB','POP_LIFECYCLE_DB'].every(k=>env.POP_MARKET_PILOT_DB!==env[k]);
export function namedMarketPage(url,env,uid){
 return url?.pathname==='/open-world'&&url.searchParams.getAll('pop-market-pilot').length===1&&url.searchParams.get('pop-market-pilot')==='1'&&
 !['pop-pilot','pop-service-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-lifecycle-pilot'].some(k=>url.searchParams.has(k))&&approvedDb(env)&&uid===env.WORLD63_POP_MARKET_UID;
}
export function createProtectedNamedMarket({authorize}={}){
 if(typeof authorize!=='function')return async()=>hidden();
 async function current(db,scope){
  if(scope.pilotId!==marketPilotId||scope.epoch!==marketEpoch)return null;
  const proofs=new Map(),economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId:marketPilotId,epoch:marketEpoch,serverPrincipal:principal,namedMarketMode:namedMarketLifecycleScope,plan:occupationCapacityPlan(),readAuthority:id=>proofs.get(id)});
  const snap=await economy.careerSnapshot(),identities=await Promise.all(localIds.map(localId=>readPilotLocalIdentity(db,{...scope,localId})));
  if(!snap?.namedSubject||identities.some(x=>!x?.ok))return null;
  const prior=identities.map(x=>snap.namedSubject(x));if(prior.some(x=>!x?.known))return null;
  const group=snap.population(city,districtId);if(!group)return null;
  const quotes=employers.map(id=>snap.quote(id,roleKey));if(quotes.some((q,i)=>!q||q.evidence.wagePerShift!==[24,12][i]))return null;
  const rows=await db.prepare('SELECT request_id FROM pop_pilot_economy_receipts WHERE pilot_id=? AND epoch=? AND principal=?').bind(marketPilotId,marketEpoch,principal).all();
  const done=new Set(rows.results.map(x=>x.request_id)),count=done.size;
  if(snap.revision!==count+1||count>stage.length||stage.some((s,i)=>done.has('market-fixed-'+s[0])!==(i<count)))return null;
  const expected=[[null,null],[0,null],[0,1],[null,1],[null,0],[1,0]][count];
  if(prior.some((p,i)=>(p.appointment?employers.indexOf(p.appointment.employerId):null)!==expected[i]))return null;
  return {proofs,economy,snap,identities,prior,group,quotes,count,view:{ok:true,formal:false,synthetic:true,stage:count,population:group.population,unemployed:group.counts.unemployed,wagesPaid:0,workers:prior.map((p,i)=>({label:['居民甲','居民乙'][i],localId:localIds[i],employer:p.appointment?doors[employers.indexOf(p.appointment.employerId)]:null,wage:p.appointment?.wagePerShift??null})),offers:quotes.map((q,i)=>({door:doors[i],wage:q.evidence.wagePerShift,vacancies:q.vacancies,affordableShifts:q.affordableShifts})),capabilities:count<stage.length?[stage[count][0]]:[]}};
 }
 async function read(db,scope){return (await current(db,scope))?.view??denied()}
 async function action(op,db,scope,input){
  if(input.selection!==null)return denied();const x=await current(db,scope);if(!x||stage[x.count]?.[0]!==op)return denied();
  const [,i,action,assignment,target]=stage[x.count],planned=planNamedMarket(x.snap,{civil:x.identities[i],approval:{...policy,voluntarySeparation:action==='separate'},action});
  if(!planned.ok||target!==null&&planned.decision.employerId!==employers[target])return denied();
  const built=namedMarketCommand(planned,{principal,requestId:'market-fixed-'+op,authorityId:'market-fixed-proof-'+op,nextAssignmentId:assignment});if(!built)return denied();
  const {command,kind}=built,{requestId,authorityId,...intent}=command;
  x.proofs.set(authorityId,{scope:occupationEconomyScope,epoch:marketEpoch,id:authorityId,kind,approved:true,intent,reason:action==='separate'?'voluntary-separation':planned.prior?'worker-chosen-transfer':'hire',workerChoiceVerified:true,currentMarketPlanVerified:true,assignmentEndConfirmed:true,noActiveDutyOrJourney:true,eligibilityVerified:true,qualificationVerified:true,assignmentAuthorized:true,materializedInSource:0});
  const result=await x.economy[kind==='market-hire'?'applyNamedMarketHire':'applyNamedMarketChange'](command);
  if(!result.ok)return {...denied(),reason:result.reason};return read(db,scope);
 }
 const actions=Object.fromEntries(stage.map(([op])=>[op,(db,scope,input)=>action(op,db,scope,input)]));
 return async(request,env)=>{
  const u=new URL(request.url);if(u.pathname!==namedMarketPath||!approvedDb(env))return hidden();
  u.pathname=occupationPilotPath;
  return occupationPilotGateway({authorize:()=>authorize(request,env),readView:read,actions})(new Request(u,request),{XILE_DB:env.XILE_DB,POP_PILOT_DB:env.POP_MARKET_PILOT_DB,WORLD63_POP_PILOT_ACTIVE:popPilotMode,WORLD63_POP_PILOT_ID:marketPilotId,WORLD63_POP_PILOT_EPOCH:marketEpoch,WORLD63_POP_PILOT_UID:env.WORLD63_POP_MARKET_UID});
 };
}
