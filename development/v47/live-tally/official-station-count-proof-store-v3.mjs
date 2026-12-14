// Independent authenticated proof persistence. Existing v1/v2 rows are never
// consulted. This code reconstructs no votes; its provider must verify already
// received, sealed ballots independently against the frozen V3 membership.
import {MAP_VERSION_V3} from './official-national-station-v3.mjs';
import {packVerifiedVersionedStationProof,unpackAuthenticatedVersionedStationProof} from './official-station-version-dispatch.mjs';

const ID=/^c38-ref-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,H=/^[a-f0-9]{64}$/;
const F=Object.freeze,enc=new TextEncoder(),scope='xile-v3-official-station-count-proof/1';
const is=(x,r)=>typeof x==='string'&&r.test(x);
const n=(x,a,b)=>Number.isSafeInteger(x)&&a<=x&&x<=b;
const need=(pass,e)=>{if(!pass)throw Error('station-v3-count-proof:'+e);};
const bytes=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
const wire=(p,q)=>enc.encode(JSON.stringify([scope,p.id,p.planRoot,p.partitionRoot,p.closureSealRoot,p.closedAtUtcMs,q]));
const equal=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
export function createPrivateV3CountProofStore(db){
 need(typeof db?.prepare==='function','private-primary-binding');
 const q=(s,...a)=>(typeof db.withSession==='function'?db.withSession('first-primary'):db).prepare(s).bind(...a);
 function key(id,planRoot,closureRoot){
  need(is(id,ID)&&is(planRoot,H)&&is(closureRoot,H),'proof-key');return [id,planRoot,closureRoot];
 }
 const cols='part,plan_root,closure_root,payload,mac';
 return F({
  async get(id,planRoot,closureRoot,part){
   const k=key(id,planRoot,closureRoot);need(n(part,0,1999),'proof-part');
   return await q(`SELECT ${cols} FROM xile_ref_station_v3_count_proof WHERE election_id=? AND plan_root=? AND closure_root=? AND part=?`,...k,part).first()??null;
  },
  async list(id,planRoot,closureRoot,after){
   const k=key(id,planRoot,closureRoot);need(n(after,-1,1999),'proof-page');
   const a=await q(`SELECT ${cols} FROM xile_ref_station_v3_count_proof WHERE election_id=? AND plan_root=? AND closure_root=? AND part>? ORDER BY part LIMIT 16`,...k,after).all();
   need(a?.success===true&&Array.isArray(a.results)&&a.results.length<=16,'proof-read');return a.results;
  },
  async put({id,part,planRoot,closureRoot,payload,mac}={}){
   const k=key(id,planRoot,closureRoot);
   need(n(part,0,1999)&&typeof payload==='string'&&enc.encode(payload).length<=32768&&is(mac,H),'proof-shape');
   const a=await q(`INSERT INTO xile_ref_station_v3_count_proof(election_id,plan_root,closure_root,part,payload,mac) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING`,
    ...k,part,payload,mac).run();
   const r=await q(`SELECT payload,mac FROM xile_ref_station_v3_count_proof WHERE election_id=? AND plan_root=? AND closure_root=? AND part=?`,...k,part).first();
   need(a?.success===true&&r?.payload===payload&&r.mac===mac,'proof-store-conflict');
  },
 });
}

export function createV3CountProofRepository({readClosedV3PartitionPlan,refreshClosedPhase,readIndependentlyVerifiedContribution,store,checkpointKey}={}){
 need([readClosedV3PartitionPlan,refreshClosedPhase,readIndependentlyVerifiedContribution,store?.get,store?.list,store?.put].every(x=>typeof x==='function')&&
  checkpointKey?.algorithm?.name==='HMAC'&&checkpointKey.algorithm.hash?.name==='SHA-256'&&
  checkpointKey.usages?.includes('sign')&&checkpointKey.usages.includes('verify'),'private-proof-bindings');
 async function checked(input){
  const p=await readClosedV3PartitionPlan(input);
  need(p?.verified===true&&p.clock==='wall-utc'&&p.mappingVersion===MAP_VERSION_V3&&is(p.closureSealRoot,H)&&
   equal(p,input,['id','registry','commitment','planRoot','closedAtUtcMs'])&&Array.isArray(p.parts)&&p.parts.length===p.partCount+1,'closed-v3-proof-source');
  return p;
 }
 function verifyPlacement(proof,p,part){
  const expected=p.parts[part+1];
  need(expected?.source==='political-npc'&&expected.part===part&&proof?.verified===true&&proof.id===p.id&&proof.source==='political-npc'&&
   proof.part===part&&proof.closedAt===p.closedAtUtcMs&&equal(proof,p,['registry','commitment','planRoot','partitionRoot'])&&
   proof.rollRoot===expected.rollRoot&&proof.memberRoot===expected.memberRoot&&proof.counts?.registered===expected.registered&&
   Array.isArray(proof.stations)&&proof.stations.length===expected.stations.length,'checkpoint-context');
  const slots=new Map(expected.stations.map(s=>[s.id,s.registered]));
  for(const s of proof.stations){
   need(slots.get(s.id)===s.counts?.registered&&slots.has(s.id),'frozen-station-membership');slots.delete(s.id);
  }
  need(slots.size===0,'missing-frozen-station');
 }
 async function restore(row,p,part){
  need(row?.part===part&&row.plan_root===p.planRoot&&row.closure_root===p.closureSealRoot&&typeof row.payload==='string'&&
   enc.encode(row.payload).length<=32768&&is(row.mac,H)&&await crypto.subtle.verify('HMAC',checkpointKey,bytes(row.mac),wire(p,row.payload)),
   'cached-proof-mac');
  const x=unpackAuthenticatedVersionedStationProof(row.payload,p);
  verifyPlacement(x,p,part);return x;
 }
 async function stillClosed(input,p){
  const q=await refreshClosedPhase(input);
  need(q?.verified===true&&q.clock==='wall-utc'&&q.mappingVersion===MAP_VERSION_V3&&
   equal(p,q,['id','registry','commitment','planRoot','partitionRoot','closedAtUtcMs','closureSealRoot']),'closed-phase-changed');
 }
 async function checkpoint(input,part){
  const p=await checked(input);need(n(part,0,p.partCount-1),'proof-part');
  const prior=await store.get(p.id,p.planRoot,p.closureSealRoot,part);
  if(prior){await restore(prior,p,part);await stillClosed(input,p);return F({part,replayed:true});}
  const contribution=await readIndependentlyVerifiedContribution(input,p,part);
  verifyPlacement(contribution,p,part);
  const payload=packVerifiedVersionedStationProof(contribution,p),mac=hex(await crypto.subtle.sign('HMAC',checkpointKey,wire(p,payload)));
  await stillClosed(input,p);
  await store.put({id:p.id,part,planRoot:p.planRoot,closureRoot:p.closureSealRoot,payload,mac});
  await stillClosed(input,p);return F({part,replayed:false});
 }
 async function* readVerifiedContributions(input){
  const p=await checked(input);let after=-1;
  while(after<p.partCount-1){
   const rows=await store.list(p.id,p.planRoot,p.closureSealRoot,after);
   need(Array.isArray(rows)&&rows.length<=16,'proof-page');
   if(!rows.length)return;
   for(const row of rows){
    need(n(row?.part,after+1,p.partCount-1),'out-of-range-proof');
    const x=await restore(row,p,row.part);await stillClosed(input,p);
    yield x;after=row.part;
   }
  }
 }
 return F({checkpoint,readVerifiedContributions});
}
