import test from 'node:test';
import {isDeepStrictEqual} from 'node:util';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createNationalGroundApprovalContext,createNationalGroundApprovalHandler} from './xl-map-02-e-national-ground-approval.mjs';
const fixture=JSON.parse(process.env.XL_MAP_E_NATIONAL_GROUND_FIXTURE??'null'),sha=x=>createHash('sha256').update(x).digest('hex');
test('B25 exact original checkpoints reproduce compact public digest and independently preserve C historical blockers',{skip:!fixture},async()=>{
 const f=fixture,load=(dir,name)=>import(dir?pathToFileURL(dir+'/'+name).href:new URL('./'+name,import.meta.url).href);
 const [AF,AM,AA,CC,B,BA]=await Promise.all([load(f.aDir,'xl-map-02-a-object-delta-fixture.mjs'),load(f.aDir,'xl-map-02-a-manifest.mjs'),load(f.aDir,'xl-map-02-a-registry-archive.mjs'),load(f.cDir,'xl-map-02-c-deficient-approval-queue.mjs'),load(f.bDir,'xl-map-02-b-component-ground-screen.mjs'),load(f.bDir,'xl-map-02-b-access.mjs')]);
 const w=BA.createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}),registry=AA.openPublicRegistryArchive({directory:f.archiveDir,expectedArchiveDigest:f.archiveDigest,maxCachedBlobs:32,maxCachedBytes:24*1024*1024}),registryPin=registry.pin(),queue=JSON.parse(readFileSync(f.queue,'utf8'));
 assert.equal(queue.manifest.manifestDigest,f.cManifestDigest);
 const service=B.createNationalComponentGroundScreen(w,{index,registry,registryPin,queueManifest:queue.manifest,expectedCManifestDigest:f.cManifestDigest,readCPage:(id,q)=>CC.readDeficientApprovalQueuePage(queue,id,q),verifyCManifest:m=>m===queue.manifest});
 const checkpoints=service.districtIds.map(id=>JSON.parse(readFileSync(f.checkpointDir+'/'+id+'.json','utf8')));
 assert.ok(checkpoints.every(r=>service.validateCheckpoint(r)));const original=B.compactNationalGroundSummary(service.summarize(checkpoints));
 const raw=readFileSync(f.summary,'utf8'),published=JSON.parse(raw);assert.equal(sha(raw),f.summaryDigest);assert.deepEqual(original,published);
 const noObserved=checkpoints.flatMap(r=>r.rows).filter(r=>r.status==='no-conflict-in-bounded-ground-samples');
 assert.equal(noObserved.length,4);assert.ok(noObserved.every(r=>r.historicalCObservedConflict===true));
 const b24=checkpoints.flatMap(r=>r.rows).find(r=>r.id==='road-1529179957');assert.equal(b24.footway,54);assert.equal(b24.tested,747);assert.equal(b24.historicalCObservedConflict,false);
 const refs=new Map(queue.manifest.districts.map(d=>[d.district,d])),revision=queue.manifest.sourcePins.mapRevision,pin={revision,cManifestDigest:f.cManifestDigest,bSummaryDigest:f.summaryDigest},p=createNationalGroundApprovalContext({revision,cManifestDigest:f.cManifestDigest,verifyOwnerSummary:(m,d)=>d===f.summaryDigest&&isDeepStrictEqual(m,original),readHistoricalQueueRef:id=>refs.get(id)});
 const first=await p.refresh({json:raw,expectedDigest:f.summaryDigest});assert.equal(first.changedDistricts.length,296);assert.equal(first.touchedScopes.length,372);
 const n=p.readScope('YD',pin).group;assert.equal(n.totals.chosenUnions,7671);assert.equal(n.totals.otherCandidates,2878);assert.equal(n.totals.invalidComponents,88);assert.equal(n.totals.observed,7579);assert.equal(n.totals.noObserved,4);assert.equal(n.nationalSampleTotals.tested,9274703);assert.equal(n.actualAvailable,null);
 const d=p.readScope('YD-FY-05-D01',pin).group;assert.equal(d.totals.selectedHistoricClear,1);assert.equal(d.nationalSampleTotals,null);
 const same=await p.refresh({json:raw,expectedDigest:f.summaryDigest});assert.equal(same.changedDistricts.length,0);assert.equal(same.touchedScopes.length,0);await assert.rejects(()=>p.refresh({json:raw,expectedDigest:'0'.repeat(64)}),/pin/);assert.equal(p.readScope('YD',pin).group.digest,n.digest);
 let current=pin,stale=false;const saved=p.readScope('YD',pin),handler=createNationalGroundApprovalHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:()=>current,readScope:(id,q)=>stale?saved:p.readScope(id,q),verifyScope:p.verifyScope});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-national-ground-approval',q='?'+new URLSearchParams({scopeId:'YD',...pin}),headers={authorization:'Bearer isolated'};
  assert.equal((await fetch(path+q)).status,403);const resp=await fetch(path+q,{headers});assert.equal(resp.status,200);assert.equal((await resp.json()).group.digest,n.digest);assert.match((await fetch(path+'/export'+q,{headers})).headers.get('content-disposition'),/attachment/);
  current={...pin,bSummaryDigest:'0'.repeat(64)};stale=true;assert.equal((await fetch(path+q,{headers})).status,409);assert.equal((await fetch(path+'?'+new URLSearchParams({scopeId:'YD',...current}),{headers})).status,503);current=pin;stale=false;
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
   try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(path+'/preview'+q)).status(),200);assert.match(await page.locator('body').textContent(),/观察冲突 7579；有限采样未观察冲突 4/);await page.getByRole('combobox').selectOption('YD-FY-05-D01');await Promise.all([page.waitForURL(/scopeId=YD-FY-05-D01/),page.getByRole('button',{name:'读取候选'}).click()]);assert.match(await page.locator('body').textContent(),/本区没有独立公开样点总数/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}}
 }finally{await new Promise(r=>server.close(r));}
 console.log(JSON.stringify({digest:n.digest,totals:n.totals,samples:n.nationalSampleTotals,historicalB24Overlap:b24.id}));
});
