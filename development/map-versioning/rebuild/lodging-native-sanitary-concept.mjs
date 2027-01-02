// Original R1260 lodging shared sanitary concept and bounded private-suite screen. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export async function auditOriginalLodgingSanitaryConcept({mapRoot,entry,nativeDir}){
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



 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),specs=new Map(),districtRows=[];
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id),counts=new Map(),perSpec=[];
  for(const p of sh.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){const i=code<0?sh.legacy[-code-1][1]:code;if(sh.specs[i]?.kind==='service'&&sh.specs[i].type==='lodging')counts.set(i,(counts.get(i)??0)+1);}
  for(const [i,n] of counts){const spec=sh.specs[i],k=JSON.stringify(spec),r=specs.get(k)??{spec,buildings:0,districts:0};r.buildings+=n;r.districts++;specs.set(k,r);perSpec.push({specDigest:sha(k),buildings:n});}
  if(perSpec.length)districtRows.push({district:ref.id,specs:perSpec});
 }
 assert.equal(specs.size,2);assert.equal([...specs.values()].reduce((n,r)=>n+r.buildings,0),52);
 const state=p=>({plan:p,solids:[...p.walls,...p.fixtures.map(f=>f.rect)]}),cachedPrivate=new Map(),cachedShared=new Map();
 const route=(spec,s,u,v)=>!!u&&!!v&&floorClear(spec,s.plan,u)&&floorClear(spec,s.plan,v)&&!!planRoute(spec,s,u,v)&&!!planRoute(spec,s,v,u);
 const probes=f=>{const [u,v,w,h]=f.rect,p=[];for(const t of [.2,.5,.8])p.push([u-10,v+h*t],[u+w+10,v+h*t],[u+w*t,v-10],[u+w*t,v+h+10]);return p;};
 function screenSuite(sp,old,room){const [x,y,w,h]=room.rect,before=state(old),oldProbes=old.fixtures.filter(f=>f.room===room.id).flatMap(probes).filter(p=>route(sp,before,room.door,p)),oldPoint=room.point;const routeFor=(s,u,v)=>route(sp,s,u,v);
let tested=0,screenClear=0,screenRouteClear=0,fixtureTested=0,fixtureApproachClear=0,valid=[];
search:for(const W of [36,40,44,48,52,56])for(const D of [36,40,44,48])for(const facing of ['N','S','E','W'])for(let u=0;u+(facing==='N'||facing==='S'?W:D)<=w;u+=4)for(let v=0;v+(facing==='N'||facing==='S'?D:W)<=h;v+=4){
tested++;const rr=(a,b,c,d)=>facing==='S'?[x+u+a,y+v+b,c,d]:facing==='N'?[x+u+a,y+v+D-b-d,c,d]:facing==='E'?[x+u+b,y+v+a,d,c]:[x+u+D-b-d,y+v+a,d,c],pp=(a,b)=>facing==='S'?[x+u+a,y+v+b]:facing==='N'?[x+u+a,y+v+D-b]:facing==='E'?[x+u+b,y+v+a]:[x+u+D-b,y+v+a];
const c=W/2,dl=c-14,dr=c+14,door=pp(c,D-2),screens=[[0,0,W,4],[0,4,4,D-4],[W-4,4,4,D-4],[4,D-4,dl-4,4],[dr,D-4,W-4-dr,4]].filter(z=>z[2]>0&&z[3]>0).map(z=>({kind:'privacy-screen',room:room.id,rect:rr(...z)}));
if(screens.some(f=>old.walls.some(q=>overlaps(q,f.rect))||old.fixtures.some(q=>overlaps(q.rect,f.rect))))continue;const p={...old,fixtures:[...old.fixtures,...screens]};if(oldProbes.some(q=>!floorClear(sp,p,q))||!floorClear(sp,p,oldPoint)||!floorClear(sp,p,door))continue;screenClear++;const ps=state(p);if(!routeFor(ps,room.door,door)||!routeFor(ps,room.door,oldPoint)||!oldProbes.every(q=>routeFor(ps,room.door,q)))continue;screenRouteClear++;
for(const td of ['F','L','R'])for(const bd of ['F','L','R']){const[tw,th]=td==='F'?[12,18]:[18,12],[bw,bh]=bd==='F'?[22,15]:[15,22];
for(let tx=4;tx+tw<=W-4;tx+=4)for(let ty=4;ty+th<=D-4;ty+=4)for(let bx=4;bx+bw<=W-4;bx+=4)for(let by=4;by+bh<=D-4;by+=4){
fixtureTested++;const a={kind:'toilet',room:room.id,rect:rr(tx,ty,tw,th)},b={kind:'washbasin',room:room.id,rect:rr(bx,by,bw,bh)};if(overlaps(a.rect,b.rect)||screens.some(q=>overlaps(q.rect,a.rect)||overlaps(q.rect,b.rect)))continue;
const approach=(x,y,w,h,d)=>d==='F'?[x+w/2,y+h+10]:d==='L'?[x-10,y+h/2]:[x+w+10,y+h/2],ta=approach(tx,ty,tw,th,td),ba=approach(bx,by,bw,bh,bd);if([ta,ba].some(q=>q[0]<4||q[0]>W-4||q[1]<4||q[1]>D-4))continue;
const t=pp(...ta),b0=pp(...ba),candidate={...p,fixtures:[...p.fixtures,a,b]},cs=state(candidate);if(!floorClear(sp,candidate,t)||!floorClear(sp,candidate,b0)||!floorClear(sp,candidate,door)||oldProbes.some(q=>!floorClear(sp,candidate,q)))continue;fixtureApproachClear++;if(!routeFor(cs,room.door,door)||!routeFor(cs,door,t)||!routeFor(cs,door,b0)||!routeFor(cs,room.door,oldPoint)||!oldProbes.every(q=>routeFor(cs,room.door,q)))continue;valid.push({W,D,facing,u,v,td,bd,tx,ty,bx,by,door,t,b0,fixtures:[...screens,a,b]});if(valid.length>=3)break search;
}}
}

return {tested,screenClear,screenRouteClear,fixtureTested,fixtureApproachClear,valid,boundedNotExhaustive:true,oldProbes:oldProbes.length};
}
 function inspect(sp,level){
  const old=serviceFloor(sp,level),anchor=level===1?old.entry:old.core,before=state(old),suites=old.rooms.filter(r=>r.kind==='suite'),sanitary=old.rooms.filter(r=>r.kind==='sanitary'),vertical=floor(sp,level,[]).stops.filter(q=>q.kind==='stairs'),privateRooms=[];
  assert.equal(suites.length,level===1?4:level===2?8:0);assert.equal(sanitary.length,level===2?0:1);
  for(const r of suites){assert.equal(r.capacity,1);assert.deepEqual(r.rect.slice(2),[108,120]);const existing=old.fixtures.filter(f=>f.room===r.id);assert.deepEqual(existing.map(f=>f.kind),['bed','wardrobe']);
   const signature=sha(JSON.stringify({walls:old.walls,rooms:old.rooms.map(x=>[x.kind,x.rect,x.door,x.point]),fixtures:old.fixtures.map(x=>[x.kind,x.rect]),room:[r.rect,r.door,r.point]}));let q=cachedPrivate.get(signature);if(!q){q=screenSuite(sp,old,r);cachedPrivate.set(signature,q);}
   // No private retrofit is selected on an unsuccessful bounded screen.
   // If this precise original source unexpectedly changes, do not treat a
   // new result as a permission or silently publish it.
   assert.equal(q.oldProbes,14);assert.equal(q.valid.length,0);privateRooms.push({id:r.id,rect:r.rect,door:r.door,point:r.point,fixtures:existing,originalGuestBeds:r.capacity,screen:q,proposedPrivateWC:null,actualGuestAdmission:null,actualPrivateBathroom:null});
  }
  const added=[],stalls=[];if(sanitary.length){const r=sanitary[0],[x,y,w,h]=r.rect;assert.deepEqual(r.rect.slice(2),[level===1?108:220,120]);assert.deepEqual(r.door,[x+w/2,y-2]);assert.equal(old.fixtures.filter(f=>f.room===r.id&&f.kind==='washbasin').length,2);
   for(const f of ['E','W']){const u=f==='E'?0:w-44,v=2,rr=(a,b,c,d)=>f==='E'?[x+u+a,y+v+b,c,d]:[x+u+44-a-c,y+v+b,c,d],pp=(a,b)=>f==='E'?[x+u+a,y+v+b]:[x+u+44-a,y+v+b];
    const shapes=[[0,0,4,36],[4,0,40,4],[4,32,40,4]].map(z=>({kind:'privacy-screen',room:r.id,rect:rr(...z)})),toilet={kind:'toilet',room:r.id,rect:rr(5,12,18,12),bowlFacing:f};added.push(...shapes,toilet);
    stalls.push({room:r.id,rect:rr(0,0,44,36),door:pp(42,18),point:pp(33,18),openingRect:rr(40,4,4,28),openingU:28,doorFacing:f,bowlFacing:f,toilet:toilet.rect,scope:level===1?'original-first-floor-common-sanitary':'original-administrative-sanitary-not-guest-floor',actualPrivacyDoorOperation:null,opaqueLatchablePrivacyDoorRequired:true,actualFacilityOperation:null});
   }
   for(const [i,f] of added.entries()){const z=f.rect;assert.ok(z[0]>=x&&z[1]>=y&&z[0]+z[2]<=x+w&&z[1]+z[3]<=y+h);assert.ok(!old.walls.some(a=>overlaps(a,z))&&!old.fixtures.some(a=>overlaps(a.rect,z))&&!added.slice(0,i).some(a=>overlaps(a.rect,z)));}
  }
  const plan={...old,fixtures:[...old.fixtures,...added]},after=state(plan);assert.equal(plan.walls,old.walls);assert.equal(plan.rooms,old.rooms);assert.deepEqual(plan.fixtures.slice(0,old.fixtures.length),old.fixtures);
  const sig=sha(JSON.stringify({anchor,walls:old.walls,fixtures:old.fixtures,rooms:old.rooms.map(r=>[r.kind,r.rect,r.door,r.point]),added,vertical:vertical.map(r=>r.point)}));let checks=cachedShared.get(sig);if(!checks){checks={oldDoors:0,oldRoomPoints:0,oldSuiteProbePoints:0,oldAllFixtureProbePoints:0,oldSanitaryBasinProbes:0,oldVerticalStops:0,proposedSharedToilets:0};
   for(const r of old.rooms){assert.ok(route(sp,before,anchor,r.door)&&route(sp,after,anchor,r.door));checks.oldDoors++;if(route(sp,before,r.door,r.point)){checks.oldRoomPoints++;assert.ok(route(sp,after,r.door,r.point));}}
   for(const f of old.fixtures){const r=old.rooms.find(x=>x.id===f.room);if(!r)continue;for(const p of probes(f))if(route(sp,before,r.door,p)){assert.ok(route(sp,after,r.door,p));checks.oldAllFixtureProbePoints++;if(r.kind==='suite')checks.oldSuiteProbePoints++;if(r.kind==='sanitary'&&f.kind==='washbasin')checks.oldSanitaryBasinProbes++;}}
   for(const q of vertical){assert.ok(route(sp,before,anchor,q.point)&&route(sp,after,anchor,q.point));checks.oldVerticalStops++;}
   for(const q of stalls){const r=sanitary[0];assert.ok(route(sp,after,r.door,q.door)&&route(sp,after,q.door,q.point)&&route(sp,after,anchor,q.point));checks.proposedSharedToilets++;}
   cachedShared.set(sig,checks);
  }
  const oldArea=measureFloor(sp,old),newArea=measureFloor(sp,plan);assert.equal(oldArea.grossM2,newArea.grossM2);assert.equal(oldArea.usableM2,newArea.usableM2);if(added.length)assert.ok(newArea.freeM2<oldArea.freeM2&&newArea.walkableM2<oldArea.walkableM2);else assert.deepEqual(newArea,oldArea);
  return {level,originalGuestBeds:suites.length,privateRooms,sanitary: sanitary.map(r=>({id:r.id,rect:r.rect,door:r.door,point:r.point,existingBasins:old.fixtures.filter(f=>f.room===r.id&&f.kind==='washbasin')})),commonStalls:stalls,addedFixtures:added,originalArea:oldArea,proposedArea:newArea,checks,actualGuestAccess:null,actualSanitaryOperation:null,actualWaterOrDrainage:null,actualFireCertification:null};
 }
 const rows=[],summary={buildings:0,floors:0,guestRooms:0,guestBeds:0,firstFloorSanitaryRooms:0,secondGuestFloorWithoutSanitary:0,thirdAdministrativeSanitaryRooms:0,proposedFirstFloorSharedToilets:0,proposedThirdAdministrativeToilets:0,privateWCsSelected:0,privateRoomScreenedCandidates:0,oldDoors:0,oldRoomPoints:0,oldSuiteProbePoints:0,oldAllFixtureProbePoints:0,oldSanitaryBasinProbes:0,oldVerticalStops:0,proposedSharedToilets:0,formalWriteAuthorized:false,mayActivate:false};
 for(const [k,r] of specs){let beds=0;const floors=[];summary.buildings+=r.buildings;for(let level=1;level<=r.spec.levels;level++){const q=inspect(r.spec,level);floors.push(q);beds+=q.originalGuestBeds;summary.floors+=r.buildings;summary.guestRooms+=q.privateRooms.length*r.buildings;summary.privateRoomScreenedCandidates+=q.privateRooms.reduce((n,rr)=>n+rr.screen.tested,0)*r.buildings;summary.firstFloorSanitaryRooms+=(level===1?r.buildings:0);summary.secondGuestFloorWithoutSanitary+=(level===2?r.buildings:0);summary.thirdAdministrativeSanitaryRooms+=(level===3?r.buildings:0);summary.proposedFirstFloorSharedToilets+=(level===1?q.commonStalls.length*r.buildings:0);summary.proposedThirdAdministrativeToilets+=(level===3?q.commonStalls.length*r.buildings:0);for(const [k,v] of Object.entries(q.checks))summary[k]+=v*r.buildings;}
  assert.equal(beds,r.spec.capacity.amount);summary.guestBeds+=beds*r.buildings;rows.push({specDigest:sha(k),buildings:r.buildings,districts:r.districts,originalCapacity:r.spec.capacity,programLevels:r.spec.programLevels,levels:r.spec.levels,floors});}
 assert.equal(summary.buildings,52);assert.equal(summary.floors,131);assert.equal(summary.guestRooms,624);assert.equal(summary.guestBeds,624);assert.equal(summary.privateWCsSelected,0);assert.equal(summary.proposedFirstFloorSharedToilets,104);assert.equal(summary.proposedThirdAdministrativeToilets,54);summary.uniquePrivatePhysicalPatterns=cachedPrivate.size;summary.uniquePrivateCandidateCount=[...cachedPrivate.values()].reduce((n,r)=>n+r.tested,0);summary.uniquePrivateScreenClearCount=[...cachedPrivate.values()].reduce((n,r)=>n+r.screenClear,0);summary.uniquePrivateScreenRouteClearCount=[...cachedPrivate.values()].reduce((n,r)=>n+r.screenRouteClear,0);summary.uniquePrivateFixtureCandidatesChecked=[...cachedPrivate.values()].reduce((n,r)=>n+r.fixtureTested,0);summary.uniqueSharedPhysicalPatterns=cachedShared.size;summary.districts=districtRows.length;return {sourcePin:expectedSchoolSourcePin,actualEntryPin,summary,rows,districtRows,privateSearchBoundedNotExhaustive:true,actualPrivateBathroom:null,actualGuestAdmission:null,actualWaterOrDrainage:null,actualSanitaryOperation:null,actualPrivacyDoorOperation:null,actualAccessibilityCertification:null,actualFireCertification:null,formalWriteAuthorized:false,mayActivate:false};
}
