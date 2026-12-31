import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const [base,out,actualDay2]=process.argv.slice(2),root='a3bdaddd5a666f73c5cdba4efb56d01e1c54ac7963c0fdddf28e76d4882221e5',epochId='national-initial-world.formal.v2',epochAt=1802479753842,cutoff=1804993124059;
const digest=b=>createHash('sha256').update(b).digest('hex'),get=async p=>new Uint8Array(await fs.readFile(p));
const expectedClose='3d0c472f6c42fd2a69e8eb0d84c16bb26fc8b8ae0d651cf00264f69805aa2820',expectedReport='9912ee6c982c1a6e065117d303d3d5dcf1018df94de57d31d8103cfa2d3bda2f';
const actualProgress=JSON.parse(await fs.readFile(path.join(actualDay2,'progress'),'utf8')),actualClosure=await get(path.join(actualDay2,'complete2')),actualReport=Buffer.concat(await Promise.all([0,1,2,3].map(i=>fs.readFile(path.join(actualDay2,'report2.'+String(i).padStart(3,'0'))))));
assert.equal(actualProgress.closedHash,expectedClose);assert.equal(actualProgress.reportHash,expectedReport);assert.equal(digest(actualClosure),expectedClose);assert.equal(digest(actualReport),expectedReport);
const catalogueBytes=await get(path.join(base,'inputs/catalogue.json'));assert.equal(digest(catalogueBytes),root);const catalogue=JSON.parse(new TextDecoder().decode(catalogueBytes));
const localCore=path.join(base,'model-build/national-life.mjs');assert.equal(digest(await get(localCore)),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
const {createNationalLifeHost,nationalLifeHostAuthority}=await import(pathToFileURL(localCore));
const index=new Map(JSON.parse(await fs.readFile(path.join(base,'day1-index.json'),'utf8'))),original=new Set([...index.values()].map(v=>v.etag)),objects=path.join(out,'objects');await fs.mkdir(objects,{recursive:true});
const archive={async get(k){const p=index.get(k);return p?{...p,arrayBuffer:async()=>Uint8Array.from(await fs.readFile(path.join(original.has(p.etag)?path.join(base,'day1'):objects,p.etag))).buffer}:null},async put(k,v,o={}){const p=index.get(k),c=o.onlyIf??{};if(c.etagDoesNotMatch==='*'&&p||c.etagMatches&&p?.etag!==c.etagMatches)return null;const b=Buffer.from(v),etag=digest(b);if(!original.has(etag))await fs.writeFile(path.join(objects,etag),b);const n={etag,size:b.length,customMetadata:o.customMetadata??{}};index.set(k,n);return n}};
const pk='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/progress',initial=JSON.parse(new TextDecoder().decode(new Uint8Array(await(await archive.get(pk)).arrayBuffer())));assert.equal(initial.day,2);assert.equal(initial.offset,0);assert.equal(initial.closedHash,'8a69ac003878232aa9f9386f5a3b501233d09073060150865f0401bf22c582d4');
const host=await createNationalLifeHost({root,catalogue,archive,enabled:true,epochId,epochAt,readProcessedClock:async()=>({ok:true,source:'formal-committed-processed-clock-v1',epochId,epochAt,worldVersion:6569,clockRevision:3,processedWorldMs:cutoff,authoritativeWorldMs:cutoff,paused:false,readyForActualActivities:true}),loadSource:async district=>get(path.join(base,'inputs/districts',district+'.json'))},nationalLifeHostAuthority);assert(host);
const start=Date.now();
for(let i=0;i<297;i++){const r=await host.step();assert(r.ok,JSON.stringify(r));if(i%50===49)console.log('day2 advanced',i+1)}
const bytes=new Uint8Array(await(await archive.get(pk)).arrayBuffer()),progress=JSON.parse(new TextDecoder().decode(bytes));assert.equal(progress.day,3);assert.equal(progress.offset,0);assert.equal(progress.closedHash,expectedClose);assert.equal(progress.reportHash,expectedReport);
const closed=JSON.parse(new TextDecoder().decode(actualClosure)),report=JSON.parse(new TextDecoder().decode(actualReport));assert.equal(closed.entries.length,296);
let checkedBytes=0;const manifest=createHash('sha256');for(const [i,e] of closed.entries.entries()){const c=catalogue.rows[i];assert.equal(c.district,e.district);const raw=await get(path.join(objects,e.hash));assert.equal(digest(raw),e.hash);assert.equal(digest(await get(path.join(base,'inputs/districts',e.district+'.json'))),c.digest);checkedBytes+=raw.length;manifest.update(JSON.stringify([e.district,e.hash,c.digest])+'\n')}
assert.equal(digest(await get(path.join(objects,expectedClose))),expectedClose);assert.equal(digest(await get(path.join(objects,expectedReport))),expectedReport);
await fs.writeFile(path.join(out,'index.json'),JSON.stringify([...index]));console.log(JSON.stringify({actualProductionDay2Match:true,verifiedCheckpoints:296,checkpointBytes:checkedBytes,closure:expectedClose,report:expectedReport,manifestDigest:manifest.digest('hex'),elapsedMs:Date.now()-start,localProgressHash:digest(bytes),productionWrites:0}));
