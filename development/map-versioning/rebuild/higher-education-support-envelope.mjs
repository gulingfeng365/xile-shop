// Original higher-education support-floor planning envelope only. The #1449 D areas are game
// planning examples, not legal standards. Do not change any formal room,
// door, fixture ID, enterprise, inventory, player, map or actual capacity.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {national,metre} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {foundationM} from './rail-yard-site.mjs';
import {floorClear,clip} from '../../../site/city2d-rebuild-physics.js';
import {designService} from './services.mjs';
import {specializedProgrammes} from '../xl-map-02-d-specialized-programmes.mjs';
import {readArtifact,hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const pins={
 'site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942',
 'development/map-versioning/rebuild/rail-yard-site.mjs':'8a52f6df0e90571fa02c6d649b585904ffe374143870ed02696e7ab2a10d1912',
 'development/map-versioning/rebuild/through-cover.mjs':'36486a3daadccf0ecbd86919b4c127d4afde633e81685929f3a069718e951a7f',
 'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb',
 'site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d',
 'site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed',
 'site/city2d-rebuild-physics.js':'da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744',
 'development/map-versioning/rebuild/services.mjs':'28e462c5083ba250aec043a458f8f233e0bed12d48d3bc45da8324cd3af825d1',
 'development/map-versioning/xl-map-02-d-specialized-programmes.mjs':'c69eca66d2ba0544a4f04db08f58cb00c5f25f91b37f364d0f32074ea03dca25',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'
};
const auth={sourceOnly:true,signedMapChanged:false,mayActivate:false,authorizesWrite:false,actualStructureCapacity:null,actualSkylineAllowance:null,actualUndergroundRailClearance:null,actualLandRights:null,actualConstructionApproval:null,actualFireEgressApproval:null,actualAccessibilityApproval:null,actualEquipmentAssets:null,actualEducationalProgramme:null,actualEnrolment:null,actualOperation:null};
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],area=r=>r[2]*r[3]/metre**2;
const overlap=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
const both=(spec,plan,ps)=>ps.every((p,i)=>floorClear(spec,plan,p,ps[i-1]??p,8))&&[...ps].reverse().every((p,i,a)=>floorClear(spec,plan,p,a[i-1]??p,8));
const refs={
 university:{count:329,lab:'teaching-lab',collab:'student-collaboration',office:'academic-office'},
 'masters-institute':{count:189,lab:'research-laboratory',collab:'graduate-workroom',office:'research-office'},
 'doctoral-research-institute':{count:189,lab:'research-laboratory',collab:'research-workroom',office:'research-office'}
};
export function higherEducationSupportEnvelope(spec){
 const ref=refs[spec?.type];ck(national&&metre===24&&ref&&spec.levels===3&&spec.programLevels===3&&spec.operatingCapacity===null&&eq(spec,designService(spec.type,{levels:3,programLevels:3})),'wrong original higher education profile');
 // A new unassigned fourth-floor envelope is a drawing, NOT an approved
 // storey count or changed spec. Never use this temporary shadow as map data.
 const shadow={...spec,levels:4},oldFloorSHA=[],shadowFloorSHA=[];
 for(let k=1;k<=3;k++){const original=serviceFloor(spec,k),shadowFloor=serviceFloor(shadow,k);ck(eq(original,shadowFloor),'original floor changed');oldFloorSHA.push(hash(original));shadowFloorSHA.push(hash(shadowFloor));}
 const lab0=serviceFloor(spec,2).rooms.find(r=>r.kind==='lab');ck(lab0&&area(lab0.rect)===72,'original lab source differs');
 const donor=serviceFloor(shadow,4),p=structuredClone(donor),roles=[ref.lab,ref.collab,ref.office,'sanitary'];
 ck(donor.rooms.length===4&&donor.rooms.every(r=>area(r.rect)===145+1/3),'unexpected native upper support plate');
 // Retain original native base stair/lift and four-room wall/door geometry.
 // Candidate room IDs are local proposal keys, never assigned formal IDs.
 p.fixtures=p.fixtures.filter(f=>!['4-0-0','4-2-0'].includes(f.room));
 const counters=[[83,42,23,17],[342,42,23,17],[83,86,23,17],[342,86,23,17],[83,130,23,17],[342,130,23,17]];
 p.fixtures.push(...counters.map(rect=>({kind:'counter',room:'4-0-0',rect})),...donor.fixtures.filter(f=>f.room==='4-1-0').map(f=>({kind:f.kind,room:'4-2-0',rect:[f.rect[0]-540,f.rect[1]+260,...f.rect.slice(2)]})));
 const candidateKey=id=>'unassigned-support-'+id;
 p.rooms.forEach((r,i)=>{r.id=candidateKey(r.id);r.kind=roles[i];r.label=roles[i];delete r.capacity;});
 p.fixtures.forEach(f=>{if(f.room)f.room=candidateKey(f.room);});
 ck(p.fixtures.every(f=>!f.room||inside(f.rect,p.rooms.find(r=>r.id===f.room).rect))&&p.fixtures.every((f,i)=>p.fixtures.slice(i+1).every(g=>!overlap(f.rect,g.rect)))&&p.fixtures.every(f=>p.walls.every(w=>!overlap(f.rect,w))),'new drawing fixture collision');
 ck(eq(p.walls,donor.walls)&&eq(p.core,donor.core)&&eq(p.entry,donor.entry),'donor wall/core differs');
 const roomPaths=p.rooms.map(r=>{const ps=[p.core,p.corridor,[r.door[0],p.corridor[1]],r.point];ck(both(shadow,p,ps),'support room approach blocked');return {candidateKey:r.id,points:ps,clear:true,actualTraversal:null};});
 const fixturePaths=p.fixtures.filter(f=>f.room).map(f=>{const r=p.rooms.find(q=>q.id===f.room),[x,y,w,h]=f.rect;
  const ps=[[x-9,y+h/2],[x+w+9,y+h/2],[x+w/2,y-9],[x+w/2,y+h+9]].map(t=>[r.point,[r.point[0],t[1]],t]).find(ps=>both(shadow,p,ps));ck(ps,'support marker approach blocked');return {room:f.room,kind:f.kind,rect:f.rect,points:ps,clear:true,actualEquipment:null};});
 const D=specializedProgrammes[spec.type].flatMap(f=>f.spaces),matches=p.rooms.slice(0,3).map(r=>{const match=D.filter(s=>s.use===r.kind);ck(match.length>0,'no original D purpose');const need=Math.max(...match.map(s=>s.areaM2));ck(area(r.rect)>=need,'proposed room below example');return {purpose:r.kind,exampleAreaM2:need,candidateAreaM2:area(r.rect),candidateKey:r.id,basis:'original-D-planning-example-not-legal-standard',actualFunction:null};});
 const measured=measureFloor(shadow,p);
 return {originalSpec:spec,originalFloorSHA:oldFloorSHA,shadowOriginalFloorSHA:shadowFloorSHA,unchangedOriginalDesignSeminarSeats:spec.capacity.amount,addedFormalSeminarSeats:0,originalLabM2:area(lab0.rect),sameLevelResizeNotCertified:true,proposalLevel:4,formalLevelAdded:false,proposedFootprintUnchanged:true,proposalFloor:p,proposalFloorSHA:hash(p),measuredCandidate:measured,roomPaths,fixturePaths,reference:matches,unassignedFormalRoomIds:null,additionalWorkstationMarkers:14,actualLabEquipment:null,actualVerticalTraversal:null,actualStairAndLiftExtension:null,...auth};
}
function originalSitesAndTrackScreen(a){
 const sites=[],counts={};let lines=0;const lineSet=new Set(),allTracks=[];
 for(const district of a.manifest.districts){
  const x=a.district(district.id);
  for(const place of x.places)for(const block of place.blocks){
   if(![...block[5],...block[6]].some(v=>Object.hasOwn(refs,x.specs[v<0?x.legacy[-v-1]?.[1]:v]?.type)))continue;
   for(const lot of readBlock(x,place,block).lots)if(Object.hasOwn(refs,lot.spec.type)){
    ck(lot.spec.levels===3&&lot.spec.programLevels===3&&lot.rect.length===4&&lot.rect.every(Number.isFinite),'wrong original site');
    counts[lot.spec.type]=(counts[lot.spec.type]??0)+1;
    sites.push({district:district.id,sourceDigest:district.digest,placeId:place.id,rawBlock: block.slice(0,5),id:lot.id,type:lot.spec.type,originalFootprint:lot.rect,originalDoor:lot.point,originalThreshold:lot.threshold,originalParkingSHA:hash(lot.bays),oldSpecSHA:hash(lot.spec),oldFoundationReferenceM:foundationM(3),newFoundationReferenceM:foundationM(4),trackContacts:[]});
   }
  }
  for(const l of x.metro?.lines??[]){
   lines++;ck(!lineSet.has(l.id)&&Number.isFinite(l.depthM)&&l.depthM>0,'duplicate or malformed original track');lineSet.add(l.id);
   for(const [kind,ps] of [['track',l.track],['returnTrack',l.returnTrack]])if(ps){
    ck(Array.isArray(ps)&&ps.length>=2&&ps.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)),'bad original track path');
    let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity;for(const [x,y] of ps){loX=Math.min(loX,x);loY=Math.min(loY,y);hiX=Math.max(hiX,x);hiY=Math.max(hiY,y);}
    allTracks.push({district:district.id,id:l.id,kind,depthM:l.depthM,sourceSHA:hash(ps),bounds:[loX,loY,hiX,hiY],ps});
   }
  }
 }
 ck(sites.length===707&&new Set(sites.map(s=>s.id)).size===707&&Object.keys(refs).every(t=>counts[t]===refs[t].count)&&lines===5500,'wrong original sites / rail inventory');
 // Same through-cover original clip 3m margin and 6m reserve. This is only
 // direct track screening; no individual pile data, yards, passage, shaft,
 // actual structure, height approval or full 3D map approval is asserted.
 const m=3*metre;let blocked=0,contacts=0;
 for(const s of sites){const [x,y,w,h]=s.originalFootprint;for(const t of allTracks){const [a,b,c,d]=t.bounds;if(c<x-m||a>x+w+m||d<y-m||b>y+h+m)continue;let selected=false;for(let i=1;i<t.ps.length;i++)if(clip(s.originalFootprint,t.ps[i-1],t.ps[i],m)){selected=true;break;}
    if(selected){contacts++;const old=foundationM(3)+6,next=foundationM(4)+6;s.trackContacts.push({district:t.district,lineId:t.id,path:t.kind,originalTrackSHA:t.sourceSHA,depthM:t.depthM,originalMinimumDepthM:old,proposedMinimumDepthM:next,depthBelowProposal:t.depthM<next});}
  }
  if(s.trackContacts.some(x=>x.depthBelowProposal))blocked++;
 }
 return {scope:'actual original lot and nationwide direct track clip only',sites,lines,paths:allTracks.length,contacts,blocked,completeRailAndUndergroundApproval:null,actualStructureApproval:null,approval:false};
}
export function reviewHigherEducationSupportEnvelope({parentRoot,priorCompressed}){
 for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong original native source '+path);
 const gzip=Buffer.from(priorCompressed,'base64'),raw=gunzipSync(gzip);ck(sha(gzip)==='996263d99ee8e6916ed928b9c482693e0f729782c64656681da8e080a36a1b40'&&sha(raw)==='ef299fefe5d40994fc9ea67df87077ee9f4ba779bd56b0402a3035cc0ca59e5d','wrong original #2502 report');
 const p=readArtifact(parentRoot),old=JSON.parse(raw);ck(p.pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'&&eq(old.pin,p.pin)&&old.mayActivate===false,'wrong original cohort');
 const candidates=old.profiles.filter(r=>Object.hasOwn(refs,r.profile.type)).map(r=>{const spec=designService(r.profile.type,{levels:r.profile.levels,programLevels:r.profile.programLevels});ck(hash(spec)===r.key&&r.count===refs[spec.type].count&&old.counts[spec.type]===r.count,'wrong native profile/count');return {sourceProfileSHA:r.key,originalBuildingCount:r.count,candidate:higherEducationSupportEnvelope(spec)}});
 ck(candidates.length===3&&candidates.reduce((n,r)=>n+r.originalBuildingCount,0)===707,'wrong higher-education cohort');
 const siteScreen=originalSitesAndTrackScreen(p);return {siteScreen,scope:'original-higher-education-707-unassigned-elevated-support-floor-envelope',pin:p.pin,pins,priorNationalReportSHA256:sha(raw),sourceBuildings:707,originalDesignSeminarSeats:707*220,proposedAdditionalGrossM2:candidates.reduce((n,r)=>n+r.originalBuildingCount*r.candidate.measuredCandidate.grossM2,0),actualAddedBuildingAreaM2:null,candidates,...auth};
}
