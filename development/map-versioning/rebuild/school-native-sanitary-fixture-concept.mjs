// Original R1260 ordinary schools: non-structural sanitary fixture concept. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export async function openOriginalSchoolSanitaryConcept({mapRoot,entry,nativeDir}){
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


 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),specs=new Map(),types=new Set(['school','primary-school','lower-secondary-school','upper-secondary-school']);
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id),counts=new Map();
  for(const p of sh.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){const i=code<0?sh.legacy[-code-1][1]:code;if(sh.specs[i]?.kind==='service'&&types.has(sh.specs[i].type))counts.set(i,(counts.get(i)??0)+1);}
  for(const [i,n] of counts){const spec=sh.specs[i],k=JSON.stringify(spec),r=specs.get(k)??{spec,buildings:0,districts:0};r.buildings+=n;r.districts++;specs.set(k,r);}
 }
 assert.equal(specs.size,27);assert.equal([...specs.values()].reduce((n,r)=>n+r.buildings,0),5214);
 const state=p=>({plan:p,solids:[...p.walls,...p.fixtures.map(f=>f.rect)]}),cached=new Map();
 function inspect(spec,level){
  const old=serviceFloor(spec,level),room=old.rooms.find(r=>r.kind==='sanitary');
  assert.equal(old.rooms.filter(r=>r.kind==='sanitary').length,1);
  const [x,y,w,h]=room.rect,pupils=old.rooms.reduce((n,r)=>n+(r.capacity??0),0),desks=old.fixtures.filter(f=>f.kind==='desk-chair'),work=old.fixtures.filter(f=>f.kind==='workstation'),basin=old.fixtures.filter(f=>f.room===room.id&&f.kind==='washbasin');
  assert.equal(h,192);assert.ok(w===192||w===584);assert.equal(pupils,level<=4?[240,240,210,160][level-1]:0);assert.equal(desks.length,pupils);assert.equal(basin.length,2);
  assert.deepEqual(room.door,[x+w/2,y-2]);assert.deepEqual(basin.map(f=>f.rect),w===192?[[x+29,y+96,22,15],[x+141,y+96,22,15]]:[[x+127,y+96,22,15],[x+435,y+96,22,15]]);
  // Fit the existing 8x8m teaching sanitary space without changing any
  // original basin or door. Front stalls have their own non-structural rear
  // screen; rear stalls use the unchanged existing room boundary.
  // Two added basins are inward of the original pair, not in the original
  // side walking aisles. This retains old paths and the larger stall's
  // local 1.5m turning square. No operational child privacy is certified.
  const layouts=w===192?[[4,58,20,72,28,'regular',true],[134,188,20,72,28,'regular',true],[4,58,144,192,28,'regular',false],[64,128,128,192,40,'larger',false],[134,188,144,192,28,'regular',false]]:[[220,280,144,192,32,'regular',false],[310,374,112,192,40,'larger',false]];
  const added=[],stalls=[];
  for(const [l,r,t,z,opening,kind,back] of layouts){
   const cx=(l+r)/2,doorL=cx-opening/2,doorR=cx+opening/2,screen=(a,b,c,d)=>added.push({kind:'privacy-screen',room:room.id,rect:[x+a,y+b,c,d]});
   screen(l,t,4,z-t);screen(r-4,t,4,z-t);screen(l+4,t,doorL-l-4,4);screen(doorR,t,r-4-doorR,4);if(back)screen(l+4,z-4,r-l-8,4);
   const toilet=[x+cx-6,y+(back?46:170),12,18];added.push({kind:'toilet',room:room.id,rect:toilet});
   stalls.push({kind,door:[x+cx,y+t+2],openingRect:[x+doorL,y+t,opening,4],openingU:opening,point:[x+cx,y+(back?34:156)],toilet,localTurnSquareM:kind==='larger'?1.5:null,turn:kind==='larger'?[x+cx,y+(w===192?151:141)]:null,opaqueLatchablePrivacyDoorRequired:true,actualPrivacyDoorOperation:null});
  }
  if(w===192)for(const u of [58,112])added.push({kind:'washbasin',room:room.id,rect:[x+u,y+96,22,15]});
  for(const [i,f] of added.entries()){const r=f.rect;assert.ok(r[0]>=x&&r[1]>=y&&r[0]+r[2]<=x+w&&r[1]+r[3]<=y+h&&r[2]>0&&r[3]>0);
   assert.ok(!old.walls.some(a=>overlaps(a,r))&&!old.fixtures.some(a=>overlaps(a.rect,r))&&!added.slice(0,i).some(a=>overlaps(a.rect,r)));
  }
  const plan={...old,walls:old.walls,rooms:old.rooms,fixtures:[...old.fixtures,...added]},before=state(old),after=state(plan),a=level===1?old.entry:old.core;
  assert.equal(plan.walls,old.walls);assert.equal(plan.rooms,old.rooms);assert.deepEqual(plan.fixtures.slice(0,old.fixtures.length),old.fixtures);
  const originalFloor=floor(spec,level,[]),verticalStops=originalFloor.stops.filter(z=>z.kind==='stairs');
  const oldTargets=old.rooms.map(r=>[r.kind,r.rect,r.door,r.point,r.capacity??null]),rootFor=f=>old.rooms.find(r=>r.id===f.room);
  const signature=sha(JSON.stringify({frontage:spec.frontage,depth:spec.depth,anchor:a,oldWalls:old.walls,oldRooms:oldTargets,oldFixtures:old.fixtures.map(f=>[f.kind,f.rect,rootFor(f)?.rect??null]),added:added.map(f=>[f.kind,f.rect]),stalls:stalls.map(q=>[q.kind,q.door,q.point,q.turn]),verticalStops:verticalStops.map(q=>[q.key,q.point])}));
  let checks=cached.get(signature);
  if(!checks){
   const route=(s,u,v)=>!!u&&!!v&&floorClear(spec,s.plan,u)&&floorClear(spec,s.plan,v)&&!!planRoute(spec,s,u,v)&&!!planRoute(spec,s,v,u);
   checks={originalRoomDoors:0,originalRoomPoints:0,originalPupilApproaches:0,originalPupilWithApproach:0,originalPupilWithoutApproach:0,originalWorkApproaches:0,originalWorkWithApproach:0,originalWorkWithoutApproach:0,originalVerticalStops:0,originalBasinApproaches:0,proposedBasinApproaches:0,proposedToiletApproaches:0,proposedLocalLargeTurn:0};
   for(const q of old.rooms){assert.ok(route(before,a,q.door)&&route(after,a,q.door),'original school room door route');checks.originalRoomDoors++;
    if(route(before,q.door,q.point)){checks.originalRoomPoints++;assert.ok(route(after,q.door,q.point),'preserve original school room point');}
   }
   for(const [group,prefix] of [[desks,'originalPupil'],[work,'originalWork']])for(const f of group){
    const q=rootFor(f);assert.ok(q);const [u,v,g,k]=f.rect,points=[[u-10,v+k/2],[u+g+10,v+k/2],[u+g/2,v-10],[u+g/2,v+k+10]];let n=0;
    for(const p of points)if(route(before,q.door,p)){
     n++;checks[prefix+'Approaches']++;assert.ok(route(after,q.door,p),'preserve actual original school fixture approach');}
    checks[prefix+(n?'WithApproach':'WithoutApproach')]++;
   }
   for(const q of verticalStops){assert.ok(route(before,a,q.point)&&route(after,a,q.point),'preserve original vertical stop');checks.originalVerticalStops++;}
   for(const f of basin){const t=[f.rect[0]+f.rect[2]/2,f.rect[1]-12];assert.ok(route(before,room.door,t)&&route(after,room.door,t),'preserve original washbasin');checks.originalBasinApproaches++;}
   for(const f of added.filter(z=>z.kind==='washbasin')){const t=[f.rect[0]+f.rect[2]/2,f.rect[1]-12];assert.ok(route(after,room.door,t)&&route(after,a,t),'proposed washbasin');checks.proposedBasinApproaches++;}
   for(const q of stalls){assert.ok(route(after,room.door,q.door)&&route(after,q.door,q.point)&&route(after,a,q.point),'proposed toilet actual physical path');checks.proposedToiletApproaches++;
    if(q.turn){assert.ok(floorClear(spec,plan,q.turn,q.turn,18)&&floorClear(spec,plan,q.door,q.turn,18),'proposed local large turn square');checks.proposedLocalLargeTurn++;}
   }
   cached.set(signature,checks);
  }
  const oldArea=measureFloor(spec,old),newArea=measureFloor(spec,plan);
  assert.equal(oldArea.grossM2,newArea.grossM2);assert.equal(oldArea.usableM2,newArea.usableM2);assert.ok(newArea.freeM2<oldArea.freeM2&&newArea.walkableM2<oldArea.walkableM2);
  return {level,originalPupilSeats:pupils,originalWorkstations:work.length,originalBasins:basin.length,room:{id:room.id,rect:room.rect,door:room.door,point:room.point},exactGeometrySignature:signature,checks,stalls,addedFixtures:added,originalArea:oldArea,proposedArea:newArea,actualTitle:null,actualToiletOperation:null,actualAccessibilityCertification:null,actualChildPrivacySafetyCertification:null,formalWriteAuthorized:false,mayActivate:false};
 }
 function inspectAll(){const rows=[];for(const [k,x] of specs){
   assert.equal(x.spec.programLevels,4);assert.equal(x.spec.capacity.unit,'pupil-seats');assert.equal(x.spec.capacity.amount,850);
   const floors=[];let pupils=0,work=0;for(let level=1;level<=x.spec.levels;level++){const q=inspect(x.spec,level);floors.push(q);pupils+=q.originalPupilSeats;work+=q.originalWorkstations;}
   assert.equal(pupils,x.spec.capacity.amount);assert.equal(work,x.spec.workstations);
   rows.push({specDigest:sha(k),type:x.spec.type,buildings:x.buildings,districts:x.districts,levels:x.spec.levels,originalCapacity:x.spec.capacity,originalWorkstations:work,floors});
  }return {rows,exactGeometryPatterns:cached.size,originalCampusCandidatesChanged:false,actualTitle:null,actualFormalAdmission:null,actualAccessibilityCertification:null,actualChildPrivacySafetyCertification:null,actualToiletOperation:null,privacyDoorOwnerRequired:true,rendererAndMapOwnerRequired:true,formalWriteAuthorized:false,mayActivate:false};
 }
 return Object.freeze({pin:expectedSchoolSourcePin,inspectAll});
}
