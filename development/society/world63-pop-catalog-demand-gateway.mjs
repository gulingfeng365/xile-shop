// Standalone authorized read-only view; no national commands or payroll
// execution. Physical D1 IDs are verified at deployment; runtime requires
// distinct bindings, markers, and exact cross-pilot permission.
import {nationalPilot,epoch,yearMs} from './world63-pop-national-d1.mjs';
import {catalogFixtures,catalogBootstrapConfig,catalogPilotId,catalogEpoch,catalogCity,catalogDistrict} from './world63-pop-catalog-staffing-gateway.mjs';
import {createD1OccupationEconomy} from './world63-occupation-market-economy-d1.mjs';
import {projectNationalCatalogDemand,occupationKeys,approvedDemandProjection,catalogDemandFromNamedMarket} from './world63-pop-catalog-demand.mjs';
import {planAnonymousNationalMarket} from './world63-pop-national-market.mjs';
import {createPopulationLifecycle,approvedLifecycleEvidence} from './world63-occupation-lifecycle.mjs';
import {industries,towns} from '../../site/city2d-jobs.js';
import {occupationRole} from './world63-occupation-roster.mjs';
import {additionalOccupationCatalog} from '../../site/city2d-occupation-catalog.js';
import {nationalDemandHTML,nationalDemandJS} from './world63-pop-catalog-demand-panel.mjs';
export const nationalDemandPath='/occupation-national-pilot';
export const nationalDemandView='catalog-demand';
const paths=[nationalDemandPath,nationalDemandPath+'/api',nationalDemandPath+'/panel.js'];
// The old national routes remain untouched unless this exact selector occurs.
// A malformed/repeated selector mentioning catalog-demand is rejected here,
// never silently delegated to the old national mutation path.
export const nationalDemandPathMatches=url=>paths.includes(url?.pathname)&&url.searchParams.getAll('view').includes(nationalDemandView);
export const crossScope='isolated-readonly-catalog-projection-v1';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const response=(body,status=200,type='application/json; charset=utf-8',extra={})=>new Response(body,{status,headers:{...headers,'Content-Type':type,...extra}});
const json=(o,status=200)=>response(JSON.stringify(o),status);
const hidden=()=>json({ok:false,error:'独立全国职业供需试点未开放。'},404);
const unavailable=reason=>json({ok:false,formal:false,synthetic:true,reason},409);
const clean="NOT EXISTS (SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('nb_meta','nb_district','nb_event','_cf_kv','_cf_metadata'))";
function binding(env){
 const n=env?.POP_NATIONAL_DB,c=env?.POP_CATALOG_STAFFING_DB,uid=env?.WORLD63_POP_NATIONAL_UID;
 if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env.WORLD63_POP_NATIONAL_DEMAND_ACTIVE!==crossScope||
  (Object.hasOwn(env,'WORLD63_POP_NATIONAL_DEMAND_UID')&&env.WORLD63_POP_NATIONAL_DEMAND_UID!==uid)||typeof uid!=='string'||!uid||uid.length>160||uid.trim()!==uid||
  env.WORLD63_POP_NATIONAL_ACTIVE!=='isolated-national-pop-v1'||env.WORLD63_POP_NATIONAL_ID!==nationalPilot||env.WORLD63_POP_NATIONAL_EPOCH!==epoch||
  env.WORLD63_POP_CATALOG_ACTIVE!=='isolated-nonplayer-v1'||env.WORLD63_POP_CATALOG_ID!==catalogPilotId||env.WORLD63_POP_CATALOG_EPOCH!==catalogEpoch||
  typeof env.WORLD63_POP_CATALOG_UID!=='string'||!env.WORLD63_POP_CATALOG_UID||
  !n?.prepare||!n?.batch||!c?.prepare||!c?.batch||!env.XILE_DB?.prepare||n===c||
  Object.entries(env).some(([k,v])=>k!=='POP_NATIONAL_DB'&&v===n||k!=='POP_CATALOG_STAFFING_DB'&&v===c))return null;
 return {uid,n,c};
}
function readOnlyD1(db){
 // Enforce select-only at the physical binding boundary, including future
 // accidental calls to a mutation owner. No request supplies SQL text.
 const statement=q=>{
  if(typeof q!=='string'||!/^\s*(SELECT|WITH)\b/i.test(q)||/[;]|\b(INSERT|UPDATE|DELETE|REPLACE|CREATE|ALTER|DROP|ATTACH|DETACH|VACUUM|PRAGMA|REINDEX|TRUNCATE)\b/i.test(q))throw Error('read-only catalog projection');
  const wrap=s=>Object.freeze({bind:(...args)=>wrap(s.bind(...args)),first:(...args)=>s.first(...args),all:()=>s.all(),run:()=>{throw Error('read-only catalog projection')}});
  return wrap(db.prepare(q));
 };
 return Object.freeze({prepare:statement,batch:()=>{throw Error('read-only catalog projection')}});
}
const sum=a=>a.reduce((s,x)=>s+x,0);
function modelSummary(s){
 const g=s.career.groups[0],valid=createPopulationLifecycle(s.career,s.metadata,approvedLifecycleEvidence);
 if(!valid.ok||!g||s.epoch!==epoch||s.formal!==false||s.synthetic!==true)throw Error('invalid-district-data');
 const groupAge=[['未成年',0,17],['18–24岁',18,24],['25–44岁',25,44],['45–64岁',45,64],['65岁及以上',65,120]];
 const educational=[['0–5级',0,5],['6–9级',6,9],['10–12级',10,12],['13–20级',13,20]];
 const anonymous=s.career.cohorts.filter(c=>s.metadata.find(m=>m.cohortId===c.id)?.memberKeys===null);
 const waiting=anonymous.filter(c=>c.status==='unemployed');
 const age=groupAge.map(([label,min,max])=>({label,population:sum(anonymous.filter(c=>c.age>=min&&c.age<=max).map(c=>c.count)),seeking:sum(waiting.filter(c=>c.age>=min&&c.age<=max).map(c=>c.count))}));
 const education=educational.map(([label,min,max])=>({label,seeking:sum(waiting.filter(c=>c.education>=min&&c.education<=max).map(c=>c.count))}));
 const supply={age,education,unassignedAge:g.population-sum(age.map(a=>a.population)),unassignedUnemployed:g.counts.unemployed-sum(age.map(a=>a.seeking)),seekingAnonymous:sum(waiting.map(c=>c.count)),qualifiedAnonymous:sum(waiting.filter(c=>c.certificates.length>0).map(c=>c.count)),
  certificateNote:'仅统计匿名模型已具有的合成证书字段；不表示正式执业资格。'};
 const roles=occupationKeys.map(({sector,roleKey})=>{
  const p=s.career.employers.find(e=>e.sector===sector)?.careerRoles?.[roleKey];
  return {sector,roleKey,title:occupationRole({sector},roleKey,additionalOccupationCatalog).title,modelJobsBefore:p?.capacity??null,modelVacanciesBefore:p?.openings??null,
   modelJobsAfter:null,modelVacanciesAfter:null,eligibleAnonymousBefore:null,approvedModelDemand:null,approvedWageOffers:null,projectedPlacements:null,confirmedFormalWorkers:null};
 });
 const sectors=industries.map((industry,sector)=>({sector,label:industry.name,modelJobs:g.jobs[sector],modelEmployed:g.counts['employed:'+sector],modelVacancies:g.jobs[sector]-g.counts['employed:'+sector]}));
 return {city:g.city,district:g.districtId,population:g.population,modelUnemployed:g.counts.unemployed,confirmedFormalWorkers:null,supply,sectors,roles};
}
export async function fetchNationalCatalogDemand(req,env,authorize){
 const url=new URL(req.url),b=binding(env);
 if(!nationalDemandPathMatches(url)||url.searchParams.getAll('view').length!==1||!b||typeof authorize!=='function')return hidden();
 let user;try{user=await authorize(req,env)}catch{return hidden()}if(user!==b.uid)return hidden();
 if(req.method!=='GET')return json({ok:false,error:'本页为只读建议。'},405);
 if(url.pathname!==nationalDemandPath+'/api'&&[...url.searchParams.keys()].some(k=>k!=='view'))return hidden();
 const national=readOnlyD1(b.n),catalog=readOnlyD1(b.c);
 const head=()=>national.prepare("SELECT revision,year,cursor FROM nb_meta WHERE id=1 AND ready=1 AND pilot=? AND epoch=? AND "+clean+" AND (SELECT count(*) FROM nb_district)=296").bind(nationalPilot,epoch).first();
 try{
  const economy=createD1OccupationEconomy(catalog,catalogBootstrapConfig),compiled=catalogFixtures().compiled;
  const h=await head(),quotes=await economy.careerSnapshot();
  // Require both physically separate pilot marker schemas and current
  // named-market contract admission, including when another district is viewed.
  const verified=catalogDemandFromNamedMarket(quotes,compiled,approvedDemandProjection);
  if(!h||!verified.ok)return hidden();
  if(url.pathname===nationalDemandPath)return response(nationalDemandHTML,200,'text/html; charset=utf-8',{'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});
  if(url.pathname===nationalDemandPath+'/panel.js')return response(nationalDemandJS,200,'application/javascript; charset=utf-8');
  if(Array.from(url.searchParams.keys()).some(k=>k!=='district'&&k!=='view')||url.searchParams.getAll('district').length>1)return json({ok:false,error:'无效地区参数。'},400);
  if(h.cursor!==296)return unavailable('national-pass-in-progress');
  const district=url.searchParams.get('district');
  if(!district&&url.searchParams.has('district')||district&&!/^[A-Z0-9-]{1,40}$/.test(district))return json({ok:false,error:'无效地区参数。'},400);
  if(!district){
   const data=(await national.prepare('SELECT city,district,year FROM nb_district ORDER BY idx').all()).results;
   const after=await head();if(after?.revision!==h.revision||data.length!==296||data.some(d=>d.year!==h.year))return unavailable('source-revision-changed');
   return json({ok:true,formal:false,synthetic:true,year:h.year,nationalRevision:h.revision,districts:data.map(d=>({city:d.city,district:d.district,label:towns[d.city]+' · '+d.district,quoteAvailable:d.city===catalogCity&&d.district===catalogDistrict})),defaultDistrict:catalogDistrict});
  }
  const read=()=>national.prepare('SELECT city,district,year,revision,state FROM nb_district WHERE district=?').bind(district).first();
  const r=await read();if(!r)return json({ok:false,error:'该地区不在独立国模中。'},404);
  if(r.year!==h.year)return unavailable('source-revision-changed');
  const s=JSON.parse(r.state);if(s.revision!==r.revision||s.career.groups[0].city!==r.city||s.career.groups[0].districtId!==r.district)return unavailable('invalid-district-source');
  const dto=modelSummary(s),quoteAvailable=r.city===catalogCity&&district===catalogDistrict;
  let prediction=null;
  if(quoteAvailable){
   prediction=await projectNationalCatalogDemand({nationalDB:national,economy,compiled,permit:approvedDemandProjection,planMarket:planAnonymousNationalMarket});
   if(!prediction.ok||prediction.nationalRevision!==h.revision||prediction.sourceRevision!==r.revision||prediction.quoteRevision!==quotes.revision)return unavailable(prediction.reason??'source-revision-changed');
  }
  const after=await head(),rowAfter=await read(),quoteAfter=await economy.careerSnapshot();
  if(after?.revision!==h.revision||rowAfter?.revision!==r.revision||rowAfter.state!==r.state||quoteAfter?.revision!==quotes.revision)return unavailable('source-revision-changed');
  const roles=prediction?dto.roles.map(row=>({...row,...prediction.roles.find(p=>p.sector===row.sector&&p.roleKey===row.roleKey)})):dto.roles;
  const sectors=dto.sectors.map(x=>({...x,projectedPlacements:prediction?sum(prediction.roles.filter(r=>r.sector===x.sector).map(r=>r.projectedPlacements)):null}));
  return json({ok:true,formal:false,synthetic:true,commitAllowed:false,year:h.year,nationalRevision:h.revision,modelRevision:r.revision,quoteRevision:prediction?.quoteRevision??null,quoteAvailable,paid:0,formalWorkersChanged:0,...dto,roles,sectors,
   predictedUnemployed:prediction?dto.modelUnemployed-prediction.projectedPlacements:null,projectedPlacements:prediction?.projectedPlacements??null,units:prediction?.units??null});
 }catch{return unavailable('projection-unavailable')}
}

