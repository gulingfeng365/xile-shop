import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {createDistrictOwnerReviewSource,createDistrictOwnerReviewHandler,createOwnerReadinessEvidenceReader,createNewHousingReadinessContext} from './xl-map-02-e-owner-review-report.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('actual A/D/B review plus C new-housing blocked proposal; no approval or new address',{skip:!process.env.XL_MAP_E_REVIEW_FIXTURE},async()=>{
 const f=JSON.parse(process.env.XL_MAP_E_REVIEW_FIXTURE),d=JSON.parse(readFileSync(f.dReview,'utf8')),c=JSON.parse(readFileSync(f.cReview,'utf8')),revision=d.revision,districtId=d.districtId;
 assert.equal(c.proposal.districtId,districtId);assert.equal(c.proposal.sourcePin.sourceRevision,revision);
 const {reviewNewHousingPlacement}=await import(pathToFileURL(f.cModule).href);
 assert.deepEqual(await reviewNewHousingPlacement(c.proposal),c.blockedReceipt);assert.equal(c.blockedReceipt.status,'blocked-unplaced');
 assert.equal(h(c.source.geometry),c.source.geometryDigest);assert.equal(c.source.geometryDigest,c.proposal.sourceGeometryDigest);
 const records={
  'D-existing-building':{impact:d.impact,aObject:d.aObject,roadReview:d.roadReview},
  'B-road-dependency':{roadReview:d.roadReview},
  'C-new-residential-site':{proposal:c.proposal,review:c.blockedReceipt}
 };
 const refs=Object.entries(records).map(([kind,record])=>({kind,districtId,revision,objectId:kind==='C-new-residential-site'?c.proposal.sourceSiteId:d.impact.buildingId,ownerReferenceDigest:kind==='C-new-residential-site'?c.proposal.proposalDigest:d.impact.ownerReferenceDigest,referenceDigest:h(record)}));
 const pin={revision,manifestDigest:c.proposal.sourcePin.manifestDigest,mapShardDigest:c.proposal.sourceShardDigest,reviewSetDigest:h(refs),ownerSourceDigest:h([d.sourcePins,c.sourcePins])};
 let context=null;if(f.cNewExport){
  const {verifyNewHousingImpactExport}=await import(pathToFileURL(f.cNewModule).href);context=createNewHousingReadinessContext({verifyNewHousingImpactExport});
  const exported=JSON.parse(readFileSync(f.cNewExport,'utf8'));assert.equal(context.refresh(exported,f.cNewDigest).changed.length,296);assert.equal(context.refresh(exported,f.cNewDigest).unchanged.length,296);
  const cNew=context.readDistrict({districtId,pin:{...pin,newHousingExportDigest:f.cNewDigest}});assert.equal(cNew.reviewedCandidatePlacements,0);assert.equal(cNew.candidateResidentialUnits,0);assert.equal(cNew.candidateBeds,0);assert.equal(cNew.actualAvailable,null);assert.equal(cNew.actualNewAddresses,null);
 }
 let activeRefs=refs,current=pin,bad=false;
 const source=createDistrictOwnerReviewSource({revision,readReferences:()=>activeRefs,readRecord:r=>bad?{...records[r.kind],roadReview:null}:records[r.kind],verifyOwnerReference:(r,x)=>r.referenceDigest===h(x)&&refs.some(q=>q.kind===r.kind&&q.ownerReferenceDigest===r.ownerReferenceDigest)});
 const first=await source.readDistrict({districtId,pin});assert.ok(first);assert.equal(first.items.length,3);assert.equal(first.reviewTasks.length,10);assert.equal(first.activationEligible,false);
 const newHousing=first.items.find(x=>x.kind==='C-new-residential-site');assert.equal(newHousing.stages.addressAndLand.reason,'new-housing-owner-readers-unavailable');assert.equal(newHousing.candidateScenario.approvedOrPlaced,false);assert.equal(newHousing.candidateScenario.designCandidateHouseholds,4);assert.equal(newHousing.candidateScenario.designCandidateBeds,7);assert.equal(newHousing.candidateScenario.actualResidentialCapacity,null);
 const dReview=first.items.find(x=>x.kind==='D-existing-building');assert.equal(dReview.stages.traffic.reason,'cross-tile-owner-unknown');assert.equal(dReview.candidateScenario.originalFootprintM2,152.75);assert.equal(dReview.candidateScenario.actualCapacity,null);assert.ok(dReview.objectLink.snapshotDigest);
 const road=first.items.find(x=>x.kind==='B-road-dependency');assert.equal(road.candidateScenario,null);assert.equal(road.stages.traffic.status,'blocked-or-incomplete');
 assert.deepEqual(await source.readDistrict({districtId,pin}),first);assert.equal(source.stats().recordReads,3);
 // Owner reference version change with unavailable matching record must fail
 // closed, never expose previously cached stage as current.
 activeRefs=refs.map((r,i)=>i===0?{...r,referenceDigest:'0'.repeat(64)}:r);const wrongPin={...pin,reviewSetDigest:h(activeRefs)};bad=true;assert.equal(await source.readDistrict({districtId,pin:wrongPin}),null);assert.equal(await source.readDistrict({districtId,pin}),null);
 activeRefs=refs;bad=false;assert.deepEqual(await source.readDistrict({districtId,pin}),first);
 activeRefs=refs.filter(r=>r.kind!=='C-new-residential-site');const withoutC={...pin,reviewSetDigest:h(activeRefs)};const beforeRemove=source.stats().recordReads;const removed=await source.readDistrict({districtId,pin:withoutC});assert.equal(removed.items.length,2);assert.equal(source.stats().recordReads,beforeRemove);activeRefs=refs;assert.deepEqual(await source.readDistrict({districtId,pin}),first);assert.equal(source.stats().recordReads,beforeRemove+1);
 const readiness=createOwnerReadinessEvidenceReader({readDistrictReport:source.readDistrict,readCurrentPin:()=>current,readNewHousingContext:context?context.readDistrict:null});
 const dEvidence=await readiness({districtId,objectId:d.impact.buildingId,ownerReferenceDigest:d.impact.ownerReferenceDigest,expectedReportDigest:first.digest,pin});assert.equal(dEvidence.candidateStageCount,2);assert.equal(dEvidence.formalApproval,false);assert.equal(dEvidence.allFormalReceiptsVerified,false);assert.equal(dEvidence.activationEligible,false);
 assert.equal(await readiness({districtId,objectId:d.impact.buildingId,ownerReferenceDigest:'0'.repeat(64),expectedReportDigest:first.digest,pin}),null);
 if(context){
  const cPin={...pin,newHousingExportDigest:f.cNewDigest};current=cPin;const cReport=await source.readDistrict({districtId,pin:cPin});
  const cEvidence=await readiness({districtId,objectId:c.proposal.sourceSiteId,ownerReferenceDigest:c.proposal.proposalDigest,expectedReportDigest:cReport.digest,pin:cPin});assert.ok(cEvidence);assert.equal(cEvidence.candidateReferenceType,'original-development-source-id-not-new-registered-address');assert.equal(cEvidence.newHousingReviewedCandidateContext.candidateResidentialUnits,0);assert.equal(cEvidence.newHousingReviewedCandidateContext.actualAvailable,null);assert.equal(cEvidence.formalApproval,false);current=pin;
  await source.readDistrict({districtId,pin});
 }
 console.log(JSON.stringify({readinessEvidenceDigest:dEvidence.evidenceDigest,reportDigest:first.digest,ownerReferenceDigest:d.impact.ownerReferenceDigest,reportPin:pin}));
 const handler=createDistrictOwnerReviewHandler({authorize:(req,q)=>req.headers.get('Authorization')==='Bearer scoped'&&q.districtId===districtId,readCurrentPin:()=>current,readDistrict:source.readDistrict});
 const server=createServer(async(req,res)=>{const r=await handler(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const origin='http://127.0.0.1:'+server.address().port,query=new URLSearchParams({districtId,...pin}),url=origin+'/candidate-owner-review?'+query,headers={Authorization:'Bearer scoped'};
 assert.equal((await fetch(url)).status,403);const res=await fetch(url,{headers});assert.equal(res.status,200);assert.deepEqual(await res.json(),first);
 const exp=await fetch(url.replace('review?','review/export?'),{headers});assert.equal(exp.status,200);assert.match(exp.headers.get('content-disposition'),/attachment/);assert.deepEqual(await exp.json(),first);
 if(process.env.CHROMIUM_PATH){const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const page=await browser.newPage({viewport,extraHTTPHeaders:headers});assert.equal((await page.goto(url.replace('review?','review/preview?'))).status(),200);assert.equal(await page.locator('article').count(),3);const text=await page.locator('body').textContent();assert.match(text,/new-housing-owner-readers-unavailable/);assert.match(text,/cross-tile-owner-unknown/);assert.match(text,/正式审批与发布/);assert.match(text,/未获授权/);assert.equal(await page.getByRole('link',{name:'查看A原候选对象'}).count(),1);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.close();
 }}finally{await browser.close()}}
 current=wrongPin;assert.equal((await fetch(url,{headers})).status,409);
 }finally{await new Promise(r=>server.close(r));}
 console.log(JSON.stringify({districtId,items:first.items.map(x=>({kind:x.kind,id:x.objectId,stages:Object.fromEntries(Object.entries(x.stages).map(([k,s])=>[k,s.status]))})),tasks:first.reviewTasks.length,readStats:source.stats(),candidateHousing:newHousing.candidateScenario}));
});
test('report source requires owner-verifiable readers',()=>assert.throws(()=>createDistrictOwnerReviewSource({}),/owner/));
