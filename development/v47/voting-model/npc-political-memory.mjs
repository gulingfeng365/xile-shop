// Pure server-side adapter. Only immutable and signed fictional-game ledger
// evidence is admitted. There is no browser, player profile, free-text or vote input.
export const NPC_MEMORY_VERSION='xile-npc-political-memory/1';
export const NPC_MEMORY_AXES=Object.freeze(['education','transport','health','tax','green','privacy']);
export const NPC_MEMORY_CAP_BP=1200;
const LEDGER='xile-fictional-history-ledger', WORLD='xile-fictional', SOURCE='synthetic-game-ledger';
const DAY=86400000, AGE=365, MAX=8192, MAX_MS=253402271999999;
const ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/, CID=/^PN[0-9]{9}$/;
const HASH=/^[a-f0-9]{64}$/, SIG=/^[a-f0-9]{128}$/;
const te=new TextEncoder();
const hex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const bytes=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const encode=x=>te.encode(JSON.stringify(x));
const hash=async x=>hex(await crypto.subtle.digest('SHA-256',encode(x)));
const match=(v,r)=>typeof v==='string'&&r.test(v);
const int=(v,a=0,b=MAX_MS)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const check=(v,c)=>{if(!v)throw new Error('npc-political-memory:'+c);};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const canon=(type,x)=>[NPC_MEMORY_VERSION,type,...x];

// Tuple: policy axis, fixed orientation of observed change to that axis,
// max individual response (basis points). Values are normalized verified
// changes in simulated outcomes, not party ratings or voter messages. More
// household tax burden reduces support for tax increases; observed pollution
// and private record exposure increase demand for the corresponding protections.
const EFFECTS=Object.freeze({
 'school-access':['education',1,250],
 'transit-reliability':['transport',1,275],
 'clinic-access':['health',1,300],
 'household-tax-burden':['tax',-1,200],
 'pollution-exposure':['green',1,275],
 'private-record-exposure':['privacy',1,300],
});
const toEvent=e=>[e.seq,e.id,e.causeId,e.kind,e.scope,e.target,e.occurredWorldMs,e.observedWorldMs,
 e.recordedWorldMs,e.clockRevision,e.changePermille,e.evidenceDigest,e.source,e.status];
function targetOk(scope,target){
 return (scope==='public'&&target===null)||(scope==='district'&&int(target,0,65535))||
   (scope==='personal'&&match(target,CID));
}
function normalized(manifest){
 const fields=['format','world','ledgerId','generation','previousRoot','cutoffWorldMs','clockRevision','events'];
 check(exact(manifest,fields)&&manifest.format===NPC_MEMORY_VERSION&&manifest.world===WORLD
  &&manifest.ledgerId===LEDGER&&int(manifest.generation,1,2147483647)
  &&(manifest.generation===1?manifest.previousRoot===null:match(manifest.previousRoot,HASH))
  &&int(manifest.cutoffWorldMs)&&int(manifest.clockRevision,1,2147483647)
  &&Array.isArray(manifest.events)&&manifest.events.length<=MAX,'invalid-fictional-ledger-manifest');
 const ids=new Set(), seen=new Set(), events=[];
 let previousTime=0;
 for(const [i,e] of manifest.events.entries()){
  const es=['seq','id','causeId','kind','scope','target','occurredWorldMs','observedWorldMs',
   'recordedWorldMs','clockRevision','changePermille','evidenceDigest','source','status'];
  check(exact(e,es)&&e.seq===i+1&&match(e.id,ID)&&!ids.has(e.id)&&match(e.causeId,ID)
   &&Object.hasOwn(EFFECTS,e.kind)&&targetOk(e.scope,e.target)&&int(e.occurredWorldMs)
   &&int(e.observedWorldMs,e.occurredWorldMs)&&int(e.recordedWorldMs,Math.max(previousTime,e.observedWorldMs),manifest.cutoffWorldMs)
   &&int(e.clockRevision,1,manifest.clockRevision)&&int(e.changePermille,-1000,1000)
   &&match(e.evidenceDigest,HASH)&&e.source===SOURCE&&e.status==='verified','invalid-or-unverified-game-event');
  const fingerprint=JSON.stringify([e.causeId,EFFECTS[e.kind][0],e.scope,e.target]);
  check(!seen.has(fingerprint),'duplicate-causal-exposure');
  ids.add(e.id);seen.add(fingerprint);events.push(Object.freeze({...e}));previousTime=e.recordedWorldMs;
 }
 return Object.freeze({...manifest,events:Object.freeze(events)});
}
const streamRoot=events=>hash(canon('stream',[LEDGER,events.map(toEvent)]));
function pinBytes(p){
 check(exact(p,['ledgerId','generation','cutoffWorldMs','clockRevision','previousRoot','streamRoot','keyId'])
  &&p.ledgerId===LEDGER&&int(p.generation,1,2147483647)&&int(p.cutoffWorldMs)&&int(p.clockRevision,1,2147483647)
  &&(p.generation===1?p.previousRoot===null:match(p.previousRoot,HASH))&&match(p.streamRoot,HASH)&&match(p.keyId,ID),
  'invalid-memory-pin');
 return encode(canon('sealed-snapshot',[WORLD,p.ledgerId,p.generation,p.cutoffWorldMs,p.clockRevision,p.previousRoot,p.streamRoot,p.keyId]));
}
// Signing payload helpers are intentionally separate from the verification
// adapter. No private key or signer is accepted by prepareNpcPoliticalMemory.
export async function npcMemorySnapshotPin(manifest,keyId){
 const m=normalized(manifest);
 const out={ledgerId:m.ledgerId,generation:m.generation,cutoffWorldMs:m.cutoffWorldMs,
  clockRevision:m.clockRevision,previousRoot:m.previousRoot,streamRoot:await streamRoot(m.events),keyId};
 pinBytes(out);
 return Object.freeze({...out,root:hex(await crypto.subtle.digest('SHA-256',pinBytes(out)))});
}
export function npcMemoryApprovalBytes(pin){
 const {root,...p}=pin??{};
 check(match(root,HASH),'missing-memory-root');
 return pinBytes(p);
}
function estimate(e,worldMs) {
 const [axis,orientation,max]=EFFECTS[e.kind];
 const days=Math.floor((worldMs-e.recordedWorldMs)/DAY);
 const base=Math.trunc(e.changePermille*max/1000)*orientation;
 const delta=Math.trunc(base*(AGE-days)/AGE)||0;
 return [axis,delta,e.causeId];
}
const sumVector=()=>Object.fromEntries(NPC_MEMORY_AXES.map(axis=>[axis,0]));
const clamped=x=>Object.freeze(Object.fromEntries(NPC_MEMORY_AXES.map(axis=>[axis,Math.max(-NPC_MEMORY_CAP_BP,Math.min(NPC_MEMORY_CAP_BP,x[axis]))||0])));
const lower=(a,v)=>{
 let i=0,j=a.length;
 while(i<j){const mid=(i+j)>>>1;if(a[mid].recordedWorldMs<v)i=mid+1;else j=mid;}
 return i;
};
const FENCES=new WeakSet();
export async function prepareNpcPoliticalMemory({manifest,signature,publicKey,pin,previousFence}={}){
 const m=normalized(manifest);
 check(match(signature,SIG)&&match(publicKey,HASH)&&match(pin?.keyId,ID),'trusted-memory-signature-required');
 const actual=await npcMemorySnapshotPin(m,pin.keyId);
 check(exact(pin,Object.keys(actual))&&Object.keys(actual).every(k=>actual[k]===pin[k]),'memory-pinned-sealing-mismatch');
 const key=await crypto.subtle.importKey('raw',bytes(publicKey),'Ed25519',false,['verify']);
 check(await crypto.subtle.verify('Ed25519',key,bytes(signature),npcMemoryApprovalBytes(actual)),'unverified-memory-signature');

 // A fresh object restored from persistence is not itself a verified fence:
 // start by authenticating its exact pinned checkpoint, then advance from it.
 // The eventual ledger writer must persist its latest verified pin via CAS.
 if(previousFence!==undefined){
  const f=previousFence;
  check(FENCES.has(f),'unverified-previous-memory-fence');
  const identical=f.root===actual.root&&f.generation===m.generation;
  if(!identical){
   check(m.generation===f.generation+1&&m.previousRoot===f.root&&m.cutoffWorldMs>=f.cutoffWorldMs
    &&m.clockRevision>=f.clockRevision&&m.events.length>=f.eventCount,
    'stale-forked-or-rolled-back-memory');
   check(await streamRoot(m.events.slice(0,f.eventCount))===f.streamRoot
    &&m.events.slice(f.eventCount).every(e=>e.recordedWorldMs>f.cutoffWorldMs),'rewritten-memory-prefix');
  }
 }
 const fence=Object.freeze({...actual,eventCount:m.events.length});
 FENCES.add(fence);
 const global=[], districts=new Map(), personal=new Map();
 for(const e of m.events){
  if(e.scope==='public'){global.push(e);continue;}
  const map=e.scope==='district'?districts:personal;
  const bucket=map.get(e.target);
  if(bucket)bucket.push(e);else map.set(e.target,[e]);
 }
 function at(moment){
  check(exact(moment,['worldMs','clockRevision'])&&int(moment.worldMs,0,m.cutoffWorldMs)
   &&moment.clockRevision===m.clockRevision,'unsealed-political-memory-clock');
  const world=moment.worldMs, since=Math.max(0,world-AGE*DAY+1);
  const cachedDistricts=new Map();
  function visible(list){
   const map=new Map();
   if(!list)return map;
   for(let i=lower(list,since);i<list.length&&list[i].recordedWorldMs<=world;i++){
    const [axis,delta,cause]=estimate(list[i],world);
    map.set(axis+':'+cause,[axis,delta]);
   }
   return map;
  }
  const shared=visible(global), sharedRaw=sumVector();
  for(const [axis,delta] of shared.values())sharedRaw[axis]+=delta;
  function overlay(raw,map,under){
   for(const [cause,[axis,delta]] of map)raw[axis]+=delta-(under(cause)?.[1]??0);
  }
  return person=>{
   check(exact(person,['cid','district'])&&match(person.cid,CID)&&int(person.district,0,65535),'synthetic-npc-context-required');
   // Fixed precedence deduplicates an exposure seen by multiple channels:
   // personally experienced > NPC's own district > public game records.
   let d=cachedDistricts.get(person.district);
   if(!d){
    const map=visible(districts.get(person.district)),raw={...sharedRaw};
    overlay(raw,map,k=>shared.get(k));
    d={map,raw,result:clamped(raw)};
    cachedDistricts.set(person.district,d);
   }
   const p=visible(personal.get(person.cid));
   if(!p.size)return d.result;
   const out={...d.raw};
   overlay(out,p,k=>d.map.get(k)??shared.get(k));
   return clamped(out);
  };
 }
 let last=null,calculate=null;
 return Object.freeze({fence,at,preferenceDeltas(person,moment){
  if(!last||last.worldMs!==moment?.worldMs||last.clockRevision!==moment?.clockRevision||!exact(moment,['worldMs','clockRevision'])){
   calculate=at(moment);last=Object.freeze({...moment});
  }
  return calculate(person);
 }});
}
