// Original R1260 emergency/treatment abstract furniture concept only. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export async function auditOriginalHospitalCareFurnitureConcept({mapRoot,entry,nativeDir,priorSanitaryBytes}){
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



 const priorSHA='7c7c9b8017e91c9d44a0abda9da53cd6c1cd0ab09859e589c616981f5c361c5a';assert.ok(priorSanitaryBytes instanceof Uint8Array&&sha(priorSanitaryBytes)===priorSHA,'exact original #2723 related sanitary draft');
 const prior=JSON.parse(priorSanitaryBytes);assert.deepEqual(prior.sourcePin,expectedSchoolSourcePin);assert.equal(prior.summary.formalWriteAuthorized,false);assert.equal(prior.summary.mayActivate,false);const priorBy=new Map(prior.rows.map(x=>[x.specDigest,x]));
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),specs=new Map();
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id),counts=new Map();for(const p of sh.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){const i=code<0?sh.legacy[-code-1][1]:code;if(sh.specs[i]?.kind==='service'&&sh.specs[i].type==='hospital-outpatient-and-ward')counts.set(i,(counts.get(i)??0)+1);}for(const [i,n] of counts){const spec=sh.specs[i],k=JSON.stringify(spec),r=specs.get(k)??{spec,buildings:0,districts:0};r.buildings+=n;r.districts++;specs.set(k,r);}}
 assert.equal(specs.size,8);assert.equal([...specs.values()].reduce((n,r)=>n+r.buildings,0),479);
 const state=p=>({plan:p,solids:[...p.walls,...p.fixtures.map(f=>f.rect)]}),cached=new Map();
 const route=(spec,s,u,v)=>!!u&&!!v&&floorClear(spec,s.plan,u)&&floorClear(spec,s.plan,v)&&!!planRoute(spec,s,u,v)&&!!planRoute(spec,s,v,u);
 const probes=f=>{const [u,v,w,h]=f.rect,p=[];for(const t of [.2,.5,.8])p.push([u-10,v+h*t],[u+w+10,v+h*t],[u+w*t,v-10],[u+w*t,v+h+10]);return p;};
 const isInside=(p,r)=>p[0]>=r[0]-1e-7&&p[0]<=r[0]+r[2]+1e-7&&p[1]>=r[1]-2-1e-7&&p[1]<=r[1]+r[3]+2+1e-7;
 function inspect(spec,level,related){
  const old=serviceFloor(spec,level),rooms=old.rooms.filter(r=>r.kind==='emergency'||r.kind==='treatment'),added=[],roomRows=[],anchor=level===1?old.entry:old.core,origBeds=old.fixtures.filter(f=>f.kind==='patient-bed').length,origWork=old.fixtures.filter(f=>f.kind==='workstation').length;
  assert.equal(rooms.length,level<=2?2:1);assert.equal(rooms.filter(r=>r.kind==='emergency').length,level===1?1:0);
  for(const room of rooms){const [x,y,w,h]=room.rect,north=room.door[1]>y+h/2,rr=(a,b,c,d)=>[x+a,north?y+h-b-d:y+b,c,d],existing=old.fixtures.filter(f=>f.room===room.id);
   assert.ok([120,202,203].includes(w)&&h===192);assert.equal(existing.length,2);assert.ok(existing.every(f=>f.kind==='counter'));assert.equal(room.capacity??0,0);
   // Existing game exam-couch/washbasin envelopes only. Wide rooms use
   // rear space. In the narrower actual ward treatment room a rear fit
   // would block existing counter probes; use its clear entrance-side
   // opposite walls while keeping the existing central aisle.
   const couch={kind:'exam-couch',room:room.id,rect:w===120?rr(12,12,22,52):rr((w-22)/2,128,22,52)},basin={kind:'washbasin',room:room.id,rect:w===120?rr(w-34,24,22,15):rr(12,150,22,15)};
   added.push(couch,basin);roomRows.push({id:room.id,kind:room.kind,rect:room.rect,door:room.door,point:room.point,originalCounters:existing.map(f=>f.rect),proposedFixtures:[couch,basin],actualNewClinicalCapacity:null});
  }
  assert.equal(related.level,level);const relatedFixtures=related.addedFixtures;
  for(const [i,f] of added.entries()){const room=rooms.find(r=>r.id===f.room),[x,y,w,h]=room.rect,r=f.rect;assert.ok(r[0]>=x&&r[1]>=y&&r[0]+r[2]<=x+w&&r[1]+r[3]<=y+h&&r[2]>0&&r[3]>0);assert.ok(!old.walls.some(a=>overlaps(a,r))&&!old.fixtures.some(a=>overlaps(a.rect,r))&&!added.slice(0,i).some(a=>overlaps(a.rect,r))&&!relatedFixtures.some(a=>overlaps(a.rect,r)));}
  assert.ok(relatedFixtures.every(f=>!old.walls.some(a=>overlaps(a,f.rect))&&!old.fixtures.some(a=>overlaps(a.rect,f.rect))));
  const plan={...old,fixtures:[...old.fixtures,...added]},combined={...old,fixtures:[...old.fixtures,...added,...relatedFixtures]},before=state(old),after=state(plan),both=state(combined),vertical=floor(spec,level,[]).stops.filter(q=>q.kind==='stairs');
  assert.equal(plan.rooms,old.rooms);assert.equal(plan.walls,old.walls);assert.deepEqual(plan.fixtures.slice(0,old.fixtures.length),old.fixtures);
  const sig=sha(JSON.stringify({anchor,walls:old.walls,rooms:old.rooms.map(r=>[r.kind,r.rect,r.door,r.point,r.capacity??null]),fixtures:old.fixtures.map(f=>[f.kind,f.rect,old.rooms.find(r=>r.id===f.room)?.rect??null]),vertical:vertical.map(q=>q.point),added:added.map(f=>[f.kind,f.rect]),related:relatedFixtures.map(f=>[f.kind,f.rect]),stalls:related.stalls.map(q=>[q.door,q.point,q.turn])}));
  let checks=cached.get(sig);if(!checks){checks={oldRoomDoors:0,oldRoomPoints:0,oldFixtureApproaches:0,oldCareCounterApproaches:0,oldBedsWithProbe:0,oldWorkstationsWithProbe:0,newCouchApproaches:0,newBasinsApproaches:0,priorRelatedToiletPaths:0,priorRelatedLocalTurns:0,oldVerticalStops:0};
   for(const r of old.rooms){assert.ok(route(spec,before,anchor,r.door)&&route(spec,after,anchor,r.door)&&route(spec,both,anchor,r.door));checks.oldRoomDoors++;if(route(spec,before,r.door,r.point)){assert.ok(route(spec,after,r.door,r.point)&&route(spec,both,r.door,r.point));checks.oldRoomPoints++;}}
   for(const f of old.fixtures){const room=old.rooms.find(r=>r.id===f.room);if(!room)continue;let n=0;for(const p of probes(f))if(route(spec,before,room.door,p)){assert.ok(route(spec,after,room.door,p)&&route(spec,both,room.door,p));n++;checks.oldFixtureApproaches++;}if(f.kind==='counter'&&rooms.some(r=>r.id===room.id))checks.oldCareCounterApproaches+=n;if(f.kind==='patient-bed'&&n)checks.oldBedsWithProbe++;if(f.kind==='workstation'&&n)checks.oldWorkstationsWithProbe++;}
   assert.equal(checks.oldBedsWithProbe,origBeds);assert.equal(checks.oldWorkstationsWithProbe,origWork);
   for(const z of vertical){assert.ok(route(spec,before,anchor,z.point)&&route(spec,after,anchor,z.point)&&route(spec,both,anchor,z.point));checks.oldVerticalStops++;}
   for(const f of added){const room=rooms.find(r=>r.id===f.room);let n=0;for(const p of probes(f))if(isInside(p,room.rect)&&route(spec,after,room.door,p)){assert.ok(route(spec,both,room.door,p),'original sanitary draft compatibility');const a=planRoute(spec,after,room.door,p),b=planRoute(spec,after,p,room.door);assert.ok(a?.every(q=>isInside(q,room.rect))&&b?.every(q=>isInside(q,room.rect)),'new physical approach remains in own existing room');n++;}
    const narrow=room.rect[2]===120;assert.equal(n,f.kind==='exam-couch'&&narrow?6:9);if(f.kind==='exam-couch')checks.newCouchApproaches+=n;else checks.newBasinsApproaches+=n;
   }
   for(const q of related.stalls){const room=old.rooms.find(r=>r.id===q.roomId);assert.ok(room&&room.kind==='sanitary');assert.ok(route(spec,both,room.door,q.door)&&route(spec,both,q.door,q.point)&&route(spec,both,anchor,q.point));checks.priorRelatedToiletPaths++;if(q.turn){assert.ok(floorClear(spec,combined,q.turn,q.turn,18)&&floorClear(spec,combined,q.door,q.turn,18));checks.priorRelatedLocalTurns++;}}
   cached.set(sig,checks);
  }
  const originalArea=measureFloor(spec,old),proposedArea=measureFloor(spec,plan),combinedArea=measureFloor(spec,combined);for(const a of [proposedArea,combinedArea]){assert.equal(a.grossM2,originalArea.grossM2);assert.equal(a.usableM2,originalArea.usableM2);assert.ok(a.freeM2<originalArea.freeM2&&a.walkableM2<originalArea.walkableM2);}
  return {level,originalBeds:origBeds,originalWorkstations:origWork,roomRows,addedFixtures:added,checks,originalArea,proposedArea,combinedRelatedSanitaryArea:combinedArea,actualClinicalOperations:null,actualEquipmentCertification:null,actualNewCareCapacity:null,formalWriteAuthorized:false,mayActivate:false};
 }
 const rows=[],totals={};let floors=0,care=0,emergency=0,treatment=0,beds=0,work=0;
 for(const [k,x] of specs){const key=sha(k),p=priorBy.get(key);assert.ok(p&&p.buildings===x.buildings);const fs=[];for(let level=1;level<=x.spec.levels;level++){const f=inspect(x.spec,level,p.floors.find(r=>r.level===level));fs.push(f);floors+=x.buildings;care+=f.roomRows.length*x.buildings;emergency+=f.roomRows.filter(r=>r.kind==='emergency').length*x.buildings;treatment+=f.roomRows.filter(r=>r.kind==='treatment').length*x.buildings;beds+=f.originalBeds*x.buildings;work+=f.originalWorkstations*x.buildings;for(const [a,v] of Object.entries(f.checks))totals[a]=(totals[a]??0)+v*x.buildings;}rows.push({specDigest:key,spec:x.spec,buildings:x.buildings,districts:x.districts,floors:fs});}
 assert.equal(care,4149);assert.equal(emergency,479);assert.equal(treatment,3670);assert.equal(beds,80388);assert.equal(work,14518);assert.equal(totals.oldFixtureApproaches,1577010);assert.equal(totals.priorRelatedToiletPaths,10848);assert.equal(totals.priorRelatedLocalTurns,5424);
 return {schema:'original-hospital-emergency-treatment-furniture-concept-v1',sourcePin:expectedSchoolSourcePin,actualEntryPin,actualNativePins,actualFloorPins,priorRelatedOriginalSanitaryDraftSHA:priorSHA,summary:{districts:296,originalHospitals:479,distinctOriginalSpecs:8,exactGeometryPatterns:cached.size,originalFloors:floors,originalBeds:beds,originalWorkstations:work,actualExistingEmergencyRooms:emergency,actualExistingTreatmentRooms:treatment,proposedExamCouchEnvelopes:care,proposedWashbasinEnvelopes:care,weightedChecks:totals,relatedDraftCombinedStaticGeometryVerified:true,actualClinicalOperations:null,actualEquipmentCertification:null,actualNewCareCapacity:null,formalWriteAuthorized:false,mayActivate:false},rows};
}
