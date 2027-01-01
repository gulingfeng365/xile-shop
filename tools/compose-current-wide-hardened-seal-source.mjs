// Pure source-only typed wide Worker composition, no scope/binding/queue,
// R2 or production operation. Exact actual v5/v7 code etag is identical.
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const exactOriginalDeployment='697547be-46fb-4d0c-9508-9d1f915951db';
export const priorActuallyApprovedVersion='0167d6fa-f2bd-4a94-90a0-00f5fe52775c';
export const sameOriginalCodeEtag='271c94ec5fab5d2718856fcb92aba7dba46c7af03a50faa3d9369a2ce9ade05e';
export const mainModule='current-phase-worker-entry.mjs';
export const oldModulePins=Object.freeze({
  "current-phase-clock.mjs": "6e8e325c6b6a67f4a6e40427ac11416f70ca60d90a48b8c7e7a0cc6ebdab8e71",
  "current-phase-coordinator.mjs": "a06d72aa10347840efccde7a6b7e2ae1fa28f4f4d9026072257062397532ad24",
  "current-phase-host.mjs": "99d2d682d029d3dbd0bd22384c8040d3635192b7513d2cb9aa74baed22f73ffe",
  "current-phase-owner.mjs": "e2c94be2715f7a577256ab9ce8752fd4ac53506b5e0fe316928f42d83d856534",
  "current-phase-plan-cache.mjs": "c58fa31eeac7bf692998f0022a3c38461e199b0e3e3bd09e8e4d573ab5c3f6b1",
  "current-phase-worker-entry.mjs": "d724136fa6a91835360bf51f4ccfdac21dd6e266e010289ae1d92797f811a296",
  "current-phase-districts.mjs": "9edb91d328a994d824687230237cf749750a4b80bf5b80ecdb5354af0bac980f",
  "current-phase-frame-gzip.mjs": "7820429ed1fc4966cfa464d2d500365e7dce42e1027fa7db36fcb958e56622db",
  "current-phase-opening-adapter.mjs": "3cfb184d7b7b757590a6a84d47ae5450d6d04c7bb93b8f3f440762cf683b665f",
  "current-phase-runtime.mjs": "23c22e158c1f0e6d08cda4e4a3e6708675932426872bf4349526f96fa94a0868",
  "current-phase-seal.mjs": "e8566734224916c27b1302b5d22b6acbf81e15621f25e28674e3f39123df307d",
  "current-phase-worker.mjs": "fdf48444909bee0b1d5eb490f214ac14598a29236c42b8d104c08516fd87603d",
  "original-roster.mjs": "83b7469eb3ee29f28e691fd5dc943347358d5a17500670a51d00b9a73beaff04"
});
export const hardenedSealSha='eea4d5f43bc8d4561af9a92dd53fd479d214d5ce60330e45056147c27f9d5864';
export const hardenedSealGitBlob='9ae8ed5450f2f19f06f3cf732b8a98fcc221edef';
const name='current-phase-seal.mjs',check=(ok,why)=>{if(!ok)throw Error('wide seal source: '+why)};
function parse(raw){
 check(typeof raw==='string','typed multipart source');
 const newline=raw.indexOf('\r\n'),boundary=raw.slice(0,newline);
 check(newline>2&&newline<=72&&/^--[A-Za-z0-9'()+_,.\/:=?-]+$/.test(boundary),'boundary');
 const all=new Map(),separator='\r\n'+boundary;let i=0;
 for(;;){check(raw.startsWith(boundary,i),'delimiter');const p=i+boundary.length;
  if(raw.slice(p,p+2)==='--'){check(['','\r\n'].includes(raw.slice(p+2)),'closing delimiter');break}
  check(raw.slice(p,p+2)==='\r\n','prefix');
  const h=raw.indexOf('\r\n\r\n',p+2),start=h+4,end=raw.indexOf(separator,start),header=raw.slice(p+2,h);
  const m=/^Content-Disposition: form-data; name="([A-Za-z0-9._-]+)"; filename="([A-Za-z0-9._-]+)"\r\nContent-Type: application\/javascript\+module$/.exec(header);
  check(m&&m[1]===m[2]&&!all.has(m[1])&&h>p&&end>=start,'exact typed header');
  all.set(m[1],{header,start,end,body:raw.slice(start,end)});i=end+2;
 }
 return all;
}
function verify(parts,pins){check(parts.size===13&&Object.keys(pins).length===13&&Object.entries(pins).every(([n,h])=>parts.has(n)&&sha(parts.get(n).body)===h),'exact 13 module body digests')}
const replace=(raw,p,value)=>raw.slice(0,p.start)+value+raw.slice(p.end);
export function composeCurrentWideHardenedSeal(raw,hardened){
 check(typeof hardened==='string'&&sha(hardened)===hardenedSealSha,'exact merged #2345 source required');
 const parts=parse(raw);verify(parts,oldModulePins);
 const current=parts.get(name);check(parts.get(mainModule).body.includes("import {WorkerEntrypoint} from 'cloudflare:workers';\nimport {createCurrentPhaseWorkerServices} from './current-phase-worker.mjs';"),'original main import');
 const candidate=replace(raw,current,hardened),after=parse(candidate);
 verify(after,{...oldModulePins,[name]:hardenedSealSha});
 check([...parts].every(([n,v])=>v.header===after.get(n).header&&(n===name||v.body===after.get(n).body)),'other source/header changed');
 const restore=value=>{check(value===candidate,'exact candidate');const original=replace(value,parse(value).get(name),current.body);check(original===raw,'full inverse');return original};
 check(restore(candidate)===raw,'full inverse');
 return Object.freeze({candidate,restore,proof:Object.freeze({sourceOnly:true,sourceVersions:[exactOriginalDeployment,priorActuallyApprovedVersion],sameOriginalCodeEtag,mainModule,baseRawSha:sha(raw),candidateRawSha:sha(candidate),baseBytes:Buffer.byteLength(raw),candidateBytes:Buffer.byteLength(candidate),moduleCount:13,unchangedModules:12,oldSealSha:oldModulePins[name],hardenedSealSha,originalTypedHeaders:true,exactInverse:true,scopeChanged:false,bindingsChanged:false,officialQa:false})});
}
