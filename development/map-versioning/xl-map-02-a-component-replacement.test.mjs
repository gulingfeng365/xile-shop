import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {manifest,map,base,owner,physical,pin} from './xl-map-02-a-object-delta-fixture.mjs';
import {shadowObjectValueDigest} from './xl-map-02-a-object-delta.mjs';
import {createCandidateComponentTopology} from './xl-map-02-a-component-topology.mjs';
import {candidateComponentPublicGeometry,componentEvidenceStatus} from './xl-map-02-a-component-public.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {adaptDevelopmentObjects} from './xl-map-02-a-registry-sources.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {exportPublicRegistryArchive,openPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {initialRegistryLifecyclePin,openPublicRegistryLifecycle} from './xl-map-02-a-registry-lifecycle.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
import {createCandidateRegistryEditorBridge} from './xl-map-02-a-registry-editor-binding.mjs';
import {createSpatialComparisonSource} from './xl-map-02-a-spatial-comparison.mjs';
import {createMapManifestReader} from './xl-map-02-a-manifest.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('same real original public development-site ID retains original door and footprint in two-component isolated replacement, 295 unchanged',async()=>{
 const directory=fs.mkdtempSync('/tmp/xl-map-02-a-registry-'),journalDir=fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
 let journal,lifecycle;
 try{
   // Separate actual source category run; no omitted full repeated scene in
   // the companion 22,654-object cross-seam test; avoid holding a third full
   // map and browser in one process.
   const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision:manifest.sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
   const catalogues=[adaptDevelopmentObjects(districtSites.map(s=>resolver.resolveMapObject({...pin,id:s.id})),{sourceRevision:manifest.sourceRevision,sourceCommit:manifest.sourceRevision})];
   const original=createPublicMapRegistry({manifest,catalogues,verifyCatalogue:c=>catalogues.includes(c)}),old=exportPublicRegistryArchive({directory,registry:original});
   assert.equal(original.summary(original.pin()).counts['development-site'],252);
   const existing=physical[0],[ox,oy,ow,oh]=existing.geometry.stopBox,components=[
     {componentId:existing.id+'/original',sourceObjectId:existing.id,rectangle:[ox,oy,ow,oh],declaredDistricts:existing.districtIds},
     {componentId:existing.id+'/test-strip',sourceObjectId:existing.id,rectangle:[ox+ow,oy,24,oh/2],declaredDistricts:existing.districtIds}
   ];
   const p=createCandidateComponentTopology(manifest).checkComponents({components,declaredDistricts:existing.districtIds,originalEntrance:existing.geometry.entrance,originalFootprint:existing.geometry.stopBox});
   assert.equal(p.candidateTopologyVerified,true,p.reason);
   const replacement={...existing,geometry:{type:'owner-rectilinear-components',entrance:existing.geometry.entrance,components,connectivity:'connected',
     componentGeometryDigest:p.componentGeometryDigest,originalFootprint:existing.geometry.stopBox,entrancePolicy:'declared-district-only'},evidenceDigest:hash({isolatedReplacement:existing.id,proof:p.componentGeometryDigest})};
   const cats=catalogues.map(c=>structuredClone(c)),row=cats[0].records.find(r=>r.id===existing.id);
   row.geometry=candidateComponentPublicGeometry(replacement.geometry);row.evidenceStatus=componentEvidenceStatus;
   const next=createPublicMapRegistry({manifest,catalogues:cats,verifyCatalogue:c=>cats.includes(c)}),archive=exportPublicRegistryArchive({directory,registry:next});
   const journalPin=initialObjectJournalPin(base.snapshotDigest),verifyOwnerRecord=(r,c)=>owner(r,c)||c.operation==='replace-physical-geometry'&&shadowObjectValueDigest(r)===shadowObjectValueDigest(replacement);
   journal=openShadowObjectJournal({directory:journalDir,manifest,baseSnapshot:base,verifyOwnerRecord,expectedJournalPin:journalPin});
   const stage=journal.stage({expectedJournalPin:journalPin,requestId:'same-stable-source-component-edit',expectedBaseDigest:base.snapshotDigest,declaredDistricts:existing.districtIds,
     operations:[{operation:'replace-physical-geometry',id:existing.id,expectedObjectDigest:base.objects.find(o=>o.id===existing.id).objectDigest,record:replacement}]}).receipt;
   const mapping={kind:'development-site',id:existing.id,beforeRecordDigest:original.readObject({...original.pin(),kind:'development-site',id:existing.id}).recordDigest,
     afterRecordDigest:next.readObject({...next.pin(),kind:'development-site',id:existing.id}).recordDigest};
   lifecycle=openPublicRegistryLifecycle({directory,initialArchiveDigest:old.archiveDigest,expectedLifecyclePin:initialRegistryLifecyclePin(old.archiveDigest)});
   const bridge=createCandidateRegistryEditorBridge({directory,journal,lifecycle,authorize:()=>true,verifyOwnerArchive:()=>true,
     resolveOwnerArchive:()=>({candidateArchiveDigest:archive.archiveDigest,mappings:[mapping],ownerEvidenceDigest:hash(mapping)})});
   const prepared=await bridge.prepare({stageId:stage.stageId});assert.equal(prepared.proof.componentMappings[0].id,existing.id);
   const bound=await bridge.commit({bindingDigest:prepared.bindingDigest}),m=createMapManifestReader(manifest);
   const oldReader=openPublicRegistryArchive({directory,expectedArchiveDigest:old.archiveDigest});
   const overlay=createSpatialComparisonSource({directory,registryBinding:bridge,readMapManifest:m.readMapManifest,readMapShard:m.readMapShard,readPublicRegistry:()=>oldReader,authorize:()=>true});
   const projection=await overlay.readBound({version:'original',pin:original.pin(),districtId:existing.districtIds[0]},{bindingDigest:bound.bindingDigest,kind:'development-site',id:existing.id});
   assert.equal(projection.original.id,existing.id);assert.equal(projection.candidate.id,existing.id);assert.equal(projection.unchangedDistrictCount,295);assert.equal(projection.original.sourceRectangleM2,ow*oh/576);
   assert.ok(projection.candidate.componentAreaM2>projection.original.sourceRectangleM2);assert.equal(projection.candidate.formalTopologyVerified,false);
   assert.deepEqual(journal.readObject({snapshotDigest:stage.rollbackSnapshotDigest,id:existing.id}).geometry,existing.geometry);
   assert.equal(projection.actualRights,null);assert.equal(projection.activationEligible,false);assert.equal(projection.formalNavigationChanged,false);
   console.log(JSON.stringify({originalStableId:existing.id,originalM2:projection.original.sourceRectangleM2,candidateM2:projection.candidate.componentAreaM2,
     actualSourceDevelopmentSites:252,changedDistrict:existing.districtIds[0],unchangedDistricts:295}));
 }finally{journal?.close();lifecycle?.close();fs.rmSync(directory,{recursive:true,force:true});fs.rmSync(journalDir,{recursive:true,force:true})}
});
