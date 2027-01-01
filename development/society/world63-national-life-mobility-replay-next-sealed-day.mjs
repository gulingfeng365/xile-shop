// Offline continuation of already-sealed anonymous original-model history.
// No service credential, production queue, R2 writer or formal data access.
import fs from 'node:fs/promises';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const [inputDir,coreFile,priorIndex,priorDirsJson,priorProofFile,actualPointerFile,actualReportFile,actualClosureFile,expectedPointerHash,out]=process.argv.slice(2);
assert(inputDir&&coreFile&&priorIndex&&priorDirsJson&&priorProofFile&&actualPointerFile&&actualReportFile&&actualClosureFile&&expectedPointerHash&&out);
const root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',epochId='national-initial-world.formal.v2',epochAt=1802479753842,coreHash='33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1';
const digest=b=>createHash('sha256').update(b).digest('hex'),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),parse=b=>JSON.parse(new TextDecoder().decode(b)),get=async p=>new Uint8Array(await fs.readFile(p));
const checkBytes=(bytes,h)=>{assert(sha(h));assert.equal(digest(bytes),h);return bytes};
const actualPointerBytes=checkBytes(await get(actualPointerFile),expectedPointerHash),p=parse(actualPointerBytes),day=p.day-1;
assert.equal(p.root,root);assert.equal(p.epochId,epochId);assert.equal(p.epochAt,epochAt);assert(Number.isSafeInteger(day)&&day>=2);assert(sha(p.closedHash)&&sha(p.reportHash));assert(Number.isSafeInteger(p.worldVersion)&&Number.isSafeInteger(p.clockRevision)&&Number.isSafeInteger(p.processedWorldMs));
const actualClose=checkBytes(await get(actualClosureFile),p.closedHash),actualReport=checkBytes(await get(actualReportFile),p.reportHash),close=parse(actualClose),report=parse(actualReport);
assert.equal(close.root,root);assert.equal(close.day,day);assert.equal(close.entries.length,296);assert.equal(report.root,root);assert.equal(report.day,day);assert.equal(report.closedHash,p.closedHash);
const priorProof=parse(await get(priorProofFile)),prior=priorProof.aggregate;assert.equal(prior.sourceRoot,root);assert.equal(prior.sourceDay,day-1);assert.equal(prior.modelOnly,true);assert.equal(prior.formalDebit,0);assert.equal(priorProof.verifiedCheckpoints,296);
const catalogue=parse(checkBytes(await get(path.join(inputDir,'catalogue.json')),root));assert.equal(catalogue.rows.length,296);assert.equal(digest(await get(coreFile)),coreHash);
const {createNationalLifeHost,nationalLifeHostAuthority}=await import(pathToFileURL(path.resolve(coreFile)));
const dirs=JSON.parse(priorDirsJson).map(x=>path.resolve(x));assert(dirs.length>0&&dirs.length<=32);const objects=path.resolve(out,'objects');assert(!dirs.includes(objects));await fs.mkdir(objects,{recursive:true});
const index=new Map(parse(await get(priorIndex))),priorKeys=new Set([...index.values()].map(v=>v.etag));assert([...priorKeys].every(sha));
async function objectByHash(hash){assert(sha(hash));for(const d of [objects,...dirs]){try{return checkBytes(await get(path.join(d,hash)),hash)}catch(e){if(e.code!=='ENOENT')throw e}}throw Error('missing prior object '+hash)}
const archive={async get(k){const meta=index.get(k);return meta?{...meta,arrayBuffer:async()=>Uint8Array.from(await objectByHash(meta.etag)).buffer}:null},async put(k,v,o={}){const old=index.get(k),f=o.onlyIf??{};if(f.etagDoesNotMatch==='*'&&old||f.etagMatches&&old?.etag!==f.etagMatches)return null;const b=Buffer.from(v),etag=digest(b);if(!priorKeys.has(etag))await fs.writeFile(path.join(objects,etag),b);const m={etag,size:b.length,customMetadata:o.customMetadata??{}};index.set(k,m);return m}};
const pk='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/progress',priorPointer=parse(new Uint8Array(await(await archive.get(pk)).arrayBuffer()));assert.equal(priorPointer.day,day);assert.equal(priorPointer.offset,0);assert.equal(priorPointer.closedHash,prior.sourceSeal);
const priorReportHash=priorProof['productionDay'+(day-1)+'ReportHash']??priorProof.productionReportHash;
assert.equal(priorPointer.reportHash,priorReportHash);
const priorClose=parse(await objectByHash(priorPointer.closedHash));assert.equal(priorClose.day,day-1);assert.equal(priorClose.entries.length,296);await objectByHash(priorReportHash);
for(const [i,e] of priorClose.entries.entries()){assert.equal(e.district,catalogue.rows[i].district);await objectByHash(e.hash)}
const host=await createNationalLifeHost({root,catalogue,archive,enabled:true,epochId,epochAt,readProcessedClock:async()=>({ok:true,source:'formal-committed-processed-clock-v1',epochId,epochAt,worldVersion:p.worldVersion,clockRevision:p.clockRevision,processedWorldMs:p.processedWorldMs,authoritativeWorldMs:p.processedWorldMs,paused:false,readyForActualActivities:true}),loadSource:async district=>get(path.join(inputDir,'districts',district+'.json'))},nationalLifeHostAuthority);assert(host);
const began=Date.now();for(let i=0;i<297;i++){const r=await host.step();assert(r.ok,JSON.stringify(r));if((i+1)%50===0)console.log('original model day',day,'districts/steps',i+1)}
const pointerBytes=new Uint8Array(await(await archive.get(pk)).arrayBuffer()),next=parse(pointerBytes);
assert.equal(next.day,day+1);assert.equal(next.offset,0);assert.equal(next.closedHash,p.closedHash);assert.equal(next.reportHash,p.reportHash);
await objectByHash(next.closedHash);await objectByHash(next.reportHash);
let bytes=0;const proof=createHash('sha256');for(const [i,e] of close.entries.entries()){const c=catalogue.rows[i];assert.equal(e.district,c.district);bytes+=(await objectByHash(e.hash)).length;checkBytes(await get(path.join(inputDir,'districts',e.district+'.json')),c.digest);proof.update(JSON.stringify([e.district,e.hash,c.digest])+'\n')}
await fs.writeFile(path.join(out,'index.json'),JSON.stringify([...index]));
const evidence={sourceRoot:root,sourceDay:day,productionSeal:p.closedHash,productionReportHash:p.reportHash,productionPointerHash:expectedPointerHash,localPointerHash:digest(pointerBytes),verifiedCheckpoints:296,verifiedInputs:296,checkpointBytes:bytes,checkpointInputManifestDigest:proof.digest('hex'),elapsedMs:Date.now()-began,modelOnly:true,productionWrites:0};
await fs.writeFile(path.join(out,'replay-proof.json'),JSON.stringify(evidence));console.log(JSON.stringify(evidence));
