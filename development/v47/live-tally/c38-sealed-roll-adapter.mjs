// Private adapter for a new official contest; never routes or opens a contest.
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {npcV2ProfileDocumentHash} from './npc-v2-frozen-profile-source.mjs';
const HASH=/^[a-f0-9]{64}$/,ID=/^[A-Za-z0-9_-]{1,64}$/,PART=50000;
const n=(x,l,h)=>Number.isSafeInteger(x)&&x>=l&&x<=h;
const is=(r,x)=>typeof x==='string'&&r.test(x);
const need=(ok,msg)=>{if(!ok)throw Error('c38-sealed-roll:'+msg);};
const fmt='xile-c38-approved-roll-package/1';
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
async function validated(p){
 need(exact(p,['format','id','registry','commitment','snapshotRoot','identityRoot','authorityPin','fence','parts'])&&p.format===fmt&&is(ID,p.id)
  &&[p.registry,p.commitment,p.snapshotRoot,p.identityRoot,p.authorityPin].every(x=>is(HASH,x))&&p.fence?.contestId===p.id
  &&exact(p.fence,['rule','contestId','cutoffWorldMs','clockRevision','eventHighWater','birthHighWater','censusManifest','censusAdapter','population','districts','basisDigest'])
  &&is(HASH,p.fence?.basisDigest)&&await c38EligibilityBasisDigest(p.fence)===p.fence.basisDigest
  &&Array.isArray(p.parts)&&p.parts.length===Math.ceil(p.fence.population/PART),'invalid-approved-package');
 let total=0;
 const roots=new Set();
 const parts=p.parts.map((entry,part)=>{
  const first=part*PART+1,count=Math.min(PART,p.fence.population-first+1);
  need(exact(entry,['part','first','count','registered','rollRoot'])&&entry.part===part&&entry.first===first
   &&entry.count===count&&n(entry.registered,0,count)&&is(HASH,entry.rollRoot)&&!roots.has(entry.rollRoot),'invalid-frozen-part');
  roots.add(entry.rollRoot);total+=entry.registered;
  return Object.freeze({part,first,count,registered:entry.registered,rollRoot:entry.rollRoot});
 });
 return Object.freeze({...p,fence:Object.freeze({...p.fence,districts:Object.freeze([...p.fence.districts])}),parts:Object.freeze(parts),registered:total});
}
export async function encodeC38RollPackage({id,registry,commitment,snapshotRoot,identityRoot,authorityPin,fence,parts}){
 const p=await validated({format:fmt,id,registry,commitment,snapshotRoot,identityRoot,authorityPin,fence,parts});
 const stable={format:p.format,id:p.id,registry:p.registry,commitment:p.commitment,snapshotRoot:p.snapshotRoot,identityRoot:p.identityRoot,authorityPin:p.authorityPin,fence:p.fence,parts:p.parts};
 const text=JSON.stringify(stable);
 return Object.freeze({text,manifest:await npcV2ProfileDocumentHash(text),registered:p.registered,
   plan:Object.freeze(p.parts.map(({first,count,registered})=>Object.freeze({first,count,registered})))});
}
export function newSealedC38RollAdapter({db,readPrivatePackage,eligibility}={}){
 need(typeof db?.prepare==='function'&&typeof readPrivatePackage==='function'&&typeof eligibility?.readPart==='function','unconfigured');
 const cache=new Map();
 async function packageFor(hash){
  if(cache.has(hash))return cache.get(hash);
  const text=await readPrivatePackage(hash);
  need(typeof text==='string'&&text.length<=524288&&await npcV2ProfileDocumentHash(text)===hash,'wrong-package-hash');
  const p=await validated(JSON.parse(text));
  if(cache.size===2)cache.delete(cache.keys().next().value);
  cache.set(hash,p);
  return p;
 }
 return async function readFrozenRoll(keys){
  need(exact(keys,['id','manifest','commitment','part','first','count','registered','snapshotWorldMs','snapshotRoot','identityRoot','authorityPin',...(keys?.snapshotClockRevision===undefined?[]:['snapshotClockRevision'])])
   &&is(ID,keys.id)&&is(HASH,keys.manifest)&&is(HASH,keys.commitment)&&n(keys.part,0,1999),'bad-part-request');
  const k=Object.freeze({...keys});
  const store=typeof db.withSession==='function'?db.withSession('first-primary'):db;
  const row=await store.prepare(`SELECT a.registry,a.commitment,a.clock_revision,a.world_at_anchor,
      a.npc_manifest,a.npc_plan_json,a.npc_registered,a.political_population,b.frozen_at_game_ms
    FROM xile_ref_publication_approval a
    JOIN xile_ref_publication_seal s USING(election_id)
    JOIN xile_ref_basis b USING(election_id)
    JOIN xile_new_referendum e ON e.id=a.election_id
    LEFT JOIN xile_ref_publication_revoked r USING(election_id)
    WHERE a.election_id=? AND r.election_id IS NULL AND e.rule='xile-next-referendum-equal-v1'
      AND a.plan_digest=s.plan_digest AND a.clock_revision=s.clock_revision
      AND b.npc_manifest=a.npc_manifest AND b.npc_plan_json=a.npc_plan_json
      AND b.political_population=a.political_population AND e.commitment=a.commitment AND e.registry=a.registry
      AND a.npc_registered=e.npc_roll AND e.closed_by_ms>=e.end_ms`).bind(k.id).first();
  need(row?.npc_manifest===k.manifest&&row.commitment===k.commitment,'unsealed-or-revoked-roll');
  const p=await packageFor(k.manifest),part=p.parts[k.part];
  need(p.id===k.id&&p.registry===row.registry&&p.commitment===k.commitment&&p.fence.population===row.political_population
   &&p.registered===row.npc_registered&&p.fence.cutoffWorldMs===k.snapshotWorldMs
   &&n(k.snapshotWorldMs,row.world_at_anchor,row.frozen_at_game_ms)
   &&['snapshotRoot','identityRoot','authorityPin'].every(f=>p[f]===k[f])
   &&(k.snapshotClockRevision===undefined||p.fence.clockRevision===k.snapshotClockRevision)
   &&[String(p.fence.clockRevision),'world:'+p.fence.clockRevision].includes(row.clock_revision)&&JSON.stringify(p.parts.map(({first,count,registered})=>({first,count,registered})))===row.npc_plan_json
   &&part&&['part','first','count','registered'].every(f=>part[f]===k[f]),'basis-or-plan-diverged');
  const actual=await eligibility.readPart({fence:p.fence,expectedBasis:p.fence.basisDigest,part:k.part,commitment:k.commitment});
  need(['part','first','count','registered','rollRoot'].every(f=>actual[f]===part[f])&&actual.basisDigest===p.fence.basisDigest,'world-projection-drift');
  return Object.freeze({...k,verified:true,rollRoot:part.rollRoot});
 };
}
