// One-version, server-only city model summary and bounded evidence of stored
// economic roster records. The latter are not resident counts or work shifts.
// No player tables, full body output, private IDs, salary or write operations.
import {byCity,scaleOf} from '../../site/city2d-employment.js';
import {industries} from '../../site/city2d-jobs.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const fail=code=>({ok:false,code});
const epochs=['national-initial-world.formal.v1','national-initial-world.formal.v2'];
const fixedFirmCount=63*12,knownExtendedLastFirm=818;
const citySQL=`WITH h AS MATERIALIZED (
 SELECT version,json_extract(body,'$.format') fmt,json_type(body,'$.labour') labourType,json_extract(body,'$.labour') labour,
 json_type(body,'$.seeking') seekingType,json_extract(body,'$.seeking') seeking FROM society_world WHERE singleton=1
), epoch AS (
 SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
 AND ((version=1 AND request_id='national-initial-world.formal.v1') OR (version=2 AND request_id='national-initial-world.formal.v2'))
 ORDER BY version DESC LIMIT 1
), marketKeys AS (
 SELECT json_extract(value,'$[0]') k,'$."'||json_extract(value,'$[0]')||'"' path,
 '$."'||json_extract(value,'$[1]')||'"' poolPath FROM json_each(?1)
), firmKeys AS (
 SELECT value id,value<756 fixed FROM json_each(?2)
), roles(slot) AS (VALUES(0),(1),(2),(3),(4)),
 firmRows AS MATERIALIZED (
 SELECT k.id,k.fixed,f.entity_id,
 CASE WHEN json_type(f.body)='object' AND f.revision BETWEEN 0 AND h.version
 AND json_type(f.body,'$.city')='integer' AND json_extract(f.body,'$.city') BETWEEN 0 AND 62
 AND json_type(f.body,'$.sector')='integer' AND json_extract(f.body,'$.sector') BETWEEN 0 AND 11
 AND (NOT k.fixed OR (json_extract(f.body,'$.city')=?3 AND json_extract(f.body,'$.sector')=k.id%12))
 THEN 1 ELSE 0 END valid,
 CASE WHEN json_type(f.body,'$.city')='integer' THEN json_extract(f.body,'$.city') END city,
 CASE WHEN json_type(f.body,'$.sector')='integer' THEN json_extract(f.body,'$.sector') END sector
 FROM firmKeys k CROSS JOIN h LEFT JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(k.id AS TEXT)
), roster AS (
 SELECT f.id,f.fixed,f.sector,COUNT(n.entity_id) stored,
 SUM(CASE WHEN n.entity_id IS NOT NULL AND json_type(n.body)='object' AND n.revision BETWEEN 0 AND h.version
 THEN 1 ELSE 0 END) validRows,
 SUM(CASE WHEN n.entity_id IS NOT NULL AND json_type(n.body)='object' AND n.revision BETWEEN 0 AND h.version
 AND json_type(n.body,'$.cid')='text' AND length(trim(json_extract(n.body,'$.cid')))>0
 AND json_type(n.body,'$.generation')='integer' AND json_extract(n.body,'$.generation')>0
 AND json_type(n.body,'$.districtId')='text' AND length(trim(json_extract(n.body,'$.districtId')))>0
 THEN 1 ELSE 0 END) civilFieldsPresent
 FROM firmRows f CROSS JOIN h CROSS JOIN roles r LEFT JOIN society_entities n ON n.kind='npcs' AND n.entity_id=CAST(f.id*5+r.slot AS TEXT)
 WHERE f.valid=1 AND f.city=?3 GROUP BY f.id,f.fixed,f.sector
)
SELECT h.version,h.fmt,h.labourType,h.seekingType,e.request_id epochId,e.world_ms epochAt,
(SELECT json_group_array(json_object('key',m.k,'deltaType',json_type(h.labour,m.path),
 'rawDelta',json_extract(h.labour,m.path),'poolType',json_type(h.seeking,m.poolPath),
 'pool',json_extract(h.seeking,m.poolPath))) FROM marketKeys m) modelRows,
(SELECT json_group_array(json_object('id',r.id,'fixed',r.fixed,'sector',r.sector,'stored',r.stored,
 'validRows',r.validRows,'civilFieldsPresent',r.civilFieldsPresent)) FROM roster r) rosterRows,
(SELECT count(*) FROM firmRows f WHERE f.fixed=1 AND f.valid=0) invalidFixedFirms,
(SELECT count(*) FROM firmRows f WHERE f.fixed=0 AND f.valid=0) unavailableExtendedFirms
FROM h LEFT JOIN epoch e ON 1=1`;
export async function readCityOccupationSummary(db,{epochId,expectedVersion,city}={}){
 if(!epochs.includes(epochId)||!nat(expectedVersion)||expectedVersion===0||!nat(city)||city>=63)return fail('invalid-scope');
 if(byCity.length!==63)return fail('national-model-unavailable');
 const rows=byCity[city],districts=new Map();
 if(!Array.isArray(rows)||rows.length===0||rows.length>12*32||new Set(rows.map(r=>r.key)).size!==rows.length)return fail('invalid-city-model');
 for(const r of rows){
  if(r.city!==city||!nat(r.key)||!nat(r.sector)||r.sector>=12||typeof r.id!=='string'||!r.id||!nat(r.population))return fail('invalid-city-model');
  const d=districts.get(r.id)??{rows:new Map(),population:r.population};
  if(d.rows.has(r.sector)||d.population!==r.population)return fail('invalid-city-model');
  d.rows.set(r.sector,r);districts.set(r.id,d);
 }
 if([...districts.values()].some(d=>d.rows.size!==12))return fail('invalid-city-model');
 const fixed=Array.from({length:12},(_,i)=>city*12+i),
 extended=Array.from({length:knownExtendedLastFirm-fixedFirmCount+1},(_,i)=>fixedFirmCount+i);
 let result;
 try{({results:result}=await db.prepare(citySQL)
  .bind(JSON.stringify(rows.map(r=>[r.key,r.id])),JSON.stringify([...fixed,...extended]),city).all())}
 catch{return fail('store-unavailable')}
 if(!Array.isArray(result)||result.length!==1)return fail('incomplete-snapshot');
 const h=result[0];
 if(h.fmt!==2||h.epochId!==epochId||!nat(h.epochAt))return fail('epoch-unavailable');
 if(h.version!==expectedVersion)return fail('stale-world');
 if(h.labourType!=='object'||h.seekingType!=='object')return fail('shift-ledger-unavailable');
 let modelRows,rosterRows;
 try{modelRows=JSON.parse(h.modelRows);rosterRows=JSON.parse(h.rosterRows)}catch{return fail('invalid-snapshot')}
 if(!Array.isArray(modelRows)||modelRows.length!==rows.length||!Array.isArray(rosterRows)||
 rosterRows.length>fixed.length+extended.length||!nat(h.invalidFixedFirms)||h.invalidFixedFirms>fixed.length||
 !nat(h.unavailableExtendedFirms)||h.unavailableExtendedFirms>extended.length)return fail('invalid-snapshot');
 const model=new Map(modelRows.map(r=>[r.key,r]));
 if(model.size!==rows.length)return fail('duplicate-market');
 const newRoster=()=>({matchedEmployers:0,storedRecords:0,validRecords:0,civilFieldsPresent:0,missingRecords:0});
 const sectors=Array.from({length:12},(_,sector)=>({sector,label:industries[sector].name,baselineJobs:0,baselineEmployed:0,modelUnits:0,modelJobs:0,modelEmployed:0,
  roster:{fixed:newRoster(),extended:newRoster(),verifiedNamedWorkers:null}}));
 let population=0,seeking=0,unclassified=0;
 for(const d of districts.values()){
  let districtEmployed=0,districtBaseline=0,pool=null;
  for(const r of d.rows.values()){
   const v=model.get(r.key);if(!v)return fail('market-identity-mismatch');
   if(v.poolType!==null&&(v.poolType!=='integer'||!nat(v.pool)))return fail('invalid-seeking-pool');
   const n=v.poolType===null?0:v.pool;
   if(pool!==null&&pool!==n)return fail('district-pool-mismatch');
   pool=n;
   let delta=[0,0];if(v.deltaType!==null){
    if(v.deltaType!=='array')return fail('invalid-market-delta');
    delta=v.rawDelta;
    if(!Array.isArray(delta)||delta.length!==2||!delta.every(Number.isSafeInteger))return fail('invalid-market-delta');
   }
   const current=scaleOf(r,{[r.key]:delta}),s=sectors[r.sector];
   if(!nat(current.units)||!nat(current.slots)||!nat(current.workers)||current.workers>current.slots)return fail('impossible-market-count');
   s.baselineJobs+=r.slots;s.baselineEmployed+=r.workers;s.modelUnits+=current.units;s.modelJobs+=current.slots;s.modelEmployed+=current.workers;
   districtEmployed+=current.workers;districtBaseline+=r.workers;
  }
  const unknown=d.population-districtEmployed-pool;
  if(!nat(unknown)||districtBaseline!==districtEmployed+pool)return fail('district-labor-not-conserved');
  population+=d.population;seeking+=pool;unclassified+=unknown;
 }
 const seen=new Set();
 for(const r of rosterRows){
  if(!nat(r.id)||!nat(r.sector)||r.sector>=12||seen.has(r.id)||!nat(r.stored)||r.stored>5||
  !nat(r.validRows)||r.validRows>r.stored||!nat(r.civilFieldsPresent)||r.civilFieldsPresent>r.validRows||
  !((r.fixed===1&&fixed.includes(r.id)&&r.id%12===r.sector)||(r.fixed===0&&extended.includes(r.id))))return fail('invalid-roster-row');
  seen.add(r.id);
  const bucket=sectors[r.sector].roster[r.fixed?'fixed':'extended'];
  bucket.matchedEmployers++;bucket.storedRecords+=r.stored;bucket.validRecords+=r.validRows;bucket.civilFieldsPresent+=r.civilFieldsPresent;bucket.missingRecords+=5-r.stored;
 }
 const summarize=k=>sectors.reduce((a,s)=>{for(const f of Object.keys(a))a[f]+=s.roster[k][f];return a},newRoster());
 const roster={fixed:summarize('fixed'),extended:summarize('extended'),
  coverage:{fixedExpectedEmployers:12,fixedUnavailableEmployers:h.invalidFixedFirms,extendedWindow:[fixedFirmCount,knownExtendedLastFirm],
   extendedUnavailableFirmIdsInWindow:h.unavailableExtendedFirms,complete:false,scope:'known-economic-roster-index-window-only'},
  geographicBasis:'registered-employer-city-not-residence',verifiedNamedWorkers:null,assignmentVerified:false,dispatchEligible:false,addedPopulation:0};
 if(roster.fixed.matchedEmployers+h.invalidFixedFirms!==12||roster.extended.matchedEmployers+h.unavailableExtendedFirms>extended.length)return fail('incomplete-roster-snapshot');
 const total=k=>sectors.reduce((a,s)=>a+s[k],0),employed=total('modelEmployed');
 if(employed+seeking+unclassified!==population)return fail('city-labor-not-conserved');
 return {ok:true,scope:'world63-city-pop-summary-v1',epochId,epochAt:h.epochAt,worldVersion:h.version,city,population,districtCount:districts.size,
  baseline:{jobs:total('baselineJobs'),employed:total('baselineEmployed')},
  savedSimulation:{jobs:total('modelJobs'),employed,seeking,unclassified},sectors,roster,
  demographics:{minor:null,retired:null,otherInactive:null},registeredEmployment:null,completePinnedCounts:false,formalPresence:false};
}
