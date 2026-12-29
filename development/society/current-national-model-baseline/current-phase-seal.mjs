// Coherent model-only snapshots from all immutable lane checkpoints. The
// coordinator must hold one fixed target per nationwide pass, not advance
// a district past it until a seal is written. No formal identity/financial input.
import {fingerprint,phaseNames} from './current-phase-owner.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const check=(v,m)=>{if(!v)throw Error(m)},json=x=>enc.encode(JSON.stringify(x)),sum=x=>x.reduce((a,b)=>a+b,0);
const read=async(bucket,key,max)=>{const o=await bucket.get(key);if(!o)return null;check(N(o.size)&&o.size>0&&o.size<=max,'seal bound');const b=new Uint8Array(await o.arrayBuffer());check(b.length===o.size,'seal truncated');return {b,etag:o.etag}};
const parse=x=>JSON.parse(dec.decode(x));
async function immutable(bucket,key,b,digest){
 let put;try{put=await bucket.put(key,b,{onlyIf:{etagDoesNotMatch:'*'}})}catch{}
 if(!put){const seen=await read(bucket,key,1048576);check(seen&&await fingerprint(seen.b)===digest,'immutable seal conflict')}
}
export function createCurrentPhaseSealer({archive,manifestHash,openingWorldMs,districts,inspect,enabled}){
 check(H(manifestHash)&&N(openingWorldMs)&&Array.isArray(districts)&&typeof inspect==='function'&&typeof enabled==='function','seal parameters');
 const prefix='current-phase-v3/'+manifestHash+'/wide-v1/seals/',rows=new Map(districts.map(x=>[x.district,x]));
 check(rows.size===296&&sum(districts.map(x=>x.population))===25000000,'national roster');
 async function district({district,target}){
  const r=rows.get(district);check(enabled()&&r&&N(target)&&target>openingWorldMs,'district seal scope');
  const counts=new Array(phaseNames.length).fill(0),lanes=[];
  // At most 36 exact reads of lane heads + frames for the largest original
  // district, sequential, no fanout spike. Measured largest 2.34M people.
  for(let first=0;first<r.population;first+=65536){
   const h=await inspect({district,first});check(h.sequence>0&&h.through===target&&h.count===Math.min(65536,r.population-first)&&H(h.digest)&&h.counts?.length===counts.length&&sum(h.counts)===h.count,'district target not complete');
   for(let k=0;k<counts.length;k++)counts[k]+=h.counts[k];
   lanes.push([first,h.count,h.sequence,h.digest]);
  }
  check(enabled()&&sum(counts)===r.population,'district seal population');
  const record={kind:'anonymous-current-district-seal-v3',manifestHash,district,target,population:r.population,counts,lanes,formalWrites:0,financialEvents:0,modelOnly:true};
  const b=json(record),digest=await fingerprint(b);await immutable(archive,prefix+target+'/'+district+'/'+digest+'.json',b,digest);
  return {district,target,digest,population:r.population,counts,modelOnly:true};
 }
 async function national({target,expectedSequence,receipts}){
  check(enabled()&&N(target)&&target>openingWorldMs&&N(expectedSequence)&&receipts?.length===296,'national seal scope');
  const seen=new Set(),all=[],counts=new Array(phaseNames.length).fill(0);
  for(const rec of receipts){
   const r=rows.get(rec.district);check(r&&!seen.has(rec.district)&&H(rec.digest)&&rec.target===target,'district receipt');
   const got=await read(archive,prefix+target+'/'+rec.district+'/'+rec.digest+'.json',1048576);
   check(got&&await fingerprint(got.b)===rec.digest,'district seal checksum');
   const d=parse(got.b);check(d.kind==='anonymous-current-district-seal-v3'&&d.manifestHash===manifestHash&&d.district===rec.district&&d.target===target&&d.population===r.population&&d.modelOnly===true&&d.formalWrites===0&&d.financialEvents===0&&d.counts?.length===counts.length&&sum(d.counts)===r.population,'district seal proof');
   check(d.lanes?.length===Math.ceil(r.population/65536)&&d.lanes.every(([f,n,seq,h],i)=>f===65536*i&&n===Math.min(65536,r.population-f)&&N(seq)&&seq>0&&H(h)),'district lane coverage');
   for(let k=0;k<counts.length;k++)counts[k]+=d.counts[k];
   seen.add(rec.district);all.push([rec.district,rec.digest]);
  }
  all.sort((a,b)=>a[0].localeCompare(b[0]));
  check(enabled()&&sum(counts)===25000000,'national population not conserved');
  const headKey=prefix+'national-head.json',old=await read(archive,headKey,65536),head=old?parse(old.b):null;
  if(head){check(head.kind==='anonymous-current-national-head-v3'&&head.manifestHash===manifestHash&&H(head.digest)&&N(head.sequence)&&head.sequence>0&&N(head.target),'national head');
   const prev=await read(archive,prefix+head.target+'/national/'+head.digest+'.json',1048576);
   check(prev&&await fingerprint(prev.b)===head.digest,'national parent hash');
   if(head.sequence===expectedSequence+1&&head.target===target){const p=parse(prev.b);check(JSON.stringify(p.districts)===JSON.stringify(all),'national replay conflict');return {ok:true,replayed:true,...head,counts}}
  }
  if((head?.sequence??0)!==expectedSequence||target<=(head?.target??openingWorldMs))return {ok:false,code:'national-seal-conflict',noResubmit:true};
  const record={kind:'anonymous-current-national-seal-v3',manifestHash,target,sequence:expectedSequence+1,parent:head?.digest??manifestHash,population:25000000,counts,districts:all,modelOnly:true,formalWrites:0,financialEvents:0};
  const b=json(record),digest=await fingerprint(b);await immutable(archive,prefix+target+'/national/'+digest+'.json',b,digest);
  check(enabled(),'scope changed');
  const next={kind:'anonymous-current-national-head-v3',manifestHash,target,sequence:record.sequence,digest,modelOnly:true};
  let put;try{put=await archive.put(headKey,json(next),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}})}catch{}
  const observed=await read(archive,headKey,65536);
  if(!observed||JSON.stringify(parse(observed.b))!==JSON.stringify(next))return {ok:false,code:'national-seal-conflict-or-unconfirmed',noResubmit:true};
  return {ok:true,replayed:!put,...next,counts};
 }
 return {district,national};
}

