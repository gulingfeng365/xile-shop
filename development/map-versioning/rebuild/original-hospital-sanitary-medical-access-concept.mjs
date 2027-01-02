// Original R1260 hospital sanitary and medical fixture access concept only. No actor,
// createFloorVisit, game, alternate runtime, formal data, access or map activation.
import fs from 'node:fs';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualEntryPin='50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724';
export const actualFloorPins=Object.freeze({"city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-area.js":"0106159bb2da9ae01805219fc3b71632aa29c4a8d307dbecaa0e3d9f5715859e","city2d-rebuild-housing.js":"d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-rebuild-interior.js":"7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343","city2d-rebuild-floor.js":"b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3"});
export const actualNativePins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export async function auditOriginalHospitalSanitaryConcept({mapRoot,entry,nativeDir}){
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
 for(const ref of ctx.artifact.manifest.districts){const sh=ctx.artifact.district(ref.id),counts=new Map();for(const p of sh.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){const i=code<0?sh.legacy[-code-1][1]:code;if(sh.specs[i]?.kind==='service'&&sh.specs[i].type==='hospital-outpatient-and-ward')counts.set(i,(counts.get(i)??0)+1);}for(const [i,n] of counts){const spec=sh.specs[i],k=JSON.stringify(spec),r=specs.get(k)??{spec,buildings:0,districts:0};r.buildings+=n;r.districts++;specs.set(k,r);}}
 assert.equal(specs.size,8);assert.equal([...specs.values()].reduce((n,r)=>n+r.buildings,0),479);
 const state=p=>({plan:p,solids:[...p.walls,...p.fixtures.map(f=>f.rect)]}),cached=new Map();
 const route=(spec,s,u,v)=>!!u&&!!v&&floorClear(spec,s.plan,u)&&floorClear(spec,s.plan,v)&&!!planRoute(spec,s,u,v)&&!!planRoute(spec,s,v,u);
 const probes=f=>{const [u,v,w,h]=f.rect,p=[];for(const t of [.2,.5,.8])p.push([u-10,v+h*t],[u+w+10,v+h*t],[u+w*t,v-10],[u+w*t,v+h+10]);return p;};
 const isInside=(p,r)=>p[0]>=r[0]-1e-7&&p[0]<=r[0]+r[2]+1e-7&&p[1]>=Math.min(r[1],r[1]-2)&&p[1]<=r[1]+r[3]+1e-7;
 function inspect(spec,level){
  const old=serviceFloor(spec,level),sanitary=old.rooms.filter(r=>r.kind==='sanitary'),beds=old.fixtures.filter(f=>f.kind==='patient-bed'),wards=old.rooms.filter(r=>r.kind==='ward'),originalBeds=old.rooms.reduce((n,r)=>n+(r.capacity??0),0),anchor=level===1?old.entry:old.core;
  assert.equal(sanitary.length,level<=2?1:2);assert.equal(originalBeds,beds.length);assert.equal(beds.length,level<=2?0:36);assert.equal(wards.length,level<=2?0:12);
  const added=[],stalls=[],roomRows=[];
  for(const room of sanitary){const [x,y,w,h]=room.rect,basin=old.fixtures.filter(f=>f.room===room.id&&f.kind==='washbasin');assert.equal(w,level<=2?151:120);assert.equal(h,192);assert.equal(basin.length,2);assert.deepEqual(room.door,[x+w/2,y-2]);assert.equal(old.fixtures.filter(f=>f.room===room.id).length,2);
   assert.deepEqual(basin.map(f=>f.rect),w===151?[[x+18,y+96,22,15],[x+111,y+96,22,15]]:[[x+11,y+96,22,15],[x+87,y+96,22,15]]);
   for(const [l,r,t,z,opening,kind,back] of [[4,58,20,72,28,'regular',true],[(w-72)/2,(w+72)/2,132,192,40,'larger',false]]){
    const cx=(l+r)/2,dl=cx-opening/2,dr=cx+opening/2,screen=(a,b,c,d)=>added.push({kind:'privacy-screen',room:room.id,rect:[x+a,y+b,c,d]});
    screen(l,t,4,z-t);screen(r-4,t,4,z-t);screen(l+4,t,dl-l-4,4);screen(dr,t,r-4-dr,4);if(back)screen(l+4,z-4,r-l-8,4);
    const toilet=[x+cx-6,y+(back?46:170),12,18];added.push({kind:'toilet',room:room.id,rect:toilet,bowlFacing:'N'});
    stalls.push({kind,roomId:room.id,door:[x+cx,y+t+2],openingRect:[x+dl,y+t,opening,4],openingU:opening,point:[x+cx,y+(back?34:158)],toilet,bowlFacing:'N',turn:kind==='larger'?[x+cx,y+150]:null,localTurnSquareM:kind==='larger'?1.5:null,opaqueLatchablePrivacyDoorRequired:true,actualPrivacyDoorOperation:null});
   }roomRows.push({id:room.id,rect:room.rect,door:room.door,point:room.point,originalBasins:basin.map(f=>f.rect)});
  }
  for(const [i,f] of added.entries()){const r=f.rect,room=sanitary.find(x=>x.id===f.room),[x,y,w,h]=room.rect;assert.ok(r[0]>=x&&r[1]>=y&&r[0]+r[2]<=x+w&&r[1]+r[3]<=y+h&&r[2]>0&&r[3]>0);assert.ok(!old.walls.some(a=>overlaps(a,r))&&!old.fixtures.some(a=>overlaps(a.rect,r))&&!added.slice(0,i).some(a=>overlaps(a.rect,r)));}
  const plan={...old,fixtures:[...old.fixtures,...added]},before=state(old),after=state(plan),vertical=floor(spec,level,[]).stops.filter(q=>q.kind==='stairs');
  assert.equal(plan.walls,old.walls);assert.equal(plan.rooms,old.rooms);assert.deepEqual(plan.fixtures.slice(0,old.fixtures.length),old.fixtures);
  const sig=sha(JSON.stringify({anchor,walls:old.walls,rooms:old.rooms.map(r=>[r.kind,r.rect,r.door,r.point,r.capacity??null]),fixtures:old.fixtures.map(f=>[f.kind,f.rect,old.rooms.find(r=>r.id===f.room)?.rect??null]),vertical:vertical.map(q=>q.point),added:added.map(f=>[f.kind,f.rect,f.bowlFacing??null]),stalls:stalls.map(q=>[q.door,q.point,q.turn])}));
  let checks=cached.get(sig);if(!checks){
   checks={originalRoomDoors:0,originalRoomPoints:0,originalFixtureApproaches:0,originalFixtureWithoutProbe:0,originalPatientBedApproaches:0,originalPatientBedsWithProbe:0,originalPatientBedsWithoutProbe:0,originalExamCouchApproaches:0,originalExamCouchesWithProbe:0,originalWorkstationApproaches:0,originalWorkstationsWithProbe:0,originalSanitaryBasinApproaches:0,originalWardBasinApproaches:0,originalVerticalStops:0,proposedToiletApproaches:0,proposedLocalLargeTurn:0};
   for(const r of old.rooms){assert.ok(route(spec,before,anchor,r.door)&&route(spec,after,anchor,r.door),'preserve original hospital room door');checks.originalRoomDoors++;if(route(spec,before,r.door,r.point)){assert.ok(route(spec,after,r.door,r.point),'preserve original reachable room point');checks.originalRoomPoints++;}}
   for(const f of old.fixtures){const r=old.rooms.find(q=>q.id===f.room);if(!r)continue;let n=0;
    for(const p of probes(f))if(route(spec,before,r.door,p)){assert.ok(route(spec,after,r.door,p),'preserve original hospital fixture approach');n++;checks.originalFixtureApproaches++;}
    if(!n)checks.originalFixtureWithoutProbe++;
    if(f.kind==='patient-bed'){checks.originalPatientBedApproaches+=n;checks[n?'originalPatientBedsWithProbe':'originalPatientBedsWithoutProbe']++;}
    if(f.kind==='exam-couch'){checks.originalExamCouchApproaches+=n;if(n)checks.originalExamCouchesWithProbe++;}
    if(f.kind==='workstation'){checks.originalWorkstationApproaches+=n;if(n)checks.originalWorkstationsWithProbe++;}
    if(f.kind==='washbasin'&&r.kind==='sanitary')checks.originalSanitaryBasinApproaches+=n;
    if(f.kind==='washbasin'&&r.kind==='ward')checks.originalWardBasinApproaches+=n;
   }
   assert.equal(checks.originalSanitaryBasinApproaches,18*sanitary.length);assert.equal(checks.originalPatientBedsWithProbe+checks.originalPatientBedsWithoutProbe,beds.length);
   for(const z of vertical){assert.ok(route(spec,before,anchor,z.point)&&route(spec,after,anchor,z.point));checks.originalVerticalStops++;}
   for(const q of stalls){const r=sanitary.find(r=>r.id===q.roomId);assert.ok(route(spec,after,r.door,q.door)&&route(spec,after,q.door,q.point)&&route(spec,after,anchor,q.point));checks.proposedToiletApproaches++;
    const f=planRoute(spec,after,r.door,q.point),b=planRoute(spec,after,q.point,r.door);assert.ok(f?.every(p=>isInside(p,r.rect))&&b?.every(p=>isInside(p,r.rect)),'stall uses own original sanitary room');
    if(q.turn){assert.ok(floorClear(spec,plan,q.turn,q.turn,18)&&floorClear(spec,plan,q.door,q.turn,18));checks.proposedLocalLargeTurn++;}
   }
   cached.set(sig,checks);
  }
  const originalArea=measureFloor(spec,old),proposedArea=measureFloor(spec,plan);assert.equal(originalArea.grossM2,proposedArea.grossM2);assert.equal(originalArea.usableM2,proposedArea.usableM2);assert.ok(proposedArea.freeM2<originalArea.freeM2&&proposedArea.walkableM2<originalArea.walkableM2);
  return {level,originalBeds,originalWorkstations:old.fixtures.filter(f=>f.kind==='workstation').length,originalWardRooms:wards.length,roomRows,stalls,addedFixtures:added,checks,originalArea,proposedArea,actualPatientAdmission:null,actualHygieneOrAccessibilityCertification:null,actualPrivacyDoorOperation:null,formalWriteAuthorized:false,mayActivate:false};
 }
 const rows=[],totals={};let floors=0,sanitary=0,beds=0,workstations=0,turns=0,screens=0,toilets=0;
 for(const [key,x] of specs){const fs=[];let originalBeds=0,originalWork=0;for(let level=1;level<=x.spec.levels;level++){const f=inspect(x.spec,level);fs.push(f);originalBeds+=f.originalBeds;originalWork+=f.originalWorkstations;floors+=x.buildings;sanitary+=f.roomRows.length*x.buildings;beds+=f.originalBeds*x.buildings;workstations+=f.originalWorkstations*x.buildings;turns+=f.checks.proposedLocalLargeTurn*x.buildings;screens+=f.addedFixtures.filter(y=>y.kind==='privacy-screen').length*x.buildings;toilets+=f.addedFixtures.filter(y=>y.kind==='toilet').length*x.buildings;for(const [k,v] of Object.entries(f.checks))totals[k]=(totals[k]??0)+v*x.buildings;}
  assert.equal(originalBeds,x.spec.capacity.amount);assert.equal(originalWork,x.spec.workstations);rows.push({specDigest:sha(key),spec:x.spec,buildings:x.buildings,districts:x.districts,floors:fs});
 }
 assert.equal(beds,80388);assert.equal(sanitary,5424);assert.equal(toilets,10848);assert.equal(turns,5424);
 return {schema:'original-hospital-sanitary-medical-access-concept-v1',sourcePin:expectedSchoolSourcePin,actualEntryPin,actualNativePins,actualFloorPins,summary:{districts:296,originalHospitals:479,distinctOriginalSpecs:8,exactGeometryPatterns:cached.size,originalFloors:floors,originalBeds:beds,originalWorkstations:workstations,originalExistingSanitaryRooms:sanitary,proposedToilets:toilets,proposedScreens:screens,proposedLargerLocalTurnSquares:turns,weightedChecks:totals,actualPatientAdmission:null,actualClinicalOperations:null,actualHygieneOrAccessibilityCertification:null,actualPrivacyDoorOperation:null,formalWriteAuthorized:false,mayActivate:false,privacyDoorOwnerRequired:true},rows};
}
