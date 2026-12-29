// Candidate private model host, dormant unless exact storage seal + scope.
import {fingerprint,currentPhaseAuthority,createCurrentPhaseOwner} from './current-phase-owner.mjs';
import {createCurrentPhasePlanCache} from './current-phase-plan-cache.mjs';
import {createCurrentPhaseSealer} from './current-phase-seal.mjs';
import {verifyCurrentOpening} from './current-phase-opening-adapter.mjs';
export const currentPhaseHostAuthority=Symbol('private current-model host');
export const pin=Object.freeze({prefix:'current-opening/v6590/4b8ec7471a44e92c4c6f91190741bf0742082e4bddd9fa7b0aee98f045aae831/',manifestHash:'14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd',closureHash:'0e23f5cd78e64744f28455a34177fe66b1cef8e58516b9cd97fad6e4dc9f7aeb',sourceRoot:'a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',sourceKernel:'163849c9ec42f9432bee7b2a3bc369534042f2f59d55a0e83743c4453eb02f2e',plannerHash:'4b8ec7471a44e92c4c6f91190741bf0742082e4bddd9fa7b0aee98f045aae831',anchor:Object.freeze(['national-initial-world.formal.v2',1802479753842,6590,1805043030409])});
const dec=new TextDecoder('utf-8',{fatal:true}),enc=new TextEncoder();
const check=(v,m)=>{if(!v)throw Error(m)};
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const N=x=>Number.isSafeInteger(x)&&x>=0;
const D=x=>typeof x==='string'&&/^YD-[A-Z0-9-]{3,40}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const parse=b=>JSON.parse(dec.decode(b));
const digest=x=>fingerprint(enc.encode(JSON.stringify(x)));
async function read(bucket,key,max,wanted){const r=await bucket.get(key);check(r&&N(r.size)&&r.size>0&&r.size<=max&&(wanted===undefined||wanted===r.size),'R2 source missing or bound');const b=new Uint8Array(await r.arrayBuffer());check(b.length===r.size,'R2 source truncated');return b}
export async function createSealedCurrentPhaseHost({input,opening,archive,enabled,readModelClock,roster,planCache=false},authority){
 check(authority===currentPhaseHostAuthority&&input!==opening&&input!==archive&&opening!==archive&&enabled?.()===true&&typeof readModelClock==='function','host authorization');
 const [manifestBytes,closureBytes,catalogueBytes]=await Promise.all([read(opening,pin.prefix+'manifest.json',100000),read(opening,pin.prefix+'storage-closure.json',200000),read(input,'national-life-inputs/'+pin.sourceRoot+'/catalogue.json',524288)]);
 const manifest=parse(manifestBytes),closure=parse(closureBytes),catalogue=parse(catalogueBytes);
 const {manifestHash,...mb}=manifest,{closureHash,...cb}=closure;
 check(manifestHash===pin.manifestHash&&await digest(mb)===manifestHash&&manifest.kind==='national-current-model-opening-manifest-v1'&&manifest.complete===true&&manifest.activationReady===false&&manifest.modelOnly===true&&manifest.formalWrites===0&&manifest.executedEvents===0&&manifest.priorHistoryReplayed===false&&manifest.actualAttendance===null&&manifest.actualWages===null&&manifest.actualAssets===null&&manifest.sourceRoot===pin.sourceRoot&&manifest.sourceKernel===pin.sourceKernel&&manifest.plannerHash===pin.plannerHash&&same(manifest.anchor,pin.anchor)&&manifest.day===30&&manifest.minute===961&&manifest.entries?.length===296,'manifest pin');
 check(closureHash===pin.closureHash&&await digest(cb)===closureHash&&closure.kind==='national-current-model-storage-closure-v1'&&closure.complete===true&&closure.plannerHash===pin.plannerHash&&closure.modelManifestHash===manifestHash&&closure.modelManifestKey===pin.prefix+'manifest.json'&&closure.verifiedLogicalObjects===296&&closure.verifiedPhysicalObjects===297&&closure.entries?.length===296,'closure pin');
 check(await fingerprint(catalogueBytes)===pin.sourceRoot&&catalogue.format==='national-life-source-v2'&&catalogue.kernelSha===pin.sourceKernel&&catalogue.policy==='c38-local-day-v17'&&catalogue.rows?.length===296,'catalogue pin');
 const rows=new Map(),physical=new Set(),closureMap=new Map(closure.entries.map(c=>[c.district,c]));check(closureMap.size===296,'closure unique district');let population=0,households=0,ordinal=1;
 for(let i=0;i<296;i++){
  const r=catalogue.rows[i],e=manifest.entries[i],c=closureMap.get(r.district);
  check(D(r.district)&&!rows.has(r.district)&&r.district===e.district&&r.district===c?.district&&r.population===e.people&&r.households===e.households&&r.ordinalFirst===ordinal&&r.ordinalLast===ordinal+r.population-1&&H(r.digest)&&H(e.sha)&&c.sha===e.sha&&c.bytes===e.bytes&&[1,2].includes(c.parts?.length),'district control');
  let bytes=0;for(const p of c.parts){check(H(p.sha)&&N(p.bytes)&&p.bytes>0&&p.bytes<=4194304&&!physical.has(p.key)&&(c.parts.length===1?p.key===pin.prefix+e.sha+'.gz'&&p.sha===e.sha:p.key===pin.prefix+p.sha+'.part'),'closure physical key');physical.add(p.key);bytes+=p.bytes}
  check(bytes===e.bytes,'closure length');population+=r.population;households+=r.households;ordinal+=r.population;rows.set(r.district,{r,e,c});
 }
 check(physical.size===297&&population===25000000&&households===13227834&&manifest.totals.population===population&&manifest.totals.households===households,'national conserved');
 // One private request may load only one district. The verified complete opening
 // is cached only for the lifetime of this host; never across untrusted requests.
 let cached=null,active=false;const cache=planCache?createCurrentPhasePlanCache({archive,manifestHash,enabled,roster,epoch:pin.anchor[1],openingWorldMs:pin.anchor[3]}):null;
 async function loadVerifiedOpening(row,{first,count}){
  const x=rows.get(row.district);check(x&&x.e.sha===row.sha&&enabled(),'district scope');
  if(cache){const hit=await cache.get({row:x.r,entry:x.e,first,count});if(hit)return hit}
  if(cached?.district!==row.district){
   const compressed=new Uint8Array(x.e.bytes);let n=0;
   for(const f of x.c.parts){const b=await read(opening,f.key,4194304,f.bytes);check(await fingerprint(b)===f.sha,'physical checksum');compressed.set(b,n);n+=b.length}
   const sourceBytes=await read(input,'national-life-inputs/'+pin.sourceRoot+'/districts/'+row.district+'.json',4194304);
   const v=await verifyCurrentOpening({manifest,entry:x.e,row:x.r,sourceBytes,compressed,roster,epoch:pin.anchor[1],openingWorldMs:pin.anchor[3]});
   cached={district:row.district,v};
  }
  if(cache){const d=cached.v.descriptor(first,count);return (await cache.put({row:x.r,entry:x.e,first,count,descriptor:d})).verified}
  return cached.v.range(first,count);
 }
 const engine=createCurrentPhaseOwner({archive,manifestHash,epochId:pin.anchor[0],epoch:pin.anchor[1],openingWorldMs:pin.anchor[3],districts:[...rows.values()].map(({r,e})=>({district:r.district,population:r.population,sha:e.sha})),loadVerifiedOpening,enabled,readModelClock},currentPhaseAuthority);
 const sealer=createCurrentPhaseSealer({archive,manifestHash,openingWorldMs:pin.anchor[3],districts:[...rows.values()].map(({r})=>({district:r.district,population:r.population})),inspect:engine.inspect,enabled});
 return {sealDistrict:sealer.district,sealNational:sealer.national,async continueBatch({district,first=0,limit=4,target}){
  check(!active&&enabled()&&rows.has(district)&&N(first)&&first%65536===0&&first<rows.get(district).r.population&&N(limit)&&limit>=1&&limit<=4,'bounded scheduler range');
  active=true;try{
   const clock=await readModelClock(),results=[];let next=first;
   if(clock?.ok!==true||clock.paused!==false)return {district,nextFirst:first,results,stop:'clock-inactive',modelOnly:true,formalWrites:0};
   const observed=clock.epochAt+clock.elapsedWorldMs;check(target===undefined||(N(target)&&target<=observed&&target>pin.anchor[3]),'unverified model target');const throughMax=target??observed;
   for(let i=0;i<limit&&next<rows.get(district).r.population;i++,next+=65536){
    const h=await engine.inspect({district,first:next}),through=Math.min(h.through+14400000,throughMax);
    if(through<=h.through){results.push({first:next,sequence:h.sequence,through:h.through,atClock:true});continue}
    const x=await engine.advance({district,first:next,expectedSequence:h.sequence,through});
    results.push({first:next,...x});if(!x.ok)return {district,nextFirst:next,results,stop:'unconfirmed',modelOnly:true,formalWrites:0};
   }
   return {district,nextFirst:next<rows.get(district).r.population?next:null,results,modelOnly:true,formalWrites:0};
  }finally{cached=null;active=false}
 },async inspectBatch({district,first=0,limit=4}){
   check(enabled()&&rows.has(district)&&N(first)&&first%65536===0&&first<rows.get(district).r.population&&N(limit)&&limit>=1&&limit<=4,'bounded inspection');
   const results=[];let next=first;for(let i=0;i<limit&&next<rows.get(district).r.population;i++,next+=65536)results.push(await engine.inspect({district,first:next}));
   return {district,results,nextFirst:next<rows.get(district).r.population?next:null,modelOnly:true,formalWrites:0};
 },async advanceBatch({district,requests}){
  check(!active&&enabled()&&rows.has(district)&&Array.isArray(requests)&&requests.length>0&&requests.length<=4&&new Set(requests.map(x=>x.first)).size===requests.length,'bounded single district batch');
  active=true;try{const results=[];for(const req of requests)results.push(await engine.advance({...req,district}));return {district,results,modelOnly:true,formalWrites:0}}finally{cached=null;active=false}
 }};
}

