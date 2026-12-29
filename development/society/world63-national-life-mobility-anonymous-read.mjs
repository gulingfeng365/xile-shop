// Private read-only adapter: one current original sealed model day, one
// owner-authenticated anonymous mobility aggregate. No source district,
// individual checkpoint, household, roster, vehicle title or formal ledger.
import {lifeNamespace,lifeCalendar,readSealedLifeReport} from './world63-national-life-report.mjs';
import {fingerprint} from './world63-national-life-checkpoint.mjs';
import {validLifeProgress} from './world63-national-life-closure.mjs';
import {GROUPS} from './world63-c38-income-distribution.mjs';
export const anonymousMobilityReadAuthority=Symbol('private anonymous model mobility read capability');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const fields=['epochId','epochAt','worldVersion','worldMs','root'];
const validQuery=q=>q&&Object.keys(q).length===fields.length&&fields.every(k=>Object.hasOwn(q,k))&&
 /^national-initial-world\.formal\.v[12]$/.test(q.epochId)&&[q.epochAt,q.worldVersion,q.worldMs].every(nat)&&q.worldVersion>0&&q.worldMs>=q.epochAt&&sha(q.root);
const encode=x=>new TextEncoder().encode(JSON.stringify(x)),parse=b=>JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(b));
const fromHex=x=>Uint8Array.from(x.match(/.{2}/g),s=>parseInt(s,16));
const sameClock=(h,q)=>h?.ok===true&&h.source==='formal-committed-processed-clock-v1'&&h.epochId===q.epochId&&h.epochAt===q.epochAt&&
 h.worldVersion===q.worldVersion&&h.processedWorldMs===q.worldMs;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const anchorKeys=['root','epochId','epochAt','worldVersion','worldMs','day','through','seal','reportHash','population','households','worked','commuteLegs','busRiders'];
const validAnchor=(s,q)=>s&&s.verifiedOriginalSeal===true&&s.modelOnly===true&&s.formal===false&&same(s,q,fields)&&sha(s.seal)&&sha(s.reportHash)&&
 [s.day,s.through,s.population,s.households,s.worked,s.commuteLegs,s.busRiders].every(nat)&&s.day>0&&s.through<=q.worldMs&&
 s.population===25000000&&s.households===13227834&&s.commuteLegs===2*s.worked&&s.busRiders<=s.worked&&
 s.through===lifeCalendar(q.epochAt,q.worldMs)?.start+s.day*86400000;
async function readFile(archive,key,max){
 const file=await archive.get(key);if(!nat(file?.size)||file.size<1||file.size>max||!sha(file.customMetadata?.digest))return null;
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes.length!==file.size||await fingerprint(bytes)!==file.customMetadata.digest)return null;
 return parse(bytes)
}
// The original owner already has the trusted clock and immutable archive.
// No public endpoint or arbitrary district selector. This callback selects
// only the actual latest verified NATIONAL seal using the existing original
// verifier; no catalogue or private individual checkpoint is accessed.
export function createOriginalMobilitySealReader(options,authority){
 if(authority!==anonymousMobilityReadAuthority||options?.enabled!==true||!options.archive?.get||typeof options.readClock!=='function'||!sha(options.root)||
  !/^national-initial-world\.formal\.v[12]$/.test(options.epochId)||!nat(options.epochAt))return null;
 const {archive,readClock,root,epochId,epochAt}=options;
 const active=()=>options.enabled===true&&options.archive===archive&&options.readClock===readClock&&options.root===root&&options.epochId===epochId&&options.epochAt===epochAt;
 async function readVerifiedOriginalSeal(q,operator){
  if(operator!==anonymousMobilityReadAuthority||!validQuery(q)||!active()||q.root!==root||q.epochId!==epochId||q.epochAt!==epochAt)return null;
  try{
   const h=await readClock();if(!active()||!sameClock(h,q))return null;
   const scope={...h,root},prefix=lifeNamespace(scope,root);if(!prefix)return null;
   const p=await readFile(archive,prefix+'progress',2048);if(!active()||!p)return null;
   const original=await readSealedLifeReport(archive,scope,p,active);
   if(!active()||original?.source!=='national-settled-model-v1'||original.modelOnly!==true||original.actualAssignment!==false||original.district!==null||
    original.seal!==p.closedHash||original.day!==p.day-1||!sameClock(await readClock(),q)||!active())return null;
   const latest=await readFile(archive,prefix+'progress',2048);
   if(!active()||!same(latest,p,['root','epochId','epochAt','day','closedHash','reportHash'])||!sameClock(await readClock(),q)||!active())return null;
   const anchor={verifiedOriginalSeal:true,modelOnly:true,formal:false,...q,day:original.day,through:original.through,seal:original.seal,reportHash:p.reportHash,
    population:original.population,households:original.households,worked:original.worked,commuteLegs:original.commuteLegs,busRiders:original.busRiders};
   return validAnchor(anchor,q)?Object.freeze(anchor):null
  }catch{return null}
 }
 // The original report and closure were already verified and are immutable
 // by their original content hashes. Recheck only the latest small progress
 // pointer and trusted clock after the independent cache read; do not load
 // the full 296-district aggregate/closure a second time.
 async function recheck(q,expected,operator){
  if(operator!==anonymousMobilityReadAuthority||!validQuery(q)||!validAnchor(expected,q)||!active()||q.root!==root||q.epochId!==epochId||q.epochAt!==epochAt)return false;
  try{
   const h=await readClock();if(!active()||!sameClock(h,q))return false;
   const scope={...h,root},prefix=lifeNamespace(scope,root);if(!prefix)return false;
   const p=await readFile(archive,prefix+'progress',2048);
   return active()&&validLifeProgress(p,scope)&&p.day-1===expected.day&&p.closedHash===expected.seal&&p.reportHash===expected.reportHash&&
    p.worldVersion<=q.worldVersion&&p.processedWorldMs<=q.worldMs&&sameClock(await readClock(),q)&&active()
  }catch{return false}
 }
 return Object.freeze(Object.assign(readVerifiedOriginalSeal,{recheck}))
}
const numbers=['people','households','adults','tenureUnknownHouseholds','noCarHouseholds','oneCarHouseholds','twoCarHouseholds','scenarioVehicles','assumedCapitalValue',
 'originalPeriodIncome','originalClosingCash','originalWorked','originalBusLegs','originalWalkLegs','scenarioCarLegsFromExactBus','scenarioCarLegsFromAggregateLongWalk',
 'scenarioBusLegs','scenarioWalkLegs','scenarioCarLegs','originalCommuteLegs','scenarioOperableVehicles','scenarioUpkeepAllocation','scenarioVariableTripAllocation',
 'scenarioTransportAllocation','protectedCash','hypotheticalUnallocatedCash','unfundedUpkeepVehicles','longWalkAllocatedWorkers','sourceLongWalkCapacityWorkers'];
function validBody(v,s){
 if(!v||v.source!=='sealed-household-mobility-national-overlay-v1'||v.policy!=='national-life-household-mobility-overlay-v1'||
  v.sourceRoot!==s.root||v.sourceSeal!==s.seal||v.sourceDay!==s.day||v.modelOnly!==true||v.counterfactual!==true||
  v.formalIdentityLink!==false||v.actualRegisteredVehicles!==null||v.actualDriverLicences!==null||v.actualParkingRights!==null||v.actualCarJourneys!==null||
  v.formalBudget!==null||v.formalDebit!==0||v.writes!==0||v.authorizesAssets!==false||v.authorizesMovement!==false||v.authorizesPurchase!==false||
  v.authorizesParking!==false||v.actualAssignment!==false||v.originalCashUnchanged!==true||v.moneyUnit!=='legacy-model-unit'||
  v.capitalBasis!=='assumed-opening-stock-scenario-no-cash-debit'||v.originalWalkInference!=='settlement-flow-quota-not-individual-route'||
  v.scenarioTransportRecipient!=='hypothetical-mobility-business-not-original-firm'||!numbers.every(k=>nat(v[k]))||
  v.people!==s.population||v.households!==s.households||v.tenureUnknownHouseholds!==v.households||v.originalWorked!==s.worked||
  v.originalCommuteLegs!==s.commuteLegs||v.originalBusLegs!==2*s.busRiders||v.originalBusLegs+v.originalWalkLegs!==v.originalCommuteLegs||
  v.noCarHouseholds+v.oneCarHouseholds+v.twoCarHouseholds!==v.households||v.scenarioVehicles!==v.oneCarHouseholds+2*v.twoCarHouseholds||
  v.scenarioVehicles>v.adults||v.scenarioOperableVehicles+v.unfundedUpkeepVehicles!==v.scenarioVehicles||
  v.scenarioCarLegs>2*v.scenarioOperableVehicles||v.scenarioBusLegs+v.scenarioWalkLegs+v.scenarioCarLegs!==v.originalCommuteLegs||
  v.scenarioCarLegs!==v.scenarioCarLegsFromExactBus+v.scenarioCarLegsFromAggregateLongWalk||v.scenarioBusLegs+v.scenarioCarLegsFromExactBus!==v.originalBusLegs||
  v.scenarioWalkLegs+v.scenarioCarLegsFromAggregateLongWalk!==v.originalWalkLegs||
  v.scenarioCarLegsFromAggregateLongWalk!==2*v.longWalkAllocatedWorkers||v.longWalkAllocatedWorkers>v.sourceLongWalkCapacityWorkers||
  v.scenarioUpkeepAllocation+v.scenarioVariableTripAllocation!==v.scenarioTransportAllocation||
  v.protectedCash+v.scenarioTransportAllocation+v.hypotheticalUnallocatedCash!==v.originalClosingCash||
  v.completeMonth!==(s.day%30===0)||v.monthlyStockAvailable!==v.completeMonth||v.observedIncomeDays!==(s.day-1)%30+1||
  v.incomeBasis!==(v.completeMonth?'sealed-completed-month-equivalised-income':'opening-calibration-provisional-stock-and-observed-period-daily-income'))return false;
 if(!Array.isArray(v.byIncome)||v.byIncome.length!==GROUPS.length||!v.byIncome.every((g,i)=>g?.group===GROUPS[i]&&
  ['households','noCarHouseholds','oneCarHouseholds','twoCarHouseholds','scenarioVehicles','scenarioOperableVehicles','unfundedUpkeepVehicles','scenarioTransportAllocation'].every(k=>nat(g[k]))&&
  g.noCarHouseholds+g.oneCarHouseholds+g.twoCarHouseholds===g.households&&g.scenarioVehicles===g.oneCarHouseholds+2*g.twoCarHouseholds&&
  g.scenarioOperableVehicles+g.unfundedUpkeepVehicles===g.scenarioVehicles))return false;
 for(const k of ['households','noCarHouseholds','oneCarHouseholds','twoCarHouseholds','scenarioVehicles','scenarioOperableVehicles','unfundedUpkeepVehicles','scenarioTransportAllocation'])
  if(v.byIncome.reduce((n,g)=>n+g[k],0)!==v[k])return false;
 if(!Array.isArray(v.districts)||v.districts.length!==296||new Set(v.districts.map(d=>d?.district)).size!==296||v.districts.some(d=>typeof d?.district!=='string'||!sha(d.digest)))return false;
 return true
}
function publicView(v,s,q){
 return Object.freeze({schema:'xl63-anonymous-household-mobility-v1',source:'sealed-model-household-vehicle-scenario-v1',modelOnly:true,counterfactual:true,formal:false,readOnly:true,
  actualRegisteredVehicles:null,actualDriverLicences:null,actualParkingRights:null,actualCarJourneys:null,actualAssignment:false,formalIdentityLink:false,formalDebit:0,
  authorizesAssets:false,authorizesMovement:false,authorizesPurchase:false,authorizesParking:false,
  sourceDay:s.day,sourceSeal:s.seal,sourceThroughWorldMs:s.through,modelLagDays:lifeCalendar(q.epochAt,q.worldMs).days-s.day,policy:v.policy,
  population:v.people,households:v.households,tenureUnknownHouseholds:v.tenureUnknownHouseholds,incomeBasis:v.incomeBasis,observedIncomeDays:v.observedIncomeDays,completeMonth:v.completeMonth,
  stock:{noCarHouseholds:v.noCarHouseholds,oneCarHouseholds:v.oneCarHouseholds,twoCarHouseholds:v.twoCarHouseholds,scenarioVehicles:v.scenarioVehicles,
   scenarioOperableVehicles:v.scenarioOperableVehicles,unfundedUpkeepVehicles:v.unfundedUpkeepVehicles,actualVehiclesUnknown:true,assumedStockNotRegistration:true},
  commute:{originalTotalLegs:v.originalCommuteLegs,originalBusLegs:v.originalBusLegs,originalWalkLegs:v.originalWalkLegs,
   scenarioCarLegs:v.scenarioCarLegs,scenarioBusLegs:v.scenarioBusLegs,scenarioWalkLegs:v.scenarioWalkLegs,
   scenarioCarLegsFromExactBus:v.scenarioCarLegsFromExactBus,scenarioCarLegsFromAggregateLongWalk:v.scenarioCarLegsFromAggregateLongWalk,
   longWalkBasis:'settlement-flow-quota-not-individual-route'},
  scenarioCost:{moneyUnit:'legacy-model-unit',assumedCapitalValue:v.assumedCapitalValue,hypotheticalUpkeepAllocation:v.scenarioUpkeepAllocation,
   hypotheticalVariableTripAllocation:v.scenarioVariableTripAllocation,hypotheticalTransportAllocation:v.scenarioTransportAllocation,
   originalCashUnchanged:true,formalDebit:0,notActualHouseholdSpending:true,notGDP:true},
  byIncome:v.byIncome.map(g=>({group:g.group,households:g.households,noCarHouseholds:g.noCarHouseholds,oneCarHouseholds:g.oneCarHouseholds,
   twoCarHouseholds:g.twoCarHouseholds,scenarioVehicles:g.scenarioVehicles,scenarioOperableVehicles:g.scenarioOperableVehicles,unfundedUpkeepVehicles:g.unfundedUpkeepVehicles}))
 })
}
// The shared owner may call this private capability only after its own
// verified original seal lookup. Read service uses a verify-only key;
// it cannot produce/modify cache contents. No public HTTP route here.
export function createAnonymousMobilityReader(options,authority){
 if(authority!==anonymousMobilityReadAuthority||options?.enabled!==true||!options.cache?.get||
  typeof options.readVerifiedSeal!=='function'||!sha(options.root))return null;
 const {cache,key,root,readVerifiedSeal}=options,recheck=options.recheckVerifiedSeal??readVerifiedSeal.recheck;
 if(key?.type!=='secret'||key.extractable||key.algorithm?.name!=='HMAC'||key.algorithm?.hash?.name!=='SHA-256'||
  !Array.isArray(key.usages)||key.usages.length!==1||key.usages[0]!=='verify'||typeof recheck!=='function')return null;
 const active=()=>options.enabled===true&&options.cache===cache&&options.key===key&&options.root===root&&options.readVerifiedSeal===readVerifiedSeal&&(options.recheckVerifiedSeal??readVerifiedSeal.recheck)===recheck;
 return Object.freeze({async read(q,operator){
  if(operator!==anonymousMobilityReadAuthority||!validQuery(q)||!active()||q.root!==root)return null;
  try{
   const s=await readVerifiedSeal(q,operator);
   if(!active()||!validAnchor(s,q))return null;
   const path='national-life-mobility-overlay-v1/'+s.epochId+'/'+s.epochAt+'/'+s.root+'/'+s.seal+'/complete';
   const envelope=await readFile(cache,path,256*1024);
   if(!active()||!envelope||Object.keys(envelope).length!==2||!sha(envelope.mac)||!validBody(envelope.body,s))return null;
   const v=envelope.body,{overlayDigest,...body}=v;
   if(!sha(overlayDigest)||await fingerprint(encode(body))!==overlayDigest||
    !await crypto.subtle.verify('HMAC',key,fromHex(envelope.mac),encode(['mobility-cache-envelope-v1',path,v])))return null;
   if(await recheck(q,s,operator)!==true||!active())return null;
   return publicView(v,s,q)
  }catch{return null}
 }})
}
