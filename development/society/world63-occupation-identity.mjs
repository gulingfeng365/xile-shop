// Server-only read adapter. Reads the normalized formal-world snapshot and two
// existing PKs; never queries users/people, decodes a full save or writes. A
// record is proof of persistence, not proof of district, shift or employment.
import {resident,jobAt} from '../../site/city2d-jobs.js';
import {populationGroup} from './world63-occupation-roster.mjs';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const positive=n=>nat(n)&&n>0;
const str=s=>typeof s==='string'&&s.length>0&&s.length<=128&&s.trim()===s;
const epochIds=['national-initial-world.formal.v1','national-initial-world.formal.v2'];
const fail=code=>({ok:false,code});
const scope='world63-occupation-identity-v1';
// No third-party identifier or request body is interpolated into this statement.
// Read the latest valid epoch even when a caller still expects the earlier one.
const identitySQL=`WITH epoch AS (
  SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
   AND ((version=1 AND request_id='national-initial-world.formal.v1') OR (version=2 AND request_id='national-initial-world.formal.v2'))
  ORDER BY version DESC LIMIT 1)
SELECT h.version,json_extract(h.body,'$.format') AS format,e.request_id AS epochId,e.world_ms AS epochAt,
 n.entity_id AS npcKey,n.revision AS npcRevision,json_type(n.body) AS npcType,
 json_extract(n.body,'$.cid') AS cid,json_extract(n.body,'$.generation') AS generation,
 json_extract(n.body,'$.districtId') AS districtId,
 json_extract(n.body,'$.deceased') AS deceased,json_extract(n.body,'$.lifeStatus') AS lifeStatus,
 json_extract(n.body,'$.incident.stage') AS incidentStage,
 f.entity_id AS firmKey,f.revision AS firmRevision,json_type(f.body) AS firmType,
 json_extract(f.body,'$.city') AS city,json_extract(f.body,'$.sector') AS sector,
 json_extract(f.body,'$.open') AS employerOpen,json_extract(f.body,'$.sealed') AS sealed
FROM society_world h LEFT JOIN epoch e ON 1=1
LEFT JOIN society_entities n ON n.kind='npcs' AND n.entity_id=?1
LEFT JOIN society_entities f ON f.kind='firms' AND f.entity_id=?2 WHERE h.singleton=1`;
export async function readOccupationIdentity(db,{epochId,expectedVersion,index}={}){
 if(!epochIds.includes(epochId)||!positive(expectedVersion)||!nat(index)||index>=3780)return fail('invalid-scope');
 const firm=Math.floor(index/5),role=index%5;let r;
 try{r=await db.prepare(identitySQL).bind(String(index),String(firm)).first()}catch{return fail('store-unavailable')}
 if(!r||r.format!==2||!nat(r.epochAt)||r.epochId!==epochId)return fail('epoch-unavailable');
 if(r.version!==expectedVersion)return fail('stale-world');
 if(r.npcKey!==String(index)||r.npcType!=='object'||!nat(r.npcRevision)||r.npcRevision>r.version)return fail('npc-unverified');
 if(r.firmKey!==String(firm)||r.firmType!=='object'||!nat(r.firmRevision)||r.firmRevision>r.version||
    r.city!==Math.floor(firm/12)||r.sector!==firm%12)return fail('employer-unverified');
 if(r.deceased===1||r.lifeStatus==='deceased'||r.incidentStage==='dead')return fail('npc-unavailable');
 const identity=resident(firm,role),job=jobAt({sector:r.sector},role);
 if(!identity||identity.id!=='civic-'+index||!str(identity.name)||!str(job?.title))return fail('catalog-mismatch');
 const cid=str(r.cid)?r.cid:null,generation=positive(r.generation)?r.generation:null;
 const districtId=str(r.districtId)?r.districtId:null;
 const blocked=[];if(!cid)blocked.push('cid-unverified');if(!generation)blocked.push('generation-unverified');if(!districtId)blocked.push('residence-unverified');
 // The fixed-office catalog describes the role, not an individual's current
 // qualifications, shift or dispatch eligibility. None of those is implied.
 return {ok:true,scope,evidence:'persisted-fixed-roster',epochId,epochAt:r.epochAt,worldVersion:r.version,
  index,id:identity.id,cid,generation,revision:r.npcRevision,displayName:identity.name,nameSource:'existing-occupation-catalog',
  city:r.city,citySource:'workplace',districtId,sector:r.sector,firmId:firm,firmRevision:r.firmRevision,
  roleKey:'base:'+role,roleTitle:job.title,employerOpen:r.employerOpen===1&&r.sealed===0,
  blocked,assignmentVerified:false,formalPresence:false,dispatchEligible:false};
}
// District counts are an envelope from #431, NOT people from a database.
// The coverage is a bounded set of explicitly requested fixed workers, NOT a
// nationwide registration total. Never allocate the same named member as an
// extra resident atop the model. Missing home/age/labor stays unclassified.
export async function readDistrictPopulation(db,{epochId,expectedVersion,city,districtId,indices=[]}={},plan){
 if(!plan||plan.formal!==false||!nat(city)||!str(districtId)||!Array.isArray(indices)||indices.length>60||
   indices.some(i=>!nat(i)||i>=3780)||!epochIds.includes(epochId)||!positive(expectedVersion))return fail('invalid-scope');
 const group=populationGroup(plan,city,districtId);
 if(!group)return fail('unknown-district');
 const unique=[...new Set(indices)],inDistrict=[],unlocated=[],elsewhere=[];
 const cids=new Set();
 for(const index of unique){
  const r=await readOccupationIdentity(db,{epochId,expectedVersion,index});
  if(!r.ok)return r;
  if(r.cid&&cids.has(r.cid))return fail('duplicate-character');
  if(r.cid)cids.add(r.cid);
  if(!r.districtId||!r.cid||!r.generation)unlocated.push(index);
  else if(r.districtId===districtId)inDistrict.push(index);else elsewhere.push(index);
 }
 if(inDistrict.length>group.population)return fail('population-overflow');
 return {ok:true,scope,epochId,worldVersion:expectedVersion,city,districtId,
  model:{population:group.population,counts:group.counts,jobs:group.jobs,formal:false},
  coverage:{requested:indices.length,unique:unique.length,inDistrict:inDistrict.length,unlocated:unlocated.length,
    elsewhere:elsewhere.length,complete:false},addedPopulation:0,registeredEmployment:null};
}
