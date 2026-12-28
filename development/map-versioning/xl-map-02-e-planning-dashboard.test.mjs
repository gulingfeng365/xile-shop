import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createPlanningDashboardHandler,createResidentialDashboardSource} from './xl-map-02-e-planning-dashboard.mjs';
import {createSpecializedObservationSource,createSpecializedSpaceProjection} from './xl-map-02-e-specialized-overlay.mjs';
const h=x=>createHash('sha256').update(x).digest('hex');
test('real owner archive HTTP preview, scoped authorization, ETag, and stale pins', {skip:!process.env.XL_MAP_E_DASHBOARD_FIXTURES},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_DASHBOARD_FIXTURES),baseProofJson=readFileSync(f.proof,'utf8'),proof=JSON.parse(baseProofJson),manifestJson=readFileSync(f.dDir+'/manifest.json','utf8'),summary=JSON.parse(readFileSync(f.dDir+'/specialized-summary.json','utf8')),exported=JSON.parse(readFileSync(f.cExport,'utf8'));
 const {readDistrictArchive}=await import('./xl-map-02-d-plan-archive.mjs');
 const {verifyCandidateCapacityExport}=await import('./xl-map-02-c-candidate-archive.mjs');
 const c=createResidentialDashboardSource({verifyCandidateCapacityExport});
 let change=c.refresh(exported,f.expectedC);assert.equal(change.changed.length,296);
 change=c.refresh(exported,f.expectedC);assert.equal(change.unchanged.length,296);assert.equal(change.changed.length,0);
 assert.throws(()=>c.refresh(exported,'0'.repeat(64)),/pin/);
 const src=createSpecializedObservationSource({manifestJson,manifestDigest:f.expectedD,summary,readArchive:q=>readFileSync(f.dDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive});
 const r=createSpecializedSpaceProjection({baseProofJson,baseProofDigest:f.expectedBase,revision:proof.revision});
 const loaded=await r.refreshBound({source:src,expectedManifestDigest:f.expectedD});assert.equal(loaded.changed.length,296);assert.deepEqual(loaded.blocked,[]);
 const pin={revision:proof.revision,mapManifestDigest:proof.mapManifestDigest,baseProofDigest:f.expectedBase,specializedManifestDigest:f.expectedD,residentialExportDigest:f.expectedC};
 const id=proof.districts[0].districtId,other=proof.districts[1].districtId;let current=pin,allowed=true,reads=0,rotate=false,allowedDistrict=id,staleBinding=false;const oldDistrict=r.readBoundDistrict(id,pin),oldResidential=c.readBoundResidential(id,pin);
 const handler=createPlanningDashboardHandler({authorize:(req,scope)=>allowed&&req.headers.get('Authorization')==='Bearer isolated'&&scope.districtId===allowedDistrict,readCurrentPin:()=>current,readDistrict:r.readDistrict,readResidential:c.readResidential,
  readBoundDistrict:(key,q)=>{reads++;if(rotate)current={...pin,mapManifestDigest:'1'.repeat(64)};return staleBinding?oldDistrict:r.readBoundDistrict(key,q)},
  readBoundResidential:(key,q)=>staleBinding?oldResidential:c.readBoundResidential(key,q),verifyDistrictBinding:r.verifyBoundDistrict,verifyResidentialBinding:c.verifyBoundResidential});
 const server=createServer(async(req,res)=>{const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
 const url='http://127.0.0.1:'+server.address().port+'/candidate-planning-capacity',query=new URLSearchParams({districtId:id,...pin}),headers={Authorization:'Bearer isolated'};
 const get=(extra='',q=query,head=headers)=>fetch(url+extra+'?'+q,{headers:head});
 assert.equal((await get('',query,{})).status,403);assert.equal(reads,0);
 const wrong=new URLSearchParams(query);wrong.set('districtId',other);assert.equal((await get('',wrong)).status,403);assert.equal(reads,0);
 const stale=new URLSearchParams(query);stale.set('baseProofDigest','0'.repeat(64));assert.equal((await get('',stale)).status,409);assert.equal(reads,0);
 const response=await get();assert.equal(response.status,200);const etag=response.headers.get('etag'),v=await response.json();assert.equal(v.districtId,id);assert.equal(v.sections.model.modelPopulation,r.readDistrict(id).base.metrics.modelPopulation);assert.equal(v.sections.formal.formalResidents,null);assert.equal(v.activationEligible,false);assert.ok(v.residentialReview);
 const cached=await get('',query,{...headers,'If-None-Match':etag});assert.equal(cached.status,304);
 const preview=await get('/preview');assert.equal(preview.status,200);assert.notEqual(preview.headers.get('etag'),etag);const html=await preview.text();assert.match(html,/正式容量与实际缺口/);assert.match(html,/未知/);assert.doesNotMatch(html,/<script/);assert.match(html,/模型需求与模型供给对照/);
 if(process.env.CHROMIUM_PATH){
  const {chromium}=createRequire(import.meta.url)('playwright');const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
   for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
    const page=await browser.newPage({viewport,extraHTTPHeaders:headers});
    const nav=await page.goto(url+'/preview?'+query);assert.equal(nav.status(),200);
    assert.equal(await page.locator('h1').textContent(),'候选规划容量 · '+id);
    assert.equal(await page.locator('.demand').count(),4);assert.equal(await page.locator('.supply').count(),4);
    assert.ok(await page.getByText('正式容量与实际缺口',{exact:true}).isVisible());
    const dimension=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));assert.ok(dimension.scroll<=dimension.inner+1,JSON.stringify(dimension));
    if(f.screenshots)await page.screenshot({path:f.screenshots+'/e-dashboard-'+viewport.width+'.png',fullPage:true});
    await page.close();
   }
  }finally{await browser.close()}
 }

 allowed=false;assert.equal((await get('',query,{...headers,'If-None-Match':etag})).status,403);
 allowed=true;rotate=true;assert.equal((await get()).status,409);
 rotate=false;current=pin;
 const started=performance.now();let bytes=0;
 for(const row of proof.districts){
  allowedDistrict=row.districtId;const q=new URLSearchParams({districtId:row.districtId,...pin});
  const resp=await get('',q);assert.equal(resp.status,200,row.districtId);const raw=await resp.text(),body=JSON.parse(raw);bytes+=Buffer.byteLength(raw);
  assert.equal(body.districtId,row.districtId);assert.deepEqual(body.sourceDigests.district,row.digest);
  assert.equal(body.sections.model.modelPopulation,row.metrics.modelPopulation);
  assert.ok(Object.values(body.sections.formal).every(x=>x===null));assert.equal(body.activationEligible,false);
 }
 assert.equal(src.stats().archiveReads,296);
 const tampered=structuredClone(exported);tampered.rows[0].summary.candidateBedPlaces++;
 assert.throws(()=>c.refresh(tampered,exported.exportDigest),/pin/);
 const old=exported.rows[0];assert.equal(c.readResidential(old.district,pin).summaryDigest,old.summaryDigest);
 allowedDistrict=id;
 // Same original revision/district content, alternate manifest bytes only.
 // No extra archive read; previous exact binding must not pass as current.
 const newerJson=JSON.stringify({...JSON.parse(manifestJson),isolatedTransportVersion:'same-revision-other-manifest'}),newerDigest=h(newerJson);
 const newer=createSpecializedObservationSource({manifestJson:newerJson,manifestDigest:newerDigest,summary,readArchive:q=>readFileSync(f.dDir+'/'+q.districtId+'.json','utf8'),decodeDistrictArchive:readDistrictArchive});
 const refreshed=await r.refreshBound({source:newer,expectedManifestDigest:newerDigest});assert.equal(refreshed.sourceReads,0);assert.equal(refreshed.unchanged.length,296);
 current={...pin,specializedManifestDigest:newerDigest};const newerQuery=new URLSearchParams({districtId:id,...current});staleBinding=true;assert.equal((await get('',newerQuery,headers)).status,503);
 staleBinding=false;assert.equal((await get('',newerQuery,headers)).status,200);
 await r.refreshBound({source:src,expectedManifestDigest:f.expectedD});current=pin;
 for(const k of ['baseProofDigest','mapManifestDigest','residentialExportDigest']){
  current={...pin,[k]:'0'.repeat(64)};staleBinding=true;const q=new URLSearchParams({districtId:id,...current});assert.equal((await get('',q,headers)).status,503,k);
 }
 staleBinding=false;current=pin;

 console.log(JSON.stringify({actualHttpDistricts:proof.districts.length,jsonBytes:bytes,elapsedMs:performance.now()-started,diskReadsAfterDashboard:src.stats().archiveReads}));

 console.log(JSON.stringify({district:id,httpStatuses:[200,304,403,409],verifiedC:change.unchanged.length,verifiedD:loaded.changed.length,sourceReads:src.stats().archiveReads,previewBytes:Buffer.byteLength(html)}));
 } finally {await new Promise(resolve=>server.close(resolve))}
});
test('handler requires injected authorization and source readers',()=>assert.throws(()=>createPlanningDashboardHandler({}),/owner/));
test('default authorization and version guards run before any district read',async()=>{
 const pin={revision:'a'.repeat(40),mapManifestDigest:'b'.repeat(64),baseProofDigest:'c'.repeat(64),specializedManifestDigest:'d'.repeat(64),residentialExportDigest:'e'.repeat(64)};
 const q=new URLSearchParams({districtId:'YD-TEST-01',...pin}),url='http://localhost/candidate-planning-capacity?'+q;
 let current=pin,auth=false,reads=0;
 const handler=createPlanningDashboardHandler({authorize:()=>auth,readCurrentPin:()=>current,readDistrict:()=>null,readResidential:()=>null,readBoundDistrict:()=>{reads++;return null},readBoundResidential:()=>null,verifyDistrictBinding:()=>true,verifyResidentialBinding:()=>true});
 assert.equal((await handler(new Request(url))).status,403);assert.equal(reads,0);
 auth=true;current={...pin,baseProofDigest:'f'.repeat(64)};assert.equal((await handler(new Request(url))).status,409);assert.equal(reads,0);
 assert.equal((await handler(new Request(url+'&districtId=YD-OTHER'))).status,400);
 assert.equal((await handler(new Request(url,{method:'POST'}))).status,405);
 current=pin;assert.equal((await handler(new Request(url))).status,404);assert.equal(reads,1);
});
test('isolated C transport-mechanism fixture: atomically replace exactly one changed receipt',()=>{
 // Synthetic test rows exercise cache plumbing only; never treated as world evidence.
 const source=createResidentialDashboardSource({verifyCandidateCapacityExport:x=>x.fixture===true});
 const rows=Array.from({length:296},(_,i)=>({district:'fixture-'+i,summaryDigest:h('original-'+i),summary:{district:'fixture-'+i}}));
 const old={fixture:true,exportDigest:h('old'),rows};
 assert.equal(source.refresh(old,old.exportDigest).changed.length,296);
 const newer=structuredClone(old);newer.exportDigest=h('new');newer.rows[7].summaryDigest=h('changed');
 const delta=source.refresh(newer,newer.exportDigest);assert.deepEqual(delta.changed,['fixture-7']);assert.equal(delta.unchanged.length,295);
 assert.equal(source.readResidential('fixture-7',{residentialExportDigest:old.exportDigest}),null);
 assert.equal(source.readResidential('fixture-7',{residentialExportDigest:newer.exportDigest}).summaryDigest,h('changed'));
 const invalid={...newer,rows:[...newer.rows.slice(1),newer.rows[1]]};
 assert.throws(()=>source.refresh(invalid,newer.exportDigest),/duplicate/);
 assert.equal(source.readResidential('fixture-7',{residentialExportDigest:newer.exportDigest}).summaryDigest,h('changed'));
});
test('legacy raw readers cannot bypass owner binding on a normal dashboard route',async()=>{
 const pin={revision:'a'.repeat(40),mapManifestDigest:'b'.repeat(64),baseProofDigest:'c'.repeat(64),specializedManifestDigest:'d'.repeat(64),residentialExportDigest:'e'.repeat(64)};
 let reads=0;const handler=createPlanningDashboardHandler({authorize:()=>true,readCurrentPin:()=>pin,readDistrict:()=>{reads++;return {}},readResidential:()=>{reads++;return {}}});
 const response=await handler(new Request('http://localhost/candidate-planning-capacity?'+new URLSearchParams({districtId:'YD-XL-XLC-YX',...pin})));assert.equal(response.status,503);assert.equal(reads,0);
});
