// Native game geometry: original fire-vehicle dimensions and original garage
// six-bay interior refit. All candidate walls/markers are unplaced source
// geometry only; no new actual entrance, rights, registered vehicle or route.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {catalog} from '../../../site/city2d-catalog.js';
import {metre,national,localLane} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {fromFloor,overlaps,verge} from '../../../site/city2d-rebuild-block.js';
import {bayId} from '../../../site/city2d-map-contract.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {readArtifact,hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const authority={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualConstructionRights:null,actualStructuralApproval:null,actualRoadConnection:null,actualSweptVehicleMotion:null,actualVehicleAssignment:null,actualOperatingCapacity:null};
const pins={
 'site/city2d-catalog.js':'8cedfd753d7803281a9855af7cc10c259f33bf8a559a6e27b94fab78d47760c8',
 'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb',
 'site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d',
 'site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed',
 'site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98',
 'site/city2d-map-contract.js':'b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe',
 'site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'
};
const dimensions=()=>['v-fire','v-ladder'].map(id=>{const a=catalog[id];ck(a?.kit&&Array.isArray(a.model),'missing actual native fire vehicle');const [l,w,,height]=a.model;return {id,body:a.body,length:2*l,width:2*w,height,unitsPerMetre:metre};});
const fit=(r,m)=>r[2]>=m.width&&r[3]>=m.length;
const rectInside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const bodyEnvelope=()=>{const models=dimensions(),maxW=Math.max(...models.map(x=>x.width)),maxL=Math.max(...models.map(x=>x.length));ck(maxW<localLane,'current fire body wider than native lane');return {models,laneWidth:localLane,bodyWidth:maxW,bodyLength:maxL,sideClearanceUnits:(localLane-maxW)/2,designBayLength:Math.ceil(maxL)+localLane-maxW};};
function clampWallOpenings(walls,exterior,opens,wallY){
 const out=[];
 for(const r of walls){if(!exterior.includes(r)){out.push(r);continue}let x=r[0],end=x+r[2];for(const a of opens.filter(a=>rectInside(a,r)).sort((a,b)=>a[0]-b[0])){
  ck(a[0]>=x,'duplicate aperture');if(a[0]>x)out.push([x,wallY,a[0]-x,r[3]]);x=a[0]+a[2];
 }if(x<end)out.push([x,wallY,end-x,r[3]]);}
 ck(opens.every(a=>exterior.some(r=>rectInside(a,r))),'opening outside original outer walls');return out;
}
// Use current game's vehicle body and original 3m lane width rather than an
// invented real fire building requirement; two garage room IDs and capacity
// remain fixed. There is no structural load-bearing or turning claim.
export function refitFireGarageFloor(spec){
 ck(national&&metre===24&&spec?.type==='fire-rescue-public-service'&&spec.capacity.amount===6,'wrong original garage');
 const original=serviceFloor(spec,1),rooms=original.rooms.filter(r=>r.kind==='garage'),indexes=original.fixtures.map((r,i)=>r.kind==='vehicle-bay'?i:-1).filter(i=>i>=0),body=bodyEnvelope();
 ck(rooms.length===2&&indexes.length===6&&indexes.every(i=>eq(original.fixtures[i].rect.slice(2),[54,150])),'original bay marker shape differs');
 const front=spec.frontage/2,wallY=spec.depth-6,outer=original.walls.filter(r=>r[1]===wallY&&r[3]===6);
 ck(eq(outer,[[0,wallY,front-metre,6],[front+metre,wallY,front-metre,6]]),'original public entry changed');
 const fixtures=structuredClone(original.fixtures),proposals=[],opens=[];
 for(const room of rooms){
  const [x,y,w,h]=room.rect,roomIndexes=indexes.filter(i=>original.fixtures[i].room===room.id),pier=4; // exact native partition-width reserve, NOT structural pier approval
  ck(roomIndexes.length===3&&y+h===wallY,'wrong native garage room placement');
  const margin=Math.floor((w-(3*body.laneWidth+2*pier))/2),southInset=12;
  ck(margin>=6&&h>=body.designBayLength+southInset+6,'native room cannot fit refit');
  for(const [k,i] of roomIndexes.entries()){
   const left=x+margin+k*(body.laneWidth+pier),r=[left,wallY-southInset-body.designBayLength,body.laneWidth,body.designBayLength],hole=[left,wallY,body.laneWidth,6];
   ck(rectInside(r,room.rect)&&body.models.every(m=>fit(r,m)),'proposed bay does not fit original room/body');
   const old=original.fixtures[i].rect;fixtures[i].rect=r;opens.push(hole);
   const center=left+body.laneWidth/2,parkedY=r[1]+r[3]/2,checks=body.models.map(m=>{const parked=[center-m.width/2,parkedY-m.length/2,m.width,m.length],interiorScreen=[parked[0],parked[1],m.width,spec.depth-parked[1]];ck(rectInside(parked,r),'body outside proposed bay');return {model:m.id,parked,interiorScreen,staticInsideBodyFits:fit(r,m)}});
   proposals.push({roomId:room.id,fixtureIndex:i,originalMarker:old,proposedMarker:r,localAperture:hole,checks});
  }
 }
 const walls=clampWallOpenings(original.walls,outer,opens,wallY),candidate={...original,walls,fixtures};
 for(const p of proposals)for(const c of p.checks){
  ck(walls.every(w=>!overlaps(w,c.interiorScreen))&&fixtures.every((f,i)=>i===p.fixtureIndex||!overlaps(f.rect,c.interiorScreen)),'candidate straight inside static body envelope blocked');
 }
 ck(eq(original.rooms,candidate.rooms)&&eq(original.entry,candidate.entry)&&eq(original.core,candidate.core)&&original.fixtures.every((f,i)=>indexes.includes(i)||eq(f,candidate.fixtures[i]))&&opens.every(a=>!overlaps(a,[front-metre,wallY,2*metre,6])),'original room/entry/other fixtures changed');
 const before=measureFloor(spec,original),after=measureFloor(spec,candidate);
 ck(before.grossM2===after.grossM2&&before.usableM2===after.usableM2,'original room or floor area changed');
 return {body,oldMarkersFit:0,newMarkersFit:6,oldDesignBayCount:6,proposedDesignBayCount:6,oldPublicDoor:original.entry,originalPublicDoorWidth:2*metre,rooms:rooms.map(r=>r.id),proposals,candidateFloor:candidate,originalFloorDigest:hash(original),proposedFloorDigest:hash(candidate),measuredBefore:before,measuredCandidate:after,...authority};
}
function projectRect(lot,r){const p=[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0],r[1]+r[3]],[r[0]+r[2],r[1]+r[3]]].map(x=>fromFloor(lot,x));const x=Math.min(...p.map(x=>x[0])),y=Math.min(...p.map(x=>x[1]));return [x,y,Math.max(...p.map(q=>q[0]))-x,Math.max(...p.map(q=>q[1]))-y];}
export function projectRefitFireGarageExterior(lot,block,refit){
 ck(lot.spec.type==='fire-rescue-public-service'&&refit?.oldMarkersFit===0,'native garage scope mismatch');
 const paths=refit.proposals.map(p=>{const [x,,w]=p.localAperture,rect=projectRect(lot,[x,lot.spec.depth,w,verge]),protectedHits=[];
  for(const l of block.lots){for(const [i,r]of l.bays.entries())if(overlaps(r,rect))protectedHits.push({type:'original-parking',id:bayId(l.id,i+1),rect:r});if(l.id!==lot.id&&overlaps(l.rect,rect))protectedHits.push({type:'original-building',id:l.id,rect:l.rect});if(overlaps(l.approach,rect))protectedHits.push({type:'original-door',id:l.id,rect:l.approach});}
  for(const t of block.stations??[])if(overlaps(rect,t.rect))protectedHits.push({type:'signed-station',id:t.id,rect:t.rect});
  return {roomId:p.roomId,fixtureIndex:p.fixtureIndex,worldAperture:projectRect(lot,p.localAperture),screen:rect,protectedHits,originalRoadContact:block.roads.some(r=>overlaps(rect,r)),originalFootwayContact:block.walks.some(r=>overlaps(rect,r)),actualSweptVehicleMotion:null};
 });
 return {id:lot.id,district:lot.district,settlement:lot.settlementId,oldBlock:[block.i,block.j,block.nx,block.ny],oldDoor:lot.point,oldThreshold:lot.threshold,oldFootprint:lot.rect,oldParking:lot.bays.map((rect,i)=>({id:bayId(lot.id,i+1),rect})),newFormalGarageDoorIds:null,bodyFitsCandidateInterior:true,paths,allExteriorStraightScreensClear:paths.every(p=>!p.protectedHits.length),...authority};
}
export function reviewNationalFireGarageBodyRefit(parentRoot){
 for(const [path,h] of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong original fire source '+path);
 const p=readArtifact(parentRoot);ck(p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27','wrong original map');
 const rows=[];let refit=null;
 for(const d of p.manifest.districts){const s=p.district(d.id);for(const a of s.places)for(const raw of a.blocks){
  if(![...raw[5],...raw[6]].some(c=>s.specs[c<0?s.legacy[-c-1][1]:c]?.type==='fire-rescue-public-service'))continue;
  const b=readBlock(s,a,raw);for(const l of b.lots.filter(x=>x.spec.type==='fire-rescue-public-service')){
   const model=refitFireGarageFloor(l.spec);if(!refit)refit=model;else ck(hash(refit)===hash(model),'unexpected fire floor variant');
   rows.push({...projectRefitFireGarageExterior(l,b,model),sourceDigest:d.digest});
  }
 }}
 ck(rows.length===63&&new Set(rows.map(x=>x.id)).size===63&&refit,'missing original fire sites');
 const lanes=rows.flatMap(x=>x.paths);
 return {scope:'signed-63-fire-garage-native-body-fit-source-candidate',pin:p.pin,pins,originalStations:63,originalDesignBays:378,oldBodyMarkersFit:0,interiorBodyCandidateFit:378,exteriorBlocked:lanes.filter(x=>x.protectedHits.length).length,exteriorPotentiallyClear:lanes.filter(x=>!x.protectedHits.length).length,formalVehicleAccessProved:0,refit,rows,...authority};
}
if(import.meta.main)console.log(JSON.stringify(reviewNationalFireGarageBodyRefit(process.argv[2])));
