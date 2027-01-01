import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createCampusPreviewReader,createCampusPreviewHandler} from './xl-map-02-d-campus-preview.mjs';
import {createCampusRoadContext} from './xl-map-02-d-campus-road-context.mjs';
import {createCampusBusExpansionContext} from './xl-map-02-d-campus-bus-expansion-context.mjs';
const f=JSON.parse(process.env.XL_MAP_D_CAMPUS_BUS_EXPANSION_FIXTURE??'null'),sha=x=>createHash('sha256').update(x).digest('hex');
test('B30 actual original static paths supplement B29 current 5, without new campus placement',{skip:!f},async()=>{
 const B=await import(pathToFileURL(f.bDir+'/xl-map-02-b-source-registry-refresh.mjs').href),X=await import(pathToFileURL(f.bDir+'/xl-map-02-b-campus-bus-multihop.mjs').href),read=p=>JSON.parse(readFileSync(p,'utf8'));
 const oldRaw=readFileSync(f.roadDir+'/summary.json','utf8'),oldCompact=read(f.roadCompact),summaryJson=readFileSync(f.summary,'utf8'),proofJson=readFileSync(f.proofs,'utf8'),raw=read(f.checkpointDir+'/summary.json'),districts=raw.districts.map(d=>read(f.checkpointDir+'/'+d.districtId+'.json')),verified=X.compactCampusBusExpansionEvidence(raw,districts);
 assert.equal(sha(summaryJson),f.summaryDigest);assert.equal(sha(proofJson),f.proofDigest);assert.deepEqual(verified.summary,JSON.parse(summaryJson));assert.deepEqual(verified.proofs,JSON.parse(proofJson));
 const manifest=read(f.campusDir+'/manifest.json'),reader=createCampusPreviewReader({manifest,expectedManifestDigest:manifest.digest,readArchive:q=>readFileSync(f.campusDir+'/'+q.districtId+'.json','utf8')});
 const road=createCampusRoadContext({summaryJson:oldRaw,expectedSummaryDigest:f.roadDigest,readDistrictEvidence:q=>readFileSync(f.roadDir+'/'+q.districtId+'.json','utf8'),verifyOwnerSummary:(m,d)=>d===f.roadDigest&&isDeepStrictEqual(B.compactOriginalRegistryRefreshSummary(m).summary,oldCompact)});
 const expansion=createCampusBusExpansionContext({summaryJson,expectedSummaryDigest:f.summaryDigest,proofJson,expectedProofDigest:f.proofDigest,verifyOwnerExpansion:x=>isDeepStrictEqual(x.summary,verified.summary)&&isDeepStrictEqual(x.proofs,verified.proofs)});
 const pin=id=>({...reader.pin(id),roadEvidenceDigest:f.roadDigest,busExpansionProofDigest:f.proofDigest}),examples=[];
 for(const proof of verified.proofs.proofs){const q=pin(proof.districtId),c=await reader.readCampus(q,proof.sourceBuildingId),r=await road.read(q,c),e=expansion.read(q,c,r);assert.ok(e?.newSourceProof);assert.equal(r.originalBusMarkerProof,null);assert.equal(e.newSourceProof.stationId,proof.proof.originalStationMarker.id);assert.equal(e.newSourceProof.actualBoardingPermission,null);assert.equal(e.actualCampusPlacement,null);assert.equal(e.newSourceProof.unmarkedRoadSamples,0);assert.equal(expansion.read({...q,busExpansionProofDigest:'0'.repeat(64)},c,r),null);examples.push(e.newSourceProof)}
 const q=pin('YD-XL-02-D01'),c=await reader.readCampus(q,'district-1-7'),r=await road.read(q,c),e=expansion.read(q,c,r);assert.equal(e.priorSourceProofRetained,true);assert.equal(e.newSourceProof,null);
 let rotate=false;const handler=createCampusPreviewHandler({authorize:req=>req.headers.get('authorization')==='Bearer isolated',readCurrentPin:id=>({...pin(id),...(rotate?{busExpansionProofDigest:'0'.repeat(64)}:{})}),reader,roadContext:road,busExpansionContext:expansion});
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://127.0.0.1'+req.url,{headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/candidate-campus-plan',source=verified.proofs.proofs[0],url=path+'?'+new URLSearchParams({...pin(source.districtId),buildingId:source.sourceBuildingId}),headers={authorization:'Bearer isolated'};
  assert.match(await (await fetch(url,{headers})).text(),/当前独立原门公交标记补充证据/);rotate=true;assert.equal((await fetch(url,{headers})).status,409);rotate=false;
  if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:720},extraHTTPHeaders:headers});assert.equal((await page.goto(url)).status(),200);assert.match(await page.locator('body').textContent(),/当前独立原门公交标记补充证据/);assert.match(await page.locator('body').textContent(),/不是实际登车或新入口/);assert.match(await page.locator('body').textContent(),/新双入口未核/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close()}}finally{await browser.close()}}
 }finally{await new Promise(r=>server.close(r))}
 console.log(JSON.stringify({sourceExamples:examples.map(e=>({station:e.stationId,distance:e.staticDistanceMetres,samples:e.originalOffRoadSamples,zebra:e.markedZebraSamples})),prior:5,added:3,roadReads:road.stats().reads}));
});
