import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {manifest,map,pin} from './xl-map-02-a-object-delta-fixture.mjs';
import {districtSites} from '../../site/city2d-development.js';
import {createDevelopmentMapObjectResolver} from './xl-map-02-a-objects.mjs';
import {createPublicMapRegistry,comparePublicRegistryRevisions} from './xl-map-02-a-public-registry.mjs';
import {readSourceRoadCatalogue,readSourceTransitMarkers,adaptDevelopmentObjects,adaptNonresidentialSurvey} from './xl-map-02-a-registry-sources.mjs';
import {createPublicRegistryHttpHandler} from './xl-map-02-a-registry-http.mjs';
const sourceRevision=manifest.sourceRevision;
const resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
const development=adaptDevelopmentObjects(districtSites.map(x=>resolver.resolveMapObject({...pin,id:x.id})),{sourceCommit:sourceRevision,sourceRevision});
const roads=readSourceRoadCatalogue(manifest);
const transit=readSourceTransitMarkers(map,{sourceRevision});
const d=JSON.parse(fs.readFileSync(new URL('./xl-map-02-a-d-school-fixture.json',import.meta.url)));
const tile=map.at(...d.originalMarkerWorld),lot=tile.lots.find(x=>x.plotId===d.id);
assert.deepEqual([tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint],d.originalRectWorld);
const school=adaptNonresidentialSurvey({scope:'source-map-atlas-catalogues-and-design-settlement-samples-only',districts:[{district:d.districtId,buildings:[{
 id:d.id,use:'education',footprintRectWorld:d.originalRectWorld,originalDoorWorld:d.originalMarkerWorld}]}]},{sourceCommit:d.sourceDCommit,sourceRevision});
const all=[roads,transit.catalogue,development,school],owner=c=>all.includes(c),registry=createPublicMapRegistry({manifest,catalogues:all,verifyCatalogue:owner});
const query=registry.pin();
test('nationwide admin, source roads, actual public transit markers and existing development stable IDs',()=>{
 const summary=registry.summary(query);assert.equal(summary.districtCount,296);
 assert.equal(summary.counts['admin-state'],12);assert.equal(summary.counts['admin-city'],63);assert.equal(summary.counts['admin-district'],296);
 assert.equal(summary.counts['road-segment'],415);assert.equal(summary.counts['development-site'],252);
 assert.equal(transit.coverage.sourceRows,21019);assert.equal(transit.coverage.verifiedMarkers,21615);assert.equal(transit.coverage.unverified.noMarker,1387);
 assert.equal(summary.counts['bus-stop'],19632);assert.equal(summary.counts['metro-station'],1953);
 assert.equal(summary.counts['rail-station'],10);assert.equal(summary.counts['airport-terminal'],20);
 for(const s of manifest.shards){
   const page=registry.readDistrict({...query,districtId:s.districtId,kind:'admin-district'});
   assert.equal(page.total,1);assert.equal(page.records[0].id,s.districtId);
   const record=registry.readObject({...query,kind:'admin-district',id:s.districtId});
   assert.equal(record.formalRights,null);assert.equal(record.activationEligible,false);
 }
 for(const r of transit.catalogue.records){
   const o=registry.readObject({...query,id:r.id,kind:r.kind});
   assert.deepEqual(o.geometry,r.geometry);assert.equal(o.operatingStatus,null);
 }
 assert.equal(registry.inspectId({...query,id:d.id}).status,'ambiguous-kind');
 assert.deepEqual(registry.inspectId({...query,id:d.id}).kinds,['building','public-entrance']);
 assert.equal(registry.readObject({...query,id:d.id}),null);
 assert.equal(registry.readObject({...query,id:d.id+'#101',kind:'building'}),null);
 assert.equal(registry.readObject({...query,id:d.id,kind:'building',registryDigest:'wrong'}),null);
 console.log(JSON.stringify({counts:summary.counts,unassigned:summary.unassignedRecords,sourceTransitCoverage:transit.coverage}));
});
test('same kind ID exact corroboration, geometry disagreement and old/new coverage do not rename/delete formal rights',()=>{
 const actual=school.records.find(r=>r.kind==='building');
 const copy={...school,owner:'fixture-other-public-owner',scope:'fixture-corroboration',records:[structuredClone(actual)]};
 let r=createPublicMapRegistry({manifest,catalogues:[school,copy],verifyCatalogue:()=>true});
 assert.equal(r.readObject({...r.pin(),kind:'building',id:d.id}).claims.length,2);
 copy.records[0].geometry.coordinates[0]+=1;
 r=createPublicMapRegistry({manifest,catalogues:[school,copy],verifyCatalogue:()=>true});
 assert.equal(r.readObject({...r.pin(),kind:'building',id:d.id}).status,'ambiguous-owner-geometry-or-district');
 const before=createPublicMapRegistry({manifest,catalogues:[school],verifyCatalogue:()=>true});
 const after=createPublicMapRegistry({manifest,catalogues:[copy],verifyCatalogue:()=>true});
 const changes=comparePublicRegistryRevisions(before,after).changes;
 assert.equal(changes.find(c=>c.kind==='building'&&c.id===d.id).status,'geometry-revised-same-id');
 assert.equal(changes.find(c=>c.kind==='public-entrance'&&c.id===d.id).status,'missing-from-new-source-coverage');
 assert.ok(changes.every(c=>!c.formalRemoval));
 assert.throws(()=>createPublicMapRegistry({manifest,catalogues:[{...school,records:[actual,actual]}],verifyCatalogue:()=>true}),/Duplicate same-owner/);
 assert.throws(()=>createPublicMapRegistry({manifest,catalogues:[school],verifyCatalogue:()=>false}),/owner evidence/);
});
async function withServer(handler,run){
 const server=http.createServer(async(req,res)=>{
   try{const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));
     res.writeHead(r.status,Object.fromEntries(r.headers));res.end(r.body?Buffer.from(await r.arrayBuffer()):undefined);}
   catch{res.writeHead(500);res.end('test adapter failure')}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 try{return await run('http://127.0.0.1:'+server.address().port)}
 finally{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()))}
}
test('public registry real HTTP requires kind/id and exact version, rechecks 304 and district authorization',async()=>{
 let permitted=true,postDistrict=true,calls=0;
 const wrapped={...registry,readObject(q){calls++;return registry.readObject(q)}};
 const handler=createPublicRegistryHttpHandler(wrapped,{authorize:(request,s)=>permitted&&request.headers.get('authorization')==='Bearer registry-fixture'&&
   (s.phase!=='after-read'||postDistrict)});
 await withServer(handler,async origin=>{
   const auth={'authorization':'Bearer registry-fixture'},q=new URLSearchParams(query);
   const url=origin+'/shadow-registry/object?'+q+'&kind=building&id='+d.id;
   const get=(u,h=auth)=>fetch(u,{headers:h});
   assert.equal((await get(url,{})).status,403);assert.equal(calls,0);
   const res=await get(url);assert.equal(res.status,200);const body=await res.json(),tag=res.headers.get('etag');
   assert.equal(body.id,d.id);assert.equal(body.kind,'building');assert.equal(body.formalRights,null);assert.equal(calls,1);
   assert.equal((await get(url,{...auth,'if-none-match':tag})).status,304);assert.equal(calls,2);
   postDistrict=false;const denied=await get(url,{...auth,'if-none-match':tag});assert.equal(denied.status,403);assert.equal(denied.headers.get('etag'),null);
   postDistrict=true;
   const inspect=await get(origin+'/shadow-registry/inspect-id?'+q+'&id='+d.id);assert.equal((await inspect.json()).status,'ambiguous-kind');
   assert.equal((await get(url.replace(query.registryDigest,'f'.repeat(64)))).status,409);
   assert.equal((await get(url+'%23101')).status,400);
   const page=await get(origin+'/shadow-registry/district?'+q+'&districtId='+d.districtId+'&limit=5');
   assert.equal(page.status,200);const value=await page.json();assert.equal(value.records.length,5);assert.equal(value.nextOffset,5);
   assert.equal((await get(origin+'/shadow-registry/district?'+q+'&districtId='+d.districtId+'&limit=999')).status,404);
   permitted=false;
   assert.equal((await get(url,{...auth,'if-none-match':tag})).status,403);
 });
});
