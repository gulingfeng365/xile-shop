// Original R1260 multi-tenant mall sanitary fixture concept only. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export async function openOriginalMallSanitaryConcept({mapRoot,entry,nativeDir}){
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


 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),specs=new Map(),kinds=new Set(['shop','supermarket','multi-tenant-shopping-centre']);
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id),counts=new Map();
  for(const p of sh.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){const i=code<0?sh.legacy[-code-1][1]:code;if(sh.specs[i]?.kind==='service'&&kinds.has(sh.specs[i].type))counts.set(i,(counts.get(i)??0)+1);}
  for(const [i,n] of counts){const spec=sh.specs[i],k=JSON.stringify(spec),r=specs.get(k)??{spec,buildings:0,districts:0};r.buildings+=n;r.districts++;specs.set(k,r);}
 }
 const mall=[...specs].filter(([,x])=>x.spec.type==='multi-tenant-shopping-centre');assert.equal(mall.length,4);assert.equal(mall.reduce((n,[,r])=>n+r.buildings,0),156);
 const state=p=>({plan:p,solids:[...p.walls,...p.fixtures.map(f=>f.rect)]}),cached=new Map();
 function inspect(spec,level){
  const old=serviceFloor(spec,level),room=old.rooms.find(r=>r.kind==='sanitary');assert.equal(old.rooms.filter(r=>r.kind==='sanitary').length,1);
  const [x,y,w,h]=room.rect,north=room.door[1]>y+h/2,rr=(a,b,c,d)=>[x+a,north?y+h-b-d:y+b,c,d],pp=(a,b)=>[x+a,north?y+h-b:y+b];
  assert.equal(w,288);assert.equal(h,240);assert.equal(north,level===1);assert.deepEqual(room.door,[x+w/2,north?y+h+2:y-2]);
  const basin=old.fixtures.filter(f=>f.room===room.id&&f.kind==='washbasin'),tenants=old.rooms.filter(r=>r.kind==='tenant'),capacity=old.rooms.reduce((n,r)=>n+(r.capacity??0),0);
  assert.equal(basin.length,2);assert.deepEqual(basin.map(f=>f.rect),[rr(53,120,22,15),rr(213,120,22,15)]);
  assert.equal(tenants.length,level===1?4:6);assert.equal(capacity,level===1?120:180);assert.ok(tenants.every(t=>t.capacity===30));
  // Use the actual existing 12x10m sanitary room, not tenant area. Front
  // and rear racks of solid non-structural screens retain both old basins,
  // all actual room IDs, old fixtures and customer capacity. North first
  // floor mirrors geometry from the real threshold; bowlFacing is a future
  // renderer orientation requirement, not a game-state/permission change.
  const layouts=[[4,70,24,96,32,'regular',true],[218,284,24,96,32,'regular',true],[4,64,184,240,32,'regular',false],[72,132,184,240,32,'regular',false],[140,212,160,240,40,'larger',false],[220,284,184,240,32,'regular',false]];
  const added=[],stalls=[];
  for(const [l,r,t,z,opening,kind,back] of layouts){
   const cx=(l+r)/2,doorL=cx-opening/2,doorR=cx+opening/2,screen=(a,b,c,d)=>added.push({kind:'privacy-screen',room:room.id,rect:rr(a,b,c,d)});
   screen(l,t,4,z-t);screen(r-4,t,4,z-t);screen(l+4,t,doorL-l-4,4);screen(doorR,t,r-4-doorR,4);if(back)screen(l+4,z-4,r-l-8,4);
   const toilet=rr(cx-6,back?66:218,12,18),bowlFacing=north?'S':'N';added.push({kind:'toilet',room:room.id,rect:toilet,bowlFacing});
   stalls.push({kind,door:pp(cx,t+2),openingRect:rr(doorL,t,opening,4),openingU:opening,point:pp(cx,back?52:204),toilet,bowlFacing,localTurnSquareM:kind==='larger'?1.5:null,turn:kind==='larger'?pp(cx,189):null,opaqueLatchablePrivacyDoorRequired:true,actualPrivacyDoorOperation:null});
  }
  for(const u of [98,168])added.push({kind:'washbasin',room:room.id,rect:rr(u,120,22,15)});
  for(const [i,f] of added.entries()){const z=f.rect;assert.ok(z[0]>=x&&z[1]>=y&&z[0]+z[2]<=x+w&&z[1]+z[3]<=y+h&&z[2]>0&&z[3]>0);
   assert.ok(!old.walls.some(a=>overlaps(a,z))&&!old.fixtures.some(a=>overlaps(a.rect,z))&&!added.slice(0,i).some(a=>overlaps(a.rect,z)));
  }
  const plan={...old,walls:old.walls,rooms:old.rooms,fixtures:[...old.fixtures,...added]},before=state(old),after=state(plan),anchor=level===1?old.entry:old.core;
  assert.equal(plan.walls,old.walls);assert.equal(plan.rooms,old.rooms);assert.deepEqual(plan.fixtures.slice(0,old.fixtures.length),old.fixtures);
  const originalFloor=floor(spec,level,[]),verticalStops=originalFloor.stops.filter(z=>z.kind==='stairs'),rootFor=f=>old.rooms.find(r=>r.id===f.room),retailFixtures=old.fixtures.filter(f=>['shelf','counter','seat','bench'].includes(f.kind)&&rootFor(f));
  const signature=sha(JSON.stringify({frontage:spec.frontage,depth:spec.depth,anchor,walls:old.walls,rooms:old.rooms.map(r=>[r.kind,r.rect,r.door,r.point,r.capacity??null]),oldFixtures:old.fixtures.map(f=>[f.kind,f.rect,rootFor(f)?.rect??null]),added:added.map(f=>[f.kind,f.rect,f.bowlFacing??null]),stalls:stalls.map(q=>[q.kind,q.door,q.point,q.turn]),verticalStops:verticalStops.map(q=>[q.key,q.point])}));
  let checks=cached.get(signature);if(!checks){
   const route=(s,u,v)=>!!u&&!!v&&floorClear(spec,s.plan,u)&&floorClear(spec,s.plan,v)&&!!planRoute(spec,s,u,v)&&!!planRoute(spec,s,v,u);
   checks={originalRoomDoors:0,originalRoomPoints:0,originalTenantDoors:0,originalTenantRoomPoints:0,originalRetailFixtures:retailFixtures.length,originalRetailApproaches:0,originalRetailWithApproach:0,originalRetailWithoutApproach:0,originalVerticalStops:0,originalBasinApproaches:0,proposedBasinApproaches:0,proposedToiletApproaches:0,proposedLocalLargeTurn:0};
   for(const q of old.rooms){
    assert.ok(route(before,anchor,q.door)&&route(after,anchor,q.door),'original room door path');checks.originalRoomDoors++;
    if(q.kind==='tenant')checks.originalTenantDoors++;
    if(route(before,q.door,q.point)){checks.originalRoomPoints++;if(q.kind==='tenant')checks.originalTenantRoomPoints++;assert.ok(route(after,q.door,q.point),'preserve original room point');}
   }
   // Check actual original tenant/retail fixture approaches without granting
   // customer rights to any back room, stock or other private tenant.
   for(const f of retailFixtures){const r=rootFor(f),[u,v,a,b]=f.rect,points=[[u-10,v+b/2],[u+a+10,v+b/2],[u+a/2,v-10],[u+a/2,v+b+10]];let n=0;
    for(const p of points)if(route(before,r.door,p)){n++;checks.originalRetailApproaches++;assert.ok(route(after,r.door,p),'preserve old tenant/retail fixture approach');}
    checks[n?'originalRetailWithApproach':'originalRetailWithoutApproach']++;
   }
   for(const q of verticalStops){assert.ok(route(before,anchor,q.point)&&route(after,anchor,q.point));checks.originalVerticalStops++;}
   const basinPoint=f=>[f.rect[0]+f.rect[2]/2,north?f.rect[1]+f.rect[3]+12:f.rect[1]-12];
   for(const f of basin){const p=basinPoint(f);assert.ok(route(before,room.door,p)&&route(after,room.door,p));checks.originalBasinApproaches++;}
   for(const f of added.filter(f=>f.kind==='washbasin')){const p=basinPoint(f);assert.ok(route(after,room.door,p)&&route(after,anchor,p));checks.proposedBasinApproaches++;}
   for(const q of stalls){assert.ok(route(after,room.door,q.door)&&route(after,q.door,q.point)&&route(after,anchor,q.point));checks.proposedToiletApproaches++;
    if(q.turn){assert.ok(floorClear(spec,plan,q.turn,q.turn,18)&&floorClear(spec,plan,q.door,q.turn,18));checks.proposedLocalLargeTurn++;}
   }
   cached.set(signature,checks);
  }
  const oldArea=measureFloor(spec,old),newArea=measureFloor(spec,plan);assert.equal(oldArea.grossM2,newArea.grossM2);assert.equal(oldArea.usableM2,newArea.usableM2);assert.ok(newArea.freeM2<oldArea.freeM2&&newArea.walkableM2<oldArea.walkableM2);
  return {level,north,originalVisitorPlaces:capacity,originalTenants:tenants.length,originalBasins:basin.length,room:{id:room.id,rect:room.rect,door:room.door,point:room.point},exactGeometrySignature:signature,checks,stalls,addedFixtures:added,originalArea:oldArea,proposedArea:newArea,actualTenantTitle:null,actualVisitorAdmission:null,actualToiletOperation:null,actualAccessibilityCertification:null,actualPrivacyDoorOperation:null,formalWriteAuthorized:false,mayActivate:false};
 }
 function inspectAll(){
  const rows=[],unmodified={shop:{buildings:0,firstFloorsWithoutSanitary:0,otherFloorsWithSanitary:0},supermarket:{buildings:0,firstFloorsWithoutSanitary:0,otherFloorsWithSanitary:0}};
  for(const [k,x] of specs){if(x.spec.type!=='multi-tenant-shopping-centre'){const z=unmodified[x.spec.type];z.buildings+=x.buildings;for(let level=1;level<=x.spec.levels;level++){
    const r=serviceFloor(x.spec,level),n=r.rooms.filter(q=>q.kind==='sanitary').length;if(level===1&&!n)z.firstFloorsWithoutSanitary+=x.buildings;else if(level>1&&n)z.otherFloorsWithSanitary+=x.buildings;
   }continue;}
   assert.equal(x.spec.capacity.unit,'visitor-places');const floors=[];let capacity=0;for(let level=1;level<=x.spec.levels;level++){const q=inspect(x.spec,level);floors.push(q);capacity+=q.originalVisitorPlaces;}
   assert.equal(capacity,x.spec.capacity.amount);
   rows.push({specDigest:sha(k),buildings:x.buildings,districts:x.districts,levels:x.spec.levels,originalCapacity:x.spec.capacity,footprintM2:x.spec.frontage*x.spec.depth/576,originalGrossM2:x.spec.grossM2,originalUsableM2:x.spec.usableM2,originalDimensionsM:[x.spec.frontage/24,x.spec.depth/24],floors});
  }
  assert.equal(unmodified.shop.buildings,27106);assert.equal(unmodified.shop.firstFloorsWithoutSanitary,27106);assert.equal(unmodified.shop.otherFloorsWithSanitary,11701);assert.equal(unmodified.supermarket.buildings,2371);assert.equal(unmodified.supermarket.firstFloorsWithoutSanitary,2371);assert.equal(unmodified.supermarket.otherFloorsWithSanitary,0);
  return {rows,unmodified,exactGeometryPatterns:cached.size,largerMallCandidateChanged:false,originalTenantAuthorityChanged:false,actualTenantTitle:null,actualVisitorAdmission:null,actualToiletOperation:null,actualAccessibilityCertification:null,actualPrivacyDoorOperation:null,privacyDoorOwnerRequired:true,rendererOrientationAndMapOwnerRequired:true,formalWriteAuthorized:false,mayActivate:false};
 }
 return Object.freeze({pin:expectedSchoolSourcePin,inspectAll});
}
