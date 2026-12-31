import test from 'node:test';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createDeficientApprovalContext,createDeficientApprovalContextHandler} from './xl-map-02-e-deficient-approval-context.mjs';
const fixture=JSON.parse(process.env.XL_MAP_E_DEFICIENT_APPROVAL_FIXTURE??'null');
const sha=x=>createHash('sha256').update(x).digest('hex');
test('historical C local evidence and latest B cross-frame receipt stay independently pinned', {skip:!fixture},async()=>{
 const {createCurrentDeficientQueueLayer,readCurrentDeficientApprovalQueuePage}=await import('./xl-map-02-c-current-road-evidence.mjs');
 const queue=JSON.parse(readFileSync(fixture.queue,'utf8')),layer=JSON.parse(readFileSync(fixture.layer,'utf8')),raw=readFileSync(fixture.observation,'utf8'),observation=JSON.parse(raw);
 assert.equal(sha(raw),fixture.observationDigest);const revision=queue.manifest.sourcePins.mapRevision,ownerCommit=fixture.ownerCommit;
 const exact=createCurrentDeficientQueueLayer(queue,{observations:[{...observation,ownerCommit}],verifyOwnerObservation:x=>x.ownerCommit===ownerCommit&&x.request.requestDigest===observation.request.requestDigest&&x.receipt.reviewDigest===observation.receipt.reviewDigest});
 assert.deepEqual(exact,layer);
 const empty=createCurrentDeficientQueueLayer(queue,{observations:[],verifyOwnerObservation:()=>false});
 const pin={revision,manifestDigest:fixture.queueDigest,layerDigest:fixture.layerDigest},oldPin={...pin,layerDigest:empty.layerDigest};
 let reads=0,currentLayer=layer;
 const p=createDeficientApprovalContext({revision,expectedHistoricalPins:queue.manifest.sourcePins,readCurrentPage:(id,q)=>{reads++;return readCurrentDeficientApprovalQueuePage(queue,currentLayer,id,q)},verifyCurrentLayer:l=>l.layerDigest===currentLayer.layerDigest&&JSON.stringify(l)===JSON.stringify(currentLayer)});
 const f=await p.refresh({manifest:queue.manifest,layer,expectedManifestDigest:pin.manifestDigest,expectedLayerDigest:pin.layerDigest});assert.equal(f.changedDistricts.length,296);assert.equal(f.touchedScopes.length,372);
 const firstReads=reads,n=p.readScope('YD',pin).group;
 assert.equal(n.historicalCounts.sourceDeficientBuildings,10549);assert.equal(n.historicalCounts.sourceDeficientFloors,25698);assert.equal(n.historicalCounts.noObservedConflict,1);
 assert.equal(n.currentIndependentReviewed,1);assert.equal(n.currentIndependentBlocked,1);assert.equal(n.currentNotReviewed,10548);assert.equal(n.actualAvailable,null);
 assert.equal(n.currentEvidence[0].buildingId,'road-1529179957');assert.equal(n.currentEvidence[0].footwayHits,54);assert.equal(n.currentEvidence[0].groundTests,747);assert.equal(n.currentEvidence[0].sampledTiles,2);assert.equal(n.currentEvidence[0].historicalObservedConflict,false);assert.equal(n.currentEvidence[0].vehicleEmergencyReviewed,false);
 await p.refresh({manifest:queue.manifest,layer,expectedManifestDigest:pin.manifestDigest,expectedLayerDigest:pin.layerDigest});assert.equal(reads,firstReads);
 const other=queue.manifest.districts.find(x=>x.district!=='YD-FY-05-D01').district,otherDigest=p.readScope(other,pin).group.digest;
 // Historical comparison is an empty independent B overlay, NOT a claim
 // B cleared the building or old local observations became current.
 currentLayer=empty;const prev=await p.refresh({manifest:queue.manifest,layer:empty,expectedManifestDigest:pin.manifestDigest,expectedLayerDigest:oldPin.layerDigest});assert.deepEqual(prev.changedDistricts,['YD-FY-05-D01']);assert.equal(prev.touchedScopes.length,4);
 assert.equal(p.readScope('YD',pin),null);assert.equal(p.readScope('YD',oldPin).group.currentNotReviewed,10549);assert.equal(p.readScope(other,oldPin).group.digest,otherDigest);
 currentLayer=layer;await p.refresh({manifest:queue.manifest,layer,expectedManifestDigest:pin.manifestDigest,expectedLayerDigest:pin.layerDigest});assert.equal(p.readScope('YD',pin).group.digest,n.digest);
 await assert.rejects(()=>p.refresh({manifest:queue.manifest,layer,expectedManifestDigest:pin.manifestDigest,expectedLayerDigest:'0'.repeat(64)}),/layer mismatch/);
 assert.equal(p.readScope('YD',pin).group.digest,n.digest);
 let current=pin,stale=false,old=p.readScope('YD',pin);
 const handler=createDeficientApprovalContextHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:()=>current,readScope:(id,q)=>stale?old:p.readScope(id,q),verifyScope:p.verifyScope});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const origin='http://127.0.0.1:'+server.address().port,path=origin+'/candidate-deficient-approval-context',query='?'+new URLSearchParams({scopeId:'YD',...pin}),headers={authorization:'Bearer isolated'};
  assert.equal((await fetch(path+query)).status,403);const resp=await fetch(path+query,{headers});assert.equal(resp.status,200);assert.equal((await resp.json()).group.digest,n.digest);
  assert.match((await fetch(path+'/export'+query,{headers})).headers.get('content-disposition'),/attachment/);
  current=oldPin;stale=true;assert.equal((await fetch(path+query,{headers})).status,409);assert.equal((await fetch(path+'?'+new URLSearchParams({scopeId:'YD',...oldPin}),{headers})).status,503);current=pin;stale=false;
  if(process.env.CHROMIUM_PATH){
   const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
   try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(path+'/preview'+query)).status(),200);assert.match(await page.locator('body').textContent(),/54 人行道冲突/);await page.getByRole('combobox').selectOption('YD-FY-05-D01');await Promise.all([page.waitForURL(/scopeId=YD-FY-05-D01/),page.getByRole('button',{name:'读取候选'}).click()]);assert.match(await page.locator('body').textContent(),/历史局部 未观察冲突/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}
  }
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({firstPages:firstReads,pagesAfterRollback:reads,groupDigest:n.digest,historical:n.historicalCounts,currentEvidence:n.currentEvidence}));
});
