// Existing authenticated national society feed. Reads only; do not call from
// a private pilot, and never turn archived roles or scenarios into transactions.
import {economyPressureAuthority,readFormalEconomicCapacity,readFormalRecordedTradeReceipts,readCommittedEconomicSnapshot,economicSnapshotScopeStillValid,projectNationalEconomicPressure} from './world63-formal-pop-economic-pressure.mjs';
import {readUnifiedGeneratedCounts,unifiedGeneratedAdmissionAuthority} from './world63-pop-unified-generated-admission.mjs';
import {verifiedEconomicCohorts} from './world63-formal-economic-cohorts.mjs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',Vary:'Cookie'};
const json=(body,status=200,extra={})=>Response.json(body,{status,headers:{...headers,...extra}});
const bad=(reason,status=503,extra={})=>json({ok:false,reason,planningOnly:true,writes:0},status,extra);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const domain='world63-economic-pressure-v1';
function samePins(s,p){return s?.manifestId===p.manifest_id&&s.epochId===p.epoch_id&&s.epochAt===p.epoch_at&&s.rangePlanHash===p.range_plan_hash&&s.allocationHash===p.allocation_hash&&s.sourceArchiveManifest===p.archive&&s.sourceIdentityRoot===p.identityRoot&&s.sourceCatalogManifest===p.catalog&&s.sourceCutoffWorldMs===p.cutoff&&s.population===25000000&&s.admitted===600000&&s.historicalRegistered===19176433&&s.registeredScope==='historical-verified-national-referendum-archive-only'&&s.aliasOnly===true&&s.addedPopulation===0&&s.authorizesAssets===false&&s.authorizesEmployment===false&&s.currentRegistered===null}
const sterile={planningOnly:true,writes:0,addedPopulation:0,appointmentsCreated:0,transactionsPosted:0,newMoney:0,stockReserved:0};
export async function fetchFormalEconomicPressure(request,env,{authorize,readAuthority,readC38Summary}={}){
 const u=new URL(request.url);
 if(u.pathname!=='/api/world/world63/society')return bad('route-not-found',404);
 if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||!env.XILE_DB?.prepare||typeof authorize!=='function'||typeof readAuthority!=='function'||typeof readC38Summary!=='function')return bad('formal-source-unavailable',503);
 if(request.method!=='GET')return bad('read-only',405,{Allow:'GET'});
 if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return bad('map-mode',403);
 if(u.searchParams.getAll('feed').length!==1||u.searchParams.get('feed')!=='occupation-economic-pressure'||u.searchParams.getAll('city').length!==1||u.searchParams.getAll('units').length>1||[...u.searchParams.keys()].some(k=>!['feed','city','units'].includes(k)))return bad('invalid-query',400);
 const cityText=u.searchParams.get('city'),unitsText=u.searchParams.get('units')??'1';
 if(!/^(0|[1-9][0-9]?)$/.test(cityText)||+cityText>62||!/^[0-3]$/.test(unitsText))return bad('invalid-scenario',400);
 const city=+cityText,units=+unitsText;
 try{
  const uid=await authorize(request,env);if(uid instanceof Response)return uid;if(typeof uid!=='string'||!uid)return bad('not-authenticated',401);
  const h=await readAuthority(env,uid);if(!h?.ok||h.uid!==uid||!nat(h.world?.version)||h.world.version<1||!nat(h.world.processedMs)||!nat(h.clock?.worldMs)||h.world.processedMs>h.clock.worldMs)return bad('formal-head-unavailable',409);
  const summary=await readC38Summary(env),data=verifiedEconomicCohorts;
  if(!samePins(summary,data.pins))return bad('verified-historical-allocation-unavailable',409);
  let head,scope,admission,supply,trade;
  const snapshot=await readCommittedEconomicSnapshot(env.XILE_DB,data.pins,data.distribution,economyPressureAuthority);
  if(snapshot.ok){
   head={version:snapshot.head.version,processed:snapshot.head.processed,tick:snapshot.head.tick,format:2};scope=snapshot.scope;admission=snapshot.admission;supply=snapshot.supply;trade=snapshot.trade;
   if(head.version<h.world.version)return bad('formal-head-regressed',409);
   // Normal concurrent movement may have advanced the actor-observed
   // world. The batch is still a consistent, committed historical version.
   // Recheck the authoritative clock if the new snapshot is beyond it.
   if(head.processed>h.clock.worldMs){const newer=await readAuthority(env,uid);if(!newer?.ok||newer.uid!==uid||!nat(newer.clock?.worldMs)||newer.clock.worldMs<head.processed||newer.world?.version<head.version)return bad('formal-clock-behind-snapshot',409)}
  }else if(snapshot.reason==='snapshot-schema-uninstalled'){
   // Pre-append recovery compatibility only. The installed authoritative
   // append schema must always use its transactional snapshot.
   head=await env.XILE_DB.prepare("SELECT version,json_extract(body,'$.tick') tick,json_extract(body,'$.now') processed,json_extract(body,'$.format') format FROM society_world WHERE singleton=1 AND version=?").bind(h.world.version).first();
   if(!head||head.version!==h.world.version||head.processed!==h.world.processedMs||head.format!==2||!nat(head.tick))return bad('formal-head-changed',409);
   scope={scope:domain,epochId:summary.epochId,epochAt:summary.epochAt,worldVersion:head.version,window:head.tick};
   admission=await readUnifiedGeneratedCounts(env.XILE_DB,{epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:scope.worldVersion,includeDistricts:true},unifiedGeneratedAdmissionAuthority);
   if(!admission||admission.appendSchema!=='absent')return bad('formal-admission-unavailable',409);
   supply=await readFormalEconomicCapacity(env.XILE_DB,scope,economyPressureAuthority);if(!supply||supply.worldMs!==head.processed)return bad('formal-capacity-unavailable',409);
   trade=await readFormalRecordedTradeReceipts(env.XILE_DB,scope,economyPressureAuthority);if(!trade)return bad('committed-trade-receipts-unavailable',409);
  }else return bad(snapshot.reason??'snapshot-read-unavailable',409);
  const mapping=new Map(data.distribution.rows.map(r=>[r.originDistrict,r.city]));
  const result=projectNationalEconomicPressure({scope,archive:{verified:true,scope:summary.registeredScope,population:summary.population,registered:summary.historicalRegistered,identityRoot:summary.sourceIdentityRoot,allocationHash:summary.allocationHash,cutoffWorldMs:summary.sourceCutoffWorldMs},distribution:data.distribution,cityOfDistrict:id=>mapping.get(id),supply,admission,scenario:{scope:'explicit-meal-demand-pressure-v1',unitsPerPerson:units}},economyPressureAuthority);
  if(!result.ok)return bad('verified-economic-projection-unavailable',409);
  if(snapshot.ok){
   // The signed C38 manifest was verified exactly once by the authorized
   // bridge and pinned in the batch; final scope/revocation comparison does
   // not discard the consistent result simply because a new tick arrived.
   if(!await economicSnapshotScopeStillValid(env.XILE_DB,snapshot,data.pins,economyPressureAuthority))return bad('formal-admission-changed',409);
  }else{
   if(!samePins(await readC38Summary(env),data.pins))return bad('verified-historical-allocation-unavailable',409);
   const db=env.XILE_DB,end=await db.prepare("SELECT w.version,json_extract(w.body,'$.now') processed,p.plan_hash FROM society_world w JOIN society_pop_generated_policy p ON p.epoch_id=? AND p.epoch_at=? WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2").bind(scope.epochId,scope.epochAt).first();
   if(end?.version!==scope.worldVersion||end.processed!==head.processed||end.plan_hash!==summary.rangePlanHash||await db.prepare("SELECT 1 ok FROM sqlite_master WHERE name='society_pop_append_tranche_activations'").first())return bad('formal-head-changed',409);
  }
  const a=data.ageSnapshot,chosen=result.cities[city],age=a.cities[city];
  if(a.population!==result.country.admissionRange.firstBatchPopulation||age.population!==chosen.admissionRange.firstBatchPopulation)return bad('source-age-scope-mismatch',409);
  const archiveBands=rows=>rows.reduce((r,d)=>r.map((n,i)=>n+d.all.ages[i]),Array(7).fill(0));
  const allArchiveBands=archiveBands(data.distribution.rows),cityArchiveBands=archiveBands(data.distribution.rows.filter(d=>d.city===city));
  return json({ok:true,source:'official-economic-planning-read-v1',city,worldVersion:head.version,processedWorldMs:head.processed,worldTick:head.tick,snapshotBasis:snapshot.ok?'single-committed-d1-read-batch-v1':'preappend-verified-read-v1',
   history:{asOfWorldMs:summary.sourceCutoffWorldMs,source:'historical-archive-not-current-employment',population:result.country.population,historicalEligible:result.country.historicalEligible,historicalWorkingAge:result.country.workingAgeAtArchive,historicalHouseholds:result.country.historicalHouseholds,ageBandsAtArchive:allArchiveBands},
   admitted:{population:result.country.admittedPopulation,historicalEligible:result.country.admittedEligible,...result.country.admissionRange,appendScopeHash:admission.appendScopeHash,appendRevoked:admission.appendRevoked,appendMaterializationOpen:admission.appendNewMaterializationOpen,ageAsOfWorldMs:null,ageBasis:'full-range-current-age-unknown',ageBands:null,firstBatchAgeSnapshot:{population:a.population,asOfWorldMs:a.world.worldMs,bands:a.bands,basis:'approved-first-batch-source-birth-only-not-current-life-status'}},
   actualIndustryCapacity:result.actualIndustryCapacity,nationalScenario:result.nationalScenario,selectedCity:chosen,selectedCityDistrictRanges:admission.districts.filter(d=>mapping.get(d.originDistrict)===city).map(d=>({originDistrict:d.originDistrict,baselinePopulation:d.baselinePopulation,firstBatchPopulation:d.firstRangeAdmitted,appendRangePopulation:d.appendRangeAdmitted,registeredRangePopulation:d.registeredRangeTotal,activeRangePopulation:d.firstRangeAdmitted+d.appendMaterializationOpenCount,firstRangeMaterializedRows:d.firstRangeMaterializedRows,appendMaterializedRows:d.appendMaterializedRows,actualDuty:null})),selectedCityAgeSnapshot:{population:age.population,bands:age.ageBands,asOfWorldMs:a.world.worldMs,basis:'first-batch-only-not-current-age'},selectedCityHistoricalAgeBands:{population:chosen.population,bands:cityArchiveBands,asOfWorldMs:summary.sourceCutoffWorldMs,basis:'historical-archive-only'},recordedTradeEvidence:{scope:trade.scope,currency:trade.currency,coverage:trade.coverage,national:trade.national,selectedCity:trade.cities[city],unassignedCity:trade.unassignedCity,actualNationalSales:null,actualNationalConsumption:null,allNpcPurchasesKnown:false},
   actualVacancies:null,verifiedCurrentEmployment:null,approvedPayroll:null,affordableDemand:null,actualSales:null,...sterile});
 }catch{return bad('formal-capacity-unavailable',503)}
}
