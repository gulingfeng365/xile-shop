// Server-only read bridge to the economic simulation that already runs each
// shift. Citizens, players, applicants, wages, cash and saves are never copied
// or modified. A saved aggregate count is not a collection of identities.
import {byCity,scaleOf} from '../../site/city2d-employment.js';

const okNat=n=>Number.isSafeInteger(n)&&n>=0;
const epochs=['national-initial-world.formal.v1','national-initial-world.formal.v2'];
const fail=code=>({ok:false,code});
const districtFlowSQL=`WITH h AS MATERIALIZED (
 SELECT version,json_extract(body,'$.format') fmt,json_type(body,'$.labour') labourType,
 json_extract(body,'$.labour') labour,json_type(body,'$.seeking') seekingType,json_extract(body,'$.seeking') seeking
 FROM society_world WHERE singleton=1
), epoch AS (SELECT request_id,world_ms FROM society_receipts WHERE actor=''
 AND command='initial-national-world' AND delta=0 AND
 ((request_id='national-initial-world.formal.v1' AND version=1) OR
 (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1),
 keys AS (SELECT value k,'$."'||value||'"' p FROM json_each(?1))
SELECT h.version,h.fmt,h.labourType,h.seekingType,e.request_id epochId,e.world_ms epochAt,
 k.k AS marketKey,json_type(h.labour,k.p) deltaType,json_extract(h.labour,k.p) rawDelta,
 json_type(h.seeking,?2) poolType,json_extract(h.seeking,?2) pool
FROM h LEFT JOIN epoch e ON 1=1 CROSS JOIN keys k ORDER BY k.k`;

export async function readDistrictOccupationFlow(db,{city,districtId,epochId,expectedVersion}={}){
 if(!epochs.includes(epochId)||!okNat(expectedVersion)||expectedVersion===0||!okNat(city)||
  typeof districtId!=='string'||districtId.length>128)return fail('invalid-scope');
 // Trust only packaged census metadata, not a caller-supplied "verified" plan.
 const rows=byCity[city]?.filter(r=>r.id===districtId);
 if(rows?.length!==12||rows.some((r,i)=>r.sector!==i||!okNat(r.key)||!okNat(r.population)||r.population!==rows[0].population)||
   new Set(rows.map(r=>r.key)).size!==12)return fail('unknown-district');
 let data;
 try{({results:data}=await db.prepare(districtFlowSQL)
  .bind(JSON.stringify(rows.map(r=>r.key)), '$."'+rows[0].id+'"').all())}catch{return fail('store-unavailable')}
 if(!Array.isArray(data)||data.length!==12)return fail('incomplete-snapshot');
 const h=data[0];
 if(h.fmt!==2||h.epochId!==epochId||!okNat(h.epochAt))return fail('epoch-unavailable');
 if(h.version!==expectedVersion)return fail('stale-world');
 if(h.labourType!=='object'||h.seekingType!=='object')return fail('shift-ledger-unavailable');
 // Both maps are sparse. After the shift has initialized the two ledgers,
 // absence of just this known key means zero; persisted NULL is corruption.
 if(h.poolType!==null&&(h.poolType!=='integer'||!okNat(h.pool)))return fail('invalid-seeking-pool');
 const seeking=h.poolType===null?0:h.pool,items=[];
 let baselineJobs=0,baselineEmployed=0,jobs=0,employed=0;
 for(let i=0;i<12;i++){
  const r=rows[i],v=data[i];
  if(v.marketKey!==r.key)return fail('market-identity-mismatch');
  let tuple=[0,0];
  if(v.deltaType!==null){
   if(v.deltaType!=='array'||typeof v.rawDelta!=='string')return fail('invalid-market-delta');
   try{tuple=JSON.parse(v.rawDelta)}catch{return fail('invalid-market-delta')}
   if(!Array.isArray(tuple)||tuple.length!==2||!tuple.every(n=>Number.isSafeInteger(n)))return fail('invalid-market-delta');
  }
  const current=scaleOf(r,{[r.key]:tuple});
  if(!okNat(current.units)||!okNat(current.slots)||!okNat(current.workers)||current.workers>current.slots)return fail('impossible-market-count');
  items.push({sector:r.sector,marketKey:r.key,baselineJobs:r.slots,baselineEmployed:r.workers,
   unitDelta:tuple[0],employmentDelta:tuple[1],modelUnits:current.units,modelJobs:current.slots,modelEmployed:current.workers});
  baselineJobs+=r.slots;baselineEmployed+=r.workers;jobs+=current.slots;employed+=current.workers;
 }
 const population=rows[0].population,residual=population-employed-seeking;
 // employmentTick releases into and draws from this very same district pool.
 // An unknown migration/accounting regime is not silently converted to a local transfer.
 if(!okNat(residual)||baselineEmployed!==employed+seeking)return fail('district-labor-not-conserved');
 return {ok:true,scope:'world63-saved-occupation-flow-v1',epochId,epochAt:h.epochAt,worldVersion:h.version,
  city,districtId,population,baseline:{jobs:baselineJobs,employed:baselineEmployed},sectors:items,
  savedSimulation:{jobs,employed,seeking,unclassified:residual},source:'district-census+society_world.labour/seeking',
  verifiedNamedWorkers:null,completePinnedCounts:false,demographics:{minor:null,retired:null,otherInactive:null},
  assignmentVerified:false,dispatchEligible:false};
}
