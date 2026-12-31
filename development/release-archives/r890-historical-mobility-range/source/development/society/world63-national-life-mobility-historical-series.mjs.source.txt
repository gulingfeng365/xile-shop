// Generic versioned historical pre-month model trend; no formal authority.
// The deployed manifest is a separately reviewed immutable code/data input,
// never a caller-supplied unsigned cache. Original report/closure are reread
// and hash checked for every explicitly requested historical day.
export const historicalMobilitySeriesAuthority=Symbol('owner-only sealed historical model series');
const ROOT='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',EPOCH='national-initial-world.formal.v2',EPOCH_AT=1802479753842,DAY=86400000,MAX_DAY=29,MAX_READ=7;
const names=['低收入','中低收入','中等收入','中高收入','高收入','极高收入'];
const stock=['households','people','adults','tenureUnknownHouseholds','noCarHouseholds','oneCarHouseholds','twoCarHouseholds','scenarioVehicles','assumedCapitalValue'];
const changing=['scenarioOperableVehicles','unfundedUpkeepVehicles','originalPeriodIncome','originalClosingCash','originalWorked','originalCommuteLegs','originalBusLegs','originalWalkLegs','scenarioCarLegs','scenarioBusLegs','scenarioWalkLegs','scenarioTransportAllocation','scenarioUpkeepAllocation','scenarioVariableTripAllocation','protectedCash','hypotheticalUnallocatedCash'];
const fields=[...stock,...changing],groups=['households','people','noCarHouseholds','oneCarHouseholds','twoCarHouseholds','scenarioVehicles','scenarioOperableVehicles','scenarioCarLegs'];
const nat=n=>Number.isSafeInteger(n)&&n>=0,sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),encode=v=>new TextEncoder().encode(JSON.stringify(v)),parse=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b)),same=(a,b,k)=>k.every(x=>a?.[x]===b?.[x]),sum=(v,k)=>v.reduce((n,x)=>n+x[k],0);
async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(n=>n.toString(16).padStart(2,'0')).join('')}
const proofReport=(p,day)=>p.productionReportHash??p['productionDay'+day+'ReportHash'],proofSeal=(p,day)=>p.productionSeal??p['productionDay'+day+'ClosureHash'];
function validTotals(a){return a&&fields.every(k=>nat(a[k]))&&a.people===25000000&&a.households===13227834&&a.tenureUnknownHouseholds===a.households&&a.noCarHouseholds+a.oneCarHouseholds+a.twoCarHouseholds===a.households&&a.scenarioVehicles===a.oneCarHouseholds+2*a.twoCarHouseholds&&a.scenarioOperableVehicles+a.unfundedUpkeepVehicles===a.scenarioVehicles&&a.originalCommuteLegs===2*a.originalWorked&&a.originalBusLegs+a.originalWalkLegs===a.originalCommuteLegs&&a.scenarioBusLegs+a.scenarioWalkLegs+a.scenarioCarLegs===a.originalCommuteLegs&&a.scenarioUpkeepAllocation+a.scenarioVariableTripAllocation===a.scenarioTransportAllocation&&a.scenarioTransportAllocation+a.protectedCash+a.hypotheticalUnallocatedCash===a.originalClosingCash}
function validGroups(a){return Array.isArray(a.byIncome)&&a.byIncome.length===6&&a.byIncome.every((v,i)=>v?.group===names[i]&&groups.every(k=>nat(v[k]))&&v.noCarHouseholds+v.oneCarHouseholds+v.twoCarHouseholds===v.households&&v.scenarioVehicles===v.oneCarHouseholds+2*v.twoCarHouseholds&&v.scenarioOperableVehicles<=v.scenarioVehicles)&&groups.every(k=>sum(a.byIncome,k)===a[k])}
function stable(a,b){return same(a,b,stock)&&a.byIncome.every((x,i)=>same(x,b.byIncome[i],['group','households','people','noCarHouseholds','oneCarHouseholds','twoCarHouseholds','scenarioVehicles']))}
const whitelist=a=>Object.fromEntries(fields.map(k=>[k,a[k]]));
export async function buildHistoricalMobilityManifest(proofs,authority){
 if(authority!==historicalMobilitySeriesAuthority||!Array.isArray(proofs)||proofs.length<1||proofs.length>MAX_DAY)return null;
 try{
  const rows=[];let previous=null,rosterHash=null;
  for(const [i,p] of proofs.entries()){
   const a=p?.aggregate,day=i+1;if(!a||p.sourceRoot!==ROOT||p.verifiedCheckpoints!==296||p.verifiedDistrictInputs!==296||p.formalWrites!==0||p.modelOnly!==true||!sha(p.checkpointInputManifestDigest)||a.sourceRoot!==ROOT||a.sourceDay!==day||a.sourceSeal!==proofSeal(p,day)||!sha(a.sourceSeal)||!sha(proofReport(p,day))||a.completeMonth!==false||a.observedIncomeDays!==day||a.monthlyStockAvailable!==false||a.policy!=='national-life-household-mobility-overlay-v1'||a.modelOnly!==true||a.counterfactual!==true||a.originalCashUnchanged!==true||a.actualRegisteredVehicles!==null||a.formalDebit!==0||a.writes!==0||a.authorizesMovement!==false||a.authorizesPurchase!==false||a.formalIdentityLink!==false||!validTotals(a)||!validGroups(a))return null;
   const {overlayDigest,...body}=a;if(!sha(overlayDigest)||await digest(encode(body))!==overlayDigest)return null;
   if(previous){
    if(p.modelStockStable!==true||p.stableRosterPersons!==25000000||!sha(p.stableRosterManifestDigest)||rosterHash&&p.stableRosterManifestDigest!==rosterHash||!stable(previous,a)||a.originalPeriodIncome<previous.originalPeriodIncome||!['byHousing','bySettlement'].every(k=>Object.keys(previous[k]).length===Object.keys(a[k]).length&&Object.keys(previous[k]).every(n=>a[k][n]&&same(previous[k][n],a[k][n],stock)))|| (p.priorOverlay??p.priorDay1Overlay)!==previous.overlayDigest)return null;
    rosterHash=p.stableRosterManifestDigest;
   }
   const through=Math.ceil((EPOCH_AT+28800000)/DAY)*DAY-28800000+day*DAY;
   rows.push({day,through,seal:a.sourceSeal,reportHash:proofReport(p,day),overlayDigest,checkpointInputManifest:p.checkpointInputManifestDigest,verifiedDistricts:296,...whitelist(a),byIncome:a.byIncome.map(v=>({group:v.group,...Object.fromEntries(groups.map(k=>[k,v[k]]))}))});previous=a;
  }
  const manifest={schema:'xl5-historical-model-mobility-manifest-v1',modelOnly:true,counterfactual:true,formal:false,readOnly:true,sourceRoot:ROOT,epochId:EPOCH,epochAt:EPOCH_AT,policy:'national-life-household-mobility-overlay-v1',stockBasis:'same-opening-income-household-seed-and-unchanged-roster',verifiedStableRosterPersons:rosterHash?25000000:null,stableRosterManifest:rosterHash,availableThrough:rows.length,rows};
  const bytes=encode(manifest);return {manifest,bytes,manifestDigest:await digest(bytes)};
 }catch{return null}
}
export function createHistoricalMobilitySeriesReader({manifestBytes,expectedManifestDigest,active,archive,readHead,namespace,calendar,validProgress,selectReport,validClosure,metrics,publicHash},authority){
 if(authority!==historicalMobilitySeriesAuthority||!(manifestBytes instanceof Uint8Array)||manifestBytes.byteLength>256*1024||!sha(expectedManifestDigest)||typeof active!=='function'||typeof archive?.get!=='function'||typeof readHead!=='function')return null;
 return async function readSeries(query,readAuthority){
  if(readAuthority!==historicalMobilitySeriesAuthority||!active())return null;
  try{
   const keys=['epochId','epochAt','worldVersion','worldMs','root','firstDay','lastDay'];
   if(!query||Object.keys(query).length!==keys.length||!keys.every(k=>Object.hasOwn(query,k))||query.root!==ROOT||query.epochId!==EPOCH||query.epochAt!==EPOCH_AT||!nat(query.worldVersion)||query.worldVersion<1||!nat(query.worldMs)||!nat(query.firstDay)||!nat(query.lastDay)||query.firstDay<1||query.lastDay<query.firstDay||query.lastDay>MAX_DAY||query.lastDay-query.firstDay+1>MAX_READ)return null;
   // Verify exact release-controlled data every request; no raw cache trust.
   if(await digest(manifestBytes)!==expectedManifestDigest)return null;const m=parse(manifestBytes);
   if(m.schema!=='xl5-historical-model-mobility-manifest-v1'||m.sourceRoot!==ROOT||m.epochId!==EPOCH||m.epochAt!==EPOCH_AT||m.modelOnly!==true||m.formal!==false||!Array.isArray(m.rows)||m.rows.length!==m.availableThrough||m.availableThrough<query.lastDay||m.availableThrough>MAX_DAY||m.availableThrough>1&&(m.verifiedStableRosterPersons!==25000000||!sha(m.stableRosterManifest)))return null;
   for(const [i,r] of m.rows.entries()){if(r.day!==i+1||r.verifiedDistricts!==296||!sha(r.seal)||!sha(r.reportHash)||!sha(r.overlayDigest)||!sha(r.checkpointInputManifest)||!validTotals(r)||!validGroups(r)||i&&!stable(m.rows[i-1],r))return null}
   const matchesHead=h=>h&&h.root===ROOT&&h.epochId===EPOCH&&h.epochAt===EPOCH_AT&&h.worldVersion===query.worldVersion&&h.processedWorldMs===query.worldMs;
   const scope=await readHead();if(!matchesHead(scope)||!active())return null;
   const prefix=namespace(scope,ROOT),cal=calendar(EPOCH_AT,scope.processedWorldMs);if(!prefix||!cal||cal.days<query.lastDay)return null;
   async function object(key,limit,wanted=null){if(!active())return null;const r=await archive.get(key),hash=r?.customMetadata?.digest;if(!active()||!nat(r?.size)||r.size<1||r.size>limit||!sha(hash)||wanted&&wanted!==hash)return null;const b=new Uint8Array(await r.arrayBuffer());if(!active()||b.byteLength!==r.size||await digest(b)!==hash)return null;return parse(b)}
   const p=await object(prefix+'progress',2048);const validPointer=v=>validProgress(v,scope)&&v.day>=2&&v.worldVersion<=scope.worldVersion&&v.processedWorldMs<=scope.processedWorldMs&&calendar(EPOCH_AT,v.processedWorldMs)&&v.day-1+Number(v.offset>0)<=calendar(EPOCH_AT,v.processedWorldMs).days;
   if(!p||!validPointer(p)||p.day-1<query.lastDay)return null;
   const output=[];let previousClosed=null;
   for(const v of m.rows.slice(query.firstDay-1,query.lastDay)){
    if(v.day===p.day-1&&(v.seal!==p.closedHash||v.reportHash!==p.reportHash))return null;
    const report=await object(prefix+'reports/'+v.day,512*1024,v.reportHash),closed=await object(prefix+'national-life/'+ROOT+'/'+v.day+'/complete',4*1024*1024,v.seal);
    if(!report||!closed||report.closedHash!==v.seal||report.worldVersion>p.worldVersion||report.through!==v.through||!selectReport(report,{...scope,processedWorldMs:cal.start+v.day*DAY})||!validClosure(closed,{root:ROOT,day:v.day})||closed.entries.length!==296||
     !metrics.every(k=>closed.totals[k]===report.totals[k])||await publicHash(report.totals,report.rows)!==closed.publicHash||v.people!==closed.totals.population||v.households!==closed.totals.households||v.originalPeriodIncome!==closed.periodIncome||v.originalClosingCash!==closed.totals.cash||v.originalWorked!==closed.totals.worked||v.originalCommuteLegs!==closed.totals.commuteLegs||v.originalBusLegs!==closed.totals.busLegs||previousClosed&&(closed.totals.openingCash!==previousClosed.totals.cash||closed.totals.openingBusiness!==previousClosed.totals.businessCash))return null;
    previousClosed=closed;output.push({day:v.day,through:v.through,seal:v.seal,reportHash:v.reportHash,overlayDigest:v.overlayDigest,checkpointInputManifest:v.checkpointInputManifest,verifiedDistricts:296,...whitelist(v),byIncome:v.byIncome.map(g=>({group:g.group,...Object.fromEntries(groups.map(k=>[k,g[k]]))}))});
   }
   const end=await object(prefix+'progress',2048);if(!end||!validPointer(end)||end.day!==p.day||end.closedHash!==p.closedHash||end.reportHash!==p.reportHash||!matchesHead(await readHead())||!active())return null;
   return {schema:'xl5-historical-model-mobility-series-v1',modelOnly:true,counterfactual:true,historical:true,formal:false,readOnly:true,actualRegisteredVehicles:null,formalPurchases:null,formalSales:null,formalDebit:0,writes:0,authorizesMovement:false,sourceRoot:ROOT,manifestDigest:expectedManifestDigest,firstDay:query.firstDay,lastDay:query.lastDay,availableThrough:m.availableThrough,latestSealedDay:p.day-1,verifiedStableRosterPersons:m.verifiedStableRosterPersons,stableRosterManifest:m.stableRosterManifest,stockStable:m.availableThrough>1,days:output};
  }catch{return null}
 };
}
