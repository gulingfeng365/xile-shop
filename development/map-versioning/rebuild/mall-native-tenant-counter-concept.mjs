// Original R1260 mall tenant checkout furniture concept only. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export async function auditOriginalMallTenantCounterConcept({mapRoot,entry,nativeDir,priorSanitaryBytes}){
 assert.equal(typeof entry,'string');assert.equal(sha(entry),actualEntryPin);for(const [file,digest] of Object.entries(actualNativePins))assert.equal(sha(fs.readFileSync(resolve(nativeDir,file))),digest,'actual R1260 native '+file);
 const names=Object.keys(actualFloorPins),raw=Object.fromEntries(names.map(n=>{
  if(n==='city2d-grid.js'||n==='city2d-nation-data.js')return [n,fs.readFileSync(resolve(nativeDir,n),'utf8')];
  const p=JSON.stringify('/'+n)+':"',a=entry.indexOf(p);assert.ok(a>=0&&entry.indexOf(p,a+1)===-1);const z=a+p.length,e=entry.indexOf('"',z);
  return [n,gunzipSync(Buffer.from(entry.slice(z,e),'base64')).toString('utf8')];
 }));
 for(const n of names)assert.equal(sha(raw[n]),actualFloorPins[n],n);
 // readBlock is pure original signed source. Native district and block
 // layout exact complete code equivalent after removing cache query suffix.
 const norm=s=>s.replace(/\?v=[^'"]+(?=['"])/g,'');
 for(const n of ['city2d-rebuild-district.js','city2d-rebuild-block.js','city2d-grid.js','city2d-nation-data.js']){
  const older=fs.readFileSync(new URL('../../../site/'+n,import.meta.url),'utf8'),actual=fs.readFileSync(resolve(nativeDir,n),'utf8');assert.equal(norm(older),norm(actual),'original geometry source mismatch '+n);
 }
 const u=new Map(),toURI=n=>{if(u.has(n))return u.get(n);let src=raw[n];assert.ok(src,'missing static dependency '+n);
  // Only native pure floor layout, collision mesh and route functions are
  // loaded; not input or creation of a visit, pose, actor, network or game.
  if(n==='city2d-rebuild-floor.js'){const e=src.indexOf('// Stop just before first contact.');assert.ok(e>0);src=src.slice(0,e)+'\nexport {floor,planRoute};\n';}
  src=src.replace(/from '\.\/([^?'\n]+)(?:\?[^']+)?'/g,(m,k)=>"from '"+toURI(k)+"'");const uri='data:text/javascript;base64,'+Buffer.from(src).toString('base64');u.set(n,uri);return uri;};
 const {floor,planRoute}=await import(toURI('city2d-rebuild-floor.js')), {housingFloor}=await import(toURI('city2d-rebuild-housing.js')), {serviceFloor}=await import(toURI('city2d-rebuild-services.js')), {floorClear,clip}=await import(toURI('city2d-rebuild-physics.js')), {fromFloor,toFloor}=await import(toURI('city2d-rebuild-block.js'));
 const {measureFloor}=await import(toURI('city2d-rebuild-area.js')); const {overlaps}=await import(toURI('city2d-rebuild-block.js'));



 const priorSHA='72c5f3065e8a928a081c7d5f30ff3022101916e2aabe8945e9e9ec5ff94cc729';assert.ok(priorSanitaryBytes instanceof Uint8Array&&sha(priorSanitaryBytes)===priorSHA,'exact #2688 original mall sanitary draft');
 const prior=JSON.parse(priorSanitaryBytes);assert.equal(prior.originalTenantAuthorityChanged,false);assert.equal(prior.mayActivate,false);assert.equal(prior.formalWriteAuthorized,false);const priorBy=new Map(prior.rows.map(r=>[r.specDigest,r]));assert.equal(priorBy.size,4);
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),specs=new Map(),districtRows=[];
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id),counts=new Map(),perSpec=[];
  for(const p of sh.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){const i=code<0?sh.legacy[-code-1][1]:code;if(sh.specs[i]?.kind==='service'&&sh.specs[i].type==='multi-tenant-shopping-centre')counts.set(i,(counts.get(i)??0)+1);}
  for(const [i,n] of counts){const spec=sh.specs[i],k=JSON.stringify(spec),r=specs.get(k)??{spec,buildings:0,districts:0};r.buildings+=n;r.districts++;specs.set(k,r);perSpec.push({specDigest:sha(k),buildings:n});}if(perSpec.length)districtRows.push({district:ref.id,specs:perSpec});
 }
 assert.equal(specs.size,4);assert.equal([...specs.values()].reduce((n,r)=>n+r.buildings,0),156);
 const state=p=>({plan:p,solids:[...p.walls,...p.fixtures.map(f=>f.rect)]}),cached=new Map();
 const route=(spec,s,u,v)=>!!u&&!!v&&floorClear(spec,s.plan,u)&&floorClear(spec,s.plan,v)&&!!planRoute(spec,s,u,v)&&!!planRoute(spec,s,v,u);
 const probes=f=>{const [u,v,w,h]=f.rect,p=[];for(const t of [.2,.5,.8])p.push([u-10,v+h*t],[u+w+10,v+h*t],[u+w*t,v-10],[u+w*t,v+h+10]);return p;};
 function inspect(spec,level,related){
  const old=serviceFloor(spec,level),tenants=old.rooms.filter(r=>r.kind==='tenant'),anchor=level===1?old.entry:old.core,added=[],tenantRows=[];
  assert.equal(tenants.length,level===1?4:6);assert.equal(related.level,level);assert.equal(related.originalTenants,tenants.length);
  const relatedFixtures=related.addedFixtures;
  for(const r of tenants){const [x,y,w,h]=r.rect,north=r.door[1]>y+h/2,oldShelves=old.fixtures.filter(f=>f.room===r.id);
   assert.equal(w,288);assert.equal(h,240);assert.equal(r.capacity,30);assert.deepEqual(r.door,[x+w/2,north?y+h+2:y-2]);assert.equal(oldShelves.length,6);assert.ok(oldShelves.every(f=>f.kind==='shelf'));
   // Original generic counter 36x20u, in the open entrance-side central aisle, mirrored by
   // original room door side. No cashier role, till, customer or sale is
   // assigned; transaction/title and actual staffing remain separate.
   const f={kind:'counter',room:r.id,rect:[x+126,north?y+h-32:y+12,36,20]};
   added.push(f);tenantRows.push({id:r.id,rect:r.rect,door:r.door,point:r.point,oldShelves:oldShelves.map(f=>f.rect),oldVisitorPlaces:r.capacity,proposedCounter:f,actualTenantTitle:null,actualCounterOperation:null});
  }
  for(const [i,f] of added.entries()){const room=tenants.find(r=>r.id===f.room),[x,y,w,h]=room.rect,r=f.rect;assert.ok(r[0]>=x&&r[1]>=y&&r[0]+r[2]<=x+w&&r[1]+r[3]<=y+h);assert.ok(!old.walls.some(a=>overlaps(a,r))&&!old.fixtures.some(a=>overlaps(a.rect,r))&&!added.slice(0,i).some(a=>overlaps(a.rect,r))&&!relatedFixtures.some(a=>overlaps(a.rect,r)));}
  const alone={...old,fixtures:[...old.fixtures,...added]},both={...old,fixtures:[...old.fixtures,...added,...relatedFixtures]},before=state(old),after=state(alone),combined=state(both),vertical=floor(spec,level,[]).stops.filter(q=>q.kind==='stairs');assert.equal(alone.walls,old.walls);assert.equal(alone.rooms,old.rooms);assert.deepEqual(alone.fixtures.slice(0,old.fixtures.length),old.fixtures);
  const sig=sha(JSON.stringify({walls:old.walls,anchor,rooms:old.rooms.map(r=>[r.kind,r.rect,r.door,r.point,r.capacity??null]),fixtures:old.fixtures,added,related:relatedFixtures,vertical:vertical.map(x=>x.point)}));
  let checks=cached.get(sig);if(!checks){checks={oldRoomDoors:0,oldRoomPoints:0,oldTenantDoorAndPoints:0,oldTenantShelfApproaches:0,oldFixtureApproaches:0,oldVerticalStops:0,proposedCounterApproaches:0,proposedCounterOpposingApproaches:0,priorProposedToiletPaths:0,priorLocalTurn:0,priorProposedBasinPaths:0};
   for(const r of old.rooms){assert.ok(route(spec,before,anchor,r.door)&&route(spec,after,anchor,r.door)&&route(spec,combined,anchor,r.door));checks.oldRoomDoors++;if(route(spec,before,r.door,r.point)){assert.ok(route(spec,after,r.door,r.point)&&route(spec,combined,r.door,r.point));checks.oldRoomPoints++;if(r.kind==='tenant')checks.oldTenantDoorAndPoints++;}}
   for(const f of old.fixtures){const r=old.rooms.find(q=>q.id===f.room);if(!r)continue;for(const p of probes(f))if(route(spec,before,r.door,p)){assert.ok(route(spec,after,r.door,p)&&route(spec,combined,r.door,p),'retain every original native 8u probe');checks.oldFixtureApproaches++;if(r.kind==='tenant')checks.oldTenantShelfApproaches++;}}
   for(const q of vertical){assert.ok(route(spec,before,anchor,q.point)&&route(spec,after,anchor,q.point)&&route(spec,combined,anchor,q.point));checks.oldVerticalStops++;}
   for(const f of added){const r=tenants.find(q=>q.id===f.room),ps=probes(f),[x,y,w,h]=r.rect;for(const p of ps){assert.ok(p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h);assert.ok(route(spec,after,r.door,p)&&route(spec,combined,r.door,p));checks.proposedCounterApproaches++;}
    assert.ok(route(spec,combined,ps[6],ps[7]));checks.proposedCounterOpposingApproaches++;}
   const rr=old.rooms.find(r=>r.id===related.room.id);assert.deepEqual(rr.rect,related.room.rect);assert.deepEqual(rr.door,related.room.door);
   for(const q of related.stalls){assert.ok(route(spec,combined,rr.door,q.door)&&route(spec,combined,q.door,q.point)&&route(spec,combined,anchor,q.point));checks.priorProposedToiletPaths++;if(q.turn){assert.ok(floorClear(spec,both,q.turn,q.turn,18)&&floorClear(spec,both,q.door,q.turn,18));checks.priorLocalTurn++;}}
   for(const f of relatedFixtures.filter(f=>f.kind==='washbasin')){const p=[f.rect[0]+f.rect[2]/2,related.north?f.rect[1]+f.rect[3]+12:f.rect[1]-12];assert.ok(route(spec,combined,rr.door,p)&&route(spec,combined,anchor,p));checks.priorProposedBasinPaths++;}
   cached.set(sig,checks);
  }
  const originalArea=measureFloor(spec,old),proposedArea=measureFloor(spec,alone),combinedArea=measureFloor(spec,both);
  assert.equal(originalArea.grossM2,proposedArea.grossM2);assert.equal(originalArea.usableM2,proposedArea.usableM2);assert.ok(proposedArea.freeM2<originalArea.freeM2&&proposedArea.walkableM2<originalArea.walkableM2);assert.equal(combinedArea.grossM2,originalArea.grossM2);assert.equal(combinedArea.usableM2,originalArea.usableM2);
  return {level,tenants:tenantRows,oldVisitorPlaces:old.rooms.reduce((n,r)=>n+(r.capacity??0),0),checks,exactGeometrySignature:sig,originalArea,proposedArea,combinedArea,actualTenantAdmission:null,actualStaffing:null,actualTransaction:null};
 }
 const rows=[],summary={buildings:0,floors:0,tenantRooms:0,oldVisitorPlaces:0,oldShelves:0,proposedCounters:0,oldRoomDoors:0,oldRoomPoints:0,oldTenantDoorAndPoints:0,oldTenantShelfApproaches:0,oldFixtureApproaches:0,oldVerticalStops:0,proposedCounterApproaches:0,proposedCounterOpposingApproaches:0,priorProposedToiletPaths:0,priorLocalTurn:0,priorProposedBasinPaths:0,formalWriteAuthorized:false,mayActivate:false};
 for(const [k,r] of specs){const key=sha(k),related=priorBy.get(key);assert.ok(related);assert.equal(related.buildings,r.buildings);const floors=[];let oldCapacity=0;summary.buildings+=r.buildings;for(let level=1;level<=r.spec.levels;level++){const q=inspect(r.spec,level,related.floors.find(f=>f.level===level));floors.push(q);oldCapacity+=q.oldVisitorPlaces;summary.floors+=r.buildings;summary.tenantRooms+=q.tenants.length*r.buildings;summary.oldShelves+=q.tenants.length*6*r.buildings;summary.proposedCounters+=q.tenants.length*r.buildings;for(const [k,v] of Object.entries(q.checks))summary[k]+=v*r.buildings;}assert.equal(oldCapacity,r.spec.capacity.amount);summary.oldVisitorPlaces+=oldCapacity*r.buildings;rows.push({specDigest:key,buildings:r.buildings,districts:r.districts,originalCapacity:r.spec.capacity,floors});}
 assert.equal(summary.buildings,156);assert.equal(summary.floors,579);assert.equal(summary.tenantRooms,3162);assert.equal(summary.oldVisitorPlaces,94860);assert.equal(summary.proposedCounterApproaches,summary.tenantRooms*12);assert.equal(summary.oldTenantShelfApproaches,summary.tenantRooms*66);summary.exactGeometryPatterns=cached.size;summary.districts=districtRows.length;return {sourcePin:expectedSchoolSourcePin,actualEntryPin,priorSanitaryRawSHA256:priorSHA,summary,districtRows,rows,actualTenantTitle:null,actualTenantAdmission:null,actualCounterOperation:null,actualCashierAppointment:null,actualInventory:null,actualPaymentReceipt:null,formalWriteAuthorized:false,mayActivate:false};
}
