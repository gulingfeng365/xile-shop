// Dormant #1420 model-only partial-district proof checker. No network, RPC,
// archive access, actor selection, geometry, identities, writes, or activation.
// An original authorized owner may eventually supply verified same-read-cycle
// bytes; this module itself cannot authorize those reads or produce a scene.
export const PARTIAL_DISTRICT_SOURCE=Object.freeze({
 manifest:'14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd',
 epochId:'national-initial-world.formal.v2',epochAt:1802479753842,openingWorldMs:1805043030409,
 coordinatorSha:'a06d72aa10347840efccde7a6b7e2ae1fa28f4f4d9026072257062397532ad24',
 sealerSha:'eea4d5f43bc8d4561af9a92dd53fd479d214d5ce60330e45056147c27f9d5864',
 prefix:'current-phase-v3/14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd/wide-v1/',
 maxAgeWorldMs:300000,enabled:false
});
const P=PARTIAL_DISTRICT_SOURCE,enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const N=(n,min=0)=>Number.isSafeInteger(n)&&n>=min,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),
 D=x=>typeof x==='string'&&/^YD-[A-Z0-9-]{3,40}$/.test(x),O=x=>x&&typeof x==='object'&&!Array.isArray(x),
 same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=a=>a.reduce((x,y)=>x+y,0);
const demand=x=>{if(!x)throw Error('invalid terminal district evidence')};
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function copy(b,max){demand(b instanceof Uint8Array&&N(b.length,1)&&b.length<=max);return new Uint8Array(b)}
const parse=b=>JSON.parse(dec.decode(b));
const countOK=(a,p)=>N(p,1)&&Array.isArray(a)&&a.length===12&&a.every(x=>N(x)&&x<=p)&&sum(a)===p;
const laneOK=(a,p)=>Array.isArray(a)&&a.length===Math.ceil(p/65536)&&a.every((r,i)=>Array.isArray(r)&&r.length===4&&r[0]===i*65536&&r[1]===Math.min(65536,p-r[0])&&N(r[2],1)&&H(r[3]))&&new Set(a.map(r=>r[3])).size===a.length;
const equalBytes=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const fields=['epochId','epochAt','worldVersion','topologyRevision','district','mapDigest'];
function scopeOK(s,c,target){
 return O(s)&&s.epochId===P.epochId&&s.epochAt===P.epochAt&&N(s.worldVersion,1)&&N(s.topologyRevision)&&D(s.district)&&H(s.mapDigest)&&
 N(s.worldMs,P.openingWorldMs)&&target<=s.worldMs&&s.worldMs-target<P.maxAgeWorldMs&&
 O(c)&&c.ok===true&&c.source==='authoritative-anonymous-model-elapsed-v1'&&c.paused===false&&c.epochAt===P.epochAt&&N(c.elapsedWorldMs)&&[1.5,50].includes(c.rate)&&
 N(c.epochAt+c.elapsedWorldMs,P.openingWorldMs)&&target<=c.epochAt+c.elapsedWorldMs&&c.epochAt+c.elapsedWorldMs-target<P.maxAgeWorldMs;
}
const nationalHeadOK=h=>O(h)&&h.kind==='anonymous-current-national-head-v3'&&h.manifestHash===P.manifest&&N(h.target,P.openingWorldMs+1)&&N(h.sequence,1)&&H(h.digest)&&h.modelOnly===true;
const receiptOK=(r,d,p,t)=>O(r)&&r.district===d&&r.target===t&&H(r.digest)&&r.population===p&&countOK(r.counts,p)&&r.modelOnly===true;
// Verification output is deliberately not a scene or an authorization.
// A future owner must independently bind trusted exact source/read capabilities,
// actual current role/viewport/map and materialized exclusion. A caller cannot
// submit these bytes via a browser or turn this checksum into permission.
export async function verifyTerminalDistrictEvidence(e){
 try{
  demand(O(e)&&e.coordinatorSha===P.coordinatorSha&&e.sealerSha===P.sealerSha&&Array.isArray(e.roster)&&e.roster.length===296);
  const roster=e.roster.map(r=>({district:r?.district,population:r?.population}));
  demand(roster.every(r=>D(r.district)&&N(r.population,1))&&new Set(roster.map(r=>r.district)).size===296&&sum(roster.map(r=>r.population))===25000000);
  const pop=new Map(roster.map(r=>[r.district,r.population]));
  // Snapshot every caller input before the first async digest, not after.
  const scopeA={...e.scopeBefore},scopeB={...e.scopeAfter},clockA={...e.clockBefore},clockB={...e.clockAfter};
  const runA=copy(e.runBefore,262144),runB=copy(e.runAfter,262144),headA=copy(e.headBefore,65536),headB=copy(e.headAfter,65536),
    parent=copy(e.previousNationalSeal,1048576),district=copy(e.districtSeal,131072);
  demand(equalBytes(runA,runB)&&equalBytes(headA,headB));
  const r=parse(runA),h=parse(headA),n=parse(parent),d=parse(district);
  demand(nationalHeadOK(h)&&O(r)&&r.kind==='anonymous-current-run-v1'&&r.manifestHash===P.manifest&&r.status==='active'&&
   r.sequence===h.sequence&&r.lastThrough===h.target&&N(r.target,r.lastThrough+1)&&r.target-r.lastThrough<=14400000&&H(r.runId)&&O(r.done));
  demand(await hash(enc.encode(JSON.stringify([P.manifest,r.sequence,r.lastThrough,r.target])))===r.runId);
  demand(scopeOK(scopeA,clockA,r.target)&&scopeOK(scopeB,clockB,r.target)&&fields.every(k=>scopeA[k]===scopeB[k])&&
   scopeB.worldMs>=scopeA.worldMs&&clockB.elapsedWorldMs>=clockA.elapsedWorldMs&&clockA.rate===clockB.rate&&pop.has(scopeA.district));
  demand(await hash(parent)===h.digest&&O(n)&&n.kind==='anonymous-current-national-seal-v3'&&n.manifestHash===P.manifest&&
   n.target===h.target&&n.sequence===h.sequence&&n.population===25000000&&countOK(n.counts,n.population)&&
   n.modelOnly===true&&n.formalWrites===0&&n.financialEvents===0&&H(n.parent)&&n.parent!==h.digest&&
   (n.sequence===1?n.parent===P.manifest:n.parent!==P.manifest)&&Array.isArray(n.districts)&&n.districts.length===296&&
   n.districts.every(row=>Array.isArray(row)&&row.length===2&&pop.has(row[0])&&H(row[1]))&&new Set(n.districts.map(row=>row[0])).size===296);
  const done=Object.entries(r.done);demand(done.length>0&&done.length<=296&&done.every(([id,v])=>pop.has(id)&&receiptOK(v,id,pop.get(id),r.target)));
  demand(Object.hasOwn(r.done,scopeA.district));
  const rec=r.done[scopeA.district],p=pop.get(scopeA.district);
  demand(await hash(district)===rec.digest&&O(d)&&d.kind==='anonymous-current-district-seal-v3'&&
   d.manifestHash===P.manifest&&d.district===scopeA.district&&d.target===r.target&&d.population===p&&
   d.modelOnly===true&&d.formalWrites===0&&d.financialEvents===0&&countOK(d.counts,p)&&same(d.counts,rec.counts)&&laneOK(d.lanes,p));
  // All lane tuples are the actual immutable receipt roster, NOT a substitute
  // for exact stored-frame bytes/digest/metadata and the original descriptor +
  // sealed phase window verifier on each selected lane. No per-person payload.
  return Object.freeze({kind:'partial-district-terminal-evidence-v1',district:d.district,target:d.target,districtDigest:rec.digest,
   priorNationalDigest:h.digest,priorNationalSequence:h.sequence,runId:r.runId,
   lanes:Object.freeze(d.lanes.map(v=>Object.freeze(v.slice()))),modelOnly:true,formalPresence:false,
   formalWrites:0,financialEvents:0,nationalSealed:false,scopeAuthorized:false,routeVerified:false,mayRender:false,enabled:false});
 }catch{return null}
}
// Deliberately no active adapter. Neither verified checksums nor compiled
// source pins authenticate the reader/caller. No route/owner contract mounted.
export function createTerminalDistrictProjection(){return null}
