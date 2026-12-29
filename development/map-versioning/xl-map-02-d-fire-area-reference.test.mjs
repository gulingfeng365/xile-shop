import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {verifyFireAreaReferencePdf,buildFireAreaReferenceScreen,readFireAreaReferenceDistrict} from './xl-map-02-d-fire-area-reference.mjs';
const f=JSON.parse(process.env.XL_MAP_D_FIRE_REFERENCE_FIXTURE??'null');
test('official ADB exact PDF area factor reference on national original candidate rooms; no actual exit clearance or occupancy',{skip:!f},async()=>{
 const pdf=readFileSync(f.pdf),table=execFileSync('pdftotext',['-layout','-f','206','-l','208',f.pdf,'-'],{encoding:'utf8'}),reference=verifyFireAreaReferencePdf(pdf,table);
 assert.ok(reference);assert.equal(reference.ordinaryShopSalesM2PerPerson,2);assert.equal(reference.factoryProductionM2PerPerson,5);assert.equal(reference.storageWarehouseM2PerPerson,30);assert.equal(verifyFireAreaReferencePdf(pdf,'2 5 30'),null);assert.equal(verifyFireAreaReferencePdf(Buffer.from('fake'),table),null);
 assert.match(execFileSync('pdfinfo',[f.pdf],{encoding:'utf8'}),/^Pages:\s+248$/m);
 const input={manifestJson:readFileSync(f.dir+'/manifest.json','utf8'),expectedManifestDigest:f.digest,reference,readArchive:q=>readFileSync(f.dir+'/'+q.districtId+'.json','utf8')};
 if(f.output)mkdirSync(f.output,{recursive:true});
 const totals={},sourceIds=new Set();
 const manifest=await buildFireAreaReferenceScreen({...input,writeDistrict:d=>{
  for(const p of d.rows){assert.equal(p.actualLegalFireCompliance,null);assert.equal(p.actualOccupancy,null);assert.equal(p.actualEmployment,null);assert.equal(p.actualStorageCapacity,null);assert.equal(p.actualCustomerCapacity,null);sourceIds.add(p.sourceBuildingId);
   for(const r of p.rooms){assert.equal(r.actualEgressPathCapacity,null);assert.equal(r.actualFixedStructureExcludedAreaM2,null);assert.equal(r.referenceAreaOnlyPersons,r.candidateFunctionalAreaM2/r.referenceM2PerPerson);const x=totals[r.referenceClassification]??{rooms:0,areaM2:0,referenceAreaOnlyPersons:0};x.rooms++;x.areaM2+=r.candidateFunctionalAreaM2;x.referenceAreaOnlyPersons+=r.referenceAreaOnlyPersons;totals[r.referenceClassification]=x;}}
  if(f.output)writeFileSync(f.output+'/'+d.districtId+'.json',JSON.stringify(d));
 }});
 assert.equal(manifest.districts.length,296);assert.equal(sourceIds.size,127);
 assert.deepEqual(totals['ordinary-shop-sales'],{rooms:4,areaM2:480,referenceAreaOnlyPersons:240});assert.deepEqual(totals['factory-production'],{rooms:63,areaM2:15120,referenceAreaOnlyPersons:3024});assert.deepEqual(totals['storage-warehousing'],{rooms:126,areaM2:15120,referenceAreaOnlyPersons:504});
 if(f.output){const d=manifest.districts.find(d=>d.sourceFacilities),q={manifest,expectedManifestDigest:manifest.digest,districtId:d.districtId,json:readFileSync(f.output+'/'+d.districtId+'.json','utf8')};assert.ok(readFireAreaReferenceDistrict(q));assert.equal(readFireAreaReferenceDistrict({...q,expectedManifestDigest:'0'.repeat(64)}),null);writeFileSync(f.output+'/manifest.json',JSON.stringify(manifest))}
 console.log(JSON.stringify({digest:manifest.digest,referenceDigest:reference.referenceDigest,sourceBuildings:sourceIds.size,sourceDistricts:manifest.districts.filter(d=>d.sourceFacilities).length,totals}));
});
