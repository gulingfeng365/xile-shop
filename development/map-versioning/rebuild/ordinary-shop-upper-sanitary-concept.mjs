// Original R1260 ordinary shop upper-floor sanitary concept only. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export async function auditOriginalShopUpperSanitaryConcept({mapRoot,entry,nativeDir}){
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



 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),specs=new Map();
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id),counts=new Map();
  for(const p of sh.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){const i=code<0?sh.legacy[-code-1][1]:code;if(sh.specs[i]?.kind==='service'&&sh.specs[i].type==='shop')counts.set(i,(counts.get(i)??0)+1);}
  for(const [i,n] of counts){const spec=sh.specs[i],k=JSON.stringify(spec),r=specs.get(k)??{spec,buildings:0,districts:0};r.buildings+=n;r.districts++;specs.set(k,r);}
 }
 assert.equal(specs.size,29);assert.equal([...specs.values()].reduce((n,r)=>n+r.buildings,0),27106);
 const state=p=>({plan:p,solids:[...p.walls,...p.fixtures.map(f=>f.rect)]}),checksBySignature=new Map();
 const route=(spec,s,u,v)=>!!u&&!!v&&floorClear(spec,s.plan,u)&&floorClear(spec,s.plan,v)&&!!planRoute(spec,s,u,v)&&!!planRoute(spec,s,v,u);
 const probes=f=>{const [u,v,w,h]=f.rect;return [[u-10,v+h/2],[u+w+10,v+h/2],[u+w/2,v-10],[u+w/2,v+h+10]];};
 function inspect(spec,level){
  const old=serviceFloor(spec,level),room=old.rooms.find(r=>r.kind==='sanitary'),work=old.fixtures.filter(f=>f.kind==='workstation'),basin=old.fixtures.filter(f=>f.room===room.id&&f.kind==='washbasin');
  assert.deepEqual(old.rooms.map(r=>r.kind),['records','office','staff','sanitary']);assert.equal(work.length,3);assert.equal(basin.length,2);
  assert.deepEqual(room.rect,[230,194,120,120]);assert.deepEqual(room.door,[290,192]);assert.deepEqual(room.point,[290,254]);assert.deepEqual(basin.map(f=>f.rect),[[241,254,22,15],[317,254,22,15]]);assert.ok(old.core);
  // Existing 5m x 5m sanitary room, one front-side nonstructural
  // regular stall. The original rear aisle and both original basins
  // remain in service geometry. E-facing bowl requires future rendering
  // and a specific authorized privacy-door owner; neither is mounted.
  const added=[{kind:'privacy-screen',room:room.id,rect:[234,198,4,36]},{kind:'privacy-screen',room:room.id,rect:[238,198,40,4]},{kind:'privacy-screen',room:room.id,rect:[238,230,40,4]},{kind:'toilet',room:room.id,rect:[239,210,18,12],bowlFacing:'E'}];
  const stall={kind:'regular',door:[276,216],openingRect:[274,202,4,28],openingU:28,doorFacing:'E',point:[267,216],toilet:added[3].rect,bowlFacing:'E',actualPrivacyDoorOperation:null,opaqueLatchablePrivacyDoorRequired:true,localTurnSquareM:null};
  for(const [i,f] of added.entries()){const [x,y,w,h]=f.rect,[u,v,g,k]=room.rect;assert.ok(x>=u&&y>=v&&x+w<=u+g&&y+h<=v+k&&w>0&&h>0);assert.ok(!old.walls.some(a=>overlaps(a,f.rect))&&!old.fixtures.some(a=>overlaps(a.rect,f.rect))&&!added.slice(0,i).some(a=>overlaps(a.rect,f.rect)));}
  const plan={...old,fixtures:[...old.fixtures,...added]},before=state(old),after=state(plan);assert.equal(plan.walls,old.walls);assert.equal(plan.rooms,old.rooms);assert.deepEqual(plan.fixtures.slice(0,old.fixtures.length),old.fixtures);
  const vertical=floor(spec,level,[]).stops.filter(s=>s.kind==='stairs'),sig=sha(JSON.stringify({walls:old.walls,rooms:old.rooms.map(r=>[r.kind,r.rect,r.door,r.point]),fixtures:old.fixtures.map(f=>[f.kind,f.rect]),core:old.core,vertical:vertical.map(s=>[s.point,s.key]),added:added.map(f=>[f.kind,f.rect,f.bowlFacing??null])}));
  let checks=checksBySignature.get(sig);if(!checks){checks={roomDoors:0,roomPoints:0,workApproaches:0,workWithApproach:0,oldBasinApproaches:0,verticalStops:0,proposedToiletApproach:1};
   for(const q of old.rooms){assert.ok(route(spec,before,old.core,q.door)&&route(spec,after,old.core,q.door));checks.roomDoors++;if(route(spec,before,q.door,q.point)){assert.ok(route(spec,after,q.door,q.point));checks.roomPoints++;}}
   for(const f of work){const q=old.rooms.find(r=>r.id===f.room);let n=0;for(const p of probes(f))if(route(spec,before,q.door,p)){assert.ok(route(spec,after,q.door,p));n++;checks.workApproaches++;}if(n)checks.workWithApproach++;}
   for(const f of basin)for(const p of probes(f))if(route(spec,before,room.door,p)){assert.ok(route(spec,after,room.door,p));checks.oldBasinApproaches++;}
   assert.equal(checks.workWithApproach,3);assert.equal(checks.oldBasinApproaches,6);
   for(const v of vertical){assert.ok(route(spec,before,old.core,v.point)&&route(spec,after,old.core,v.point));checks.verticalStops++;}
   assert.ok(route(spec,after,room.door,stall.door)&&route(spec,after,stall.door,stall.point)&&route(spec,after,old.core,stall.point));
   checksBySignature.set(sig,checks);
  }
  const originalArea=measureFloor(spec,old),proposedArea=measureFloor(spec,plan);assert.equal(proposedArea.grossM2,originalArea.grossM2);assert.equal(proposedArea.usableM2,originalArea.usableM2);assert.ok(proposedArea.freeM2<originalArea.freeM2&&proposedArea.walkableM2<originalArea.walkableM2);
  return {level,room,originalWorkstations:3,originalBasins:2,addedFixtures:added,stall,checks,originalArea,proposedArea};
 }
 const rows=[];let upper=0,legacyUpper=0,buildingsWithUpper=0;
 for(const [key,r] of specs){const old=serviceFloor(r.spec,1);assert.equal(old.rooms.some(q=>q.kind==='sanitary'),false);const floors=[];for(let level=2;level<=r.spec.levels;level++)floors.push(inspect(r.spec,level));if(floors.length)buildingsWithUpper+=r.buildings;upper+=floors.length*r.buildings;if(r.spec.levels>2)legacyUpper+=floors.length*r.buildings;assert.equal(floors.length*3,r.spec.workstations??0);rows.push({specDigest:sha(key),spec:r.spec,buildings:r.buildings,districts:r.districts,firstFloorUnchanged:true,floors});}
 assert.equal(upper,11701);assert.equal(legacyUpper,3906);assert.equal(buildingsWithUpper,7992);
 const summary={districts:296,originalShops:27106,distinctOriginalSpecs:29,buildingsWithUpper,upperFloors:upper,legacyUpperFloors:legacyUpper,oldDesignWorkstations:upper*3,oldBasins:upper*2,oldBasinApproaches:upper*6,proposedToilets:upper,proposedScreens:upper*3,firstFloorsUnchangedWithoutSanitary:27106,actualOperation:null,actualAccessibilityCertification:null,actualPrivacyDoorOperation:null,formalWriteAuthorized:false,mayActivate:false,rendererEastOrientationRequired:true,privacyDoorOwnerRequired:true};
 return {schema:'original-ordinary-shop-upper-sanitary-concept-v1',sourcePin:expectedSchoolSourcePin,actualEntryPin,actualFloorPins,actualNativePins,summary,rows};
}
