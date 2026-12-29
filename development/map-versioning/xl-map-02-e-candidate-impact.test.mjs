import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {reviewCandidateImpact,createCandidateImpactSelection} from './xl-map-02-e-candidate-impact.mjs';
import {createPlanningDashboardHandler} from './xl-map-02-e-planning-dashboard.mjs';
const h=x=>createHash('sha256').update(x).digest('hex');
test('actual A/D original school candidate, scoped review HTTP and ancestor-only rollback',{skip:!process.env.XL_MAP_E_IMPACT_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_IMPACT_FIXTURE);
 const a=JSON.parse(readFileSync(f.aSource,'utf8')),manifestJson=readFileSync(f.dDir+'/manifest.json','utf8');
 assert.equal(h(manifestJson),f.expectedArchive);const m=JSON.parse(manifestJson),ref=m.districts.find(x=>x.districtId===a.districtId);
 const {readDistrictArchive}=await import('./xl-map-02-d-plan-archive.mjs');
 const d=readDistrictArchive(readFileSync(f.dDir+'/'+a.districtId+'.json','utf8'),ref.digest);assert.ok(d);
 const plan=d.plans.find(p=>p.id===a.id);assert.ok(plan);assert.deepEqual(plan.sourceFootprintRectWorld,a.originalRectWorld);
 assert.equal(plan.unplacedAlternative.widthM,a.proposedRectWorld[2]/24);assert.equal(plan.unplacedAlternative.depthM,a.proposedRectWorld[3]/24);
 const reference={revision:a.sourceRevision,districtId:a.districtId,buildingId:a.id,ownerReferenceDigest:a.requestDigest,archiveDigest:ref.digest,placement:'unplaced-alternative'};
 // Binds original A's independently validated fixture to D's actual archive.
 const verifyOwnerReference=q=>JSON.stringify(q)===JSON.stringify(reference)&&a.activationEligible===false&&a.rightsRevision==='unavailable-planning-only';
 const readBuildingPlan=q=>({scope:'isolated-plan-building-v1',districtId:d.districtId,revision:d.mapRevision,archiveDigest:ref.digest,buildingId:plan.id,placement:q.placement,plan,actualWalkabilityVerified:false,formalWriteAuthorized:false});
 const impact=await reviewCandidateImpact({reference,revision:a.sourceRevision,verifyOwnerReference,readBuildingPlan});assert.ok(impact);
 assert.equal(impact.before.sourceFootprintM2,152.75);assert.equal(impact.after.candidateFootprintM2,245);assert.equal(impact.comparableDelta.footprintM2,92.25);assert.equal(impact.comparableDelta.grossM2,null);assert.equal(impact.after.capacityScenario,null);
 assert.equal(await reviewCandidateImpact({reference:{...reference,ownerReferenceDigest:'0'.repeat(64)},revision:a.sourceRevision,verifyOwnerReference,readBuildingPlan}),null);
 const journal=createCandidateImpactSelection({revision:a.sourceRevision}),before=journal.readGroup('YD'),unaffected=journal.readGroup('YD-BC-01-D01');
 const changed=journal.select(impact);assert.deepEqual(changed,[a.districtId,'YD-XL-XLC','YD-XL','YD']);assert.equal(journal.readGroup('YD').selectedScenarioCount,1);assert.deepEqual(journal.readGroup('YD-BC-01-D01'),unaffected);
 assert.throws(()=>journal.rollback(a.id,'0'.repeat(64)),/stale/);journal.rollback(a.id,impact.digest);assert.deepEqual(journal.readGroup('YD'),before);
 const pin={revision:a.sourceRevision,mapManifestDigest:'a'.repeat(64),baseProofDigest:'b'.repeat(64),specializedManifestDigest:f.expectedArchive,residentialExportDigest:'c'.repeat(64)};
 let reads=0;
 const handler=createPlanningDashboardHandler({authorize:(req,s)=>req.headers.get('Authorization')==='Bearer fixture'&&s.districtId===a.districtId,readCurrentPin:()=>pin,readDistrict:()=>null,readResidential:()=>null,readImpact:q=>{reads++;return q.ownerReferenceDigest===a.requestDigest?impact:null}});
 const q=new URLSearchParams({...pin,districtId:a.districtId,candidateDigest:a.requestDigest}),url='http://localhost/candidate-planning-capacity/impact?'+q,headers={Authorization:'Bearer fixture'};
 assert.equal((await handler(new Request(url))).status,403);assert.equal(reads,0);const res=await handler(new Request(url,{headers}));assert.equal(res.status,200);assert.deepEqual(await res.json(),{...impact,pin}); const visual=await handler(new Request(url.replace('/impact?','/impact/preview?'),{headers}));assert.equal(visual.status,200);const markup=await visual.text();assert.match(markup,/原占地与候选占地/);assert.match(markup,/正式容量/);assert.match(markup,/未知/);
 if(process.env.CHROMIUM_PATH){
 const server=createServer(async(req,res)=>{const result=await handler(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers}));res.writeHead(result.status,Object.fromEntries(result.headers));res.end(await result.text());});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:headers});
  const result=await page.goto('http://127.0.0.1:'+server.address().port+'/candidate-planning-capacity/impact/preview?'+q);assert.equal(result.status(),200);
  assert.equal(await page.locator('h1').textContent(),'建筑候选影响对照');assert.equal(await page.locator('.mapped').count(),1);assert.equal(await page.locator('.candidate').count(),1);
  const row=await page.getByRole('row').filter({hasText:'占地㎡'}).textContent();assert.match(row,/152.75.*245.*92.25/);
  assert.ok(await page.getByRole('link',{name:'返回本区容量看板'}).getAttribute('href').then(x=>x.includes('districtId='+a.districtId)));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();
 }}finally{await browser.close()}
 }finally{await new Promise(r=>server.close(r))}
 }
 console.log(JSON.stringify({building:a.id,district:a.districtId,before:impact.before,after:impact.after,delta:impact.comparableDelta,changedGroups:changed}));
});
test('impact rejects missing owner proof and no records enter the shadow selection',async()=>{
 assert.equal(await reviewCandidateImpact({}),null);const j=createCandidateImpactSelection({revision:'x'});assert.throws(()=>j.select({}),/wrong impact/);
});
