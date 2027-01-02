// Exact signed original geometry; TWO source-only replacement blocks, never a map publication.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import {nationalIndex} from './build.mjs';
import {landIndex,siteConstraints} from './land.mjs';
import {readArtifact,encode,sha,hash} from './artifact.mjs';
import {buildSignedSchoolSurfaceBarrierIndex} from './school-campus-land-preflight.mjs';
import {auditBlock,emptyStats} from './placement.mjs';
import {railCover} from './through-cover.mjs';
import {streetRect,overlaps} from '../../../site/city2d-rebuild-block.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {clip} from '../../../site/city2d-rebuild-physics.js';
import {bayId} from '../../../site/city2d-map-contract.js';
import {airports} from '../../../site/city2d-rebuild-air-airport.js';
import {remoteAirportCampusCandidate} from '../../../site/city2d-rebuild-air-campus-candidate.js';
import {railYardGeometry} from '../../../site/city2d-rebuild-yard.js';
import {national,metre} from '../../../site/city2d-grid.js';
const check=(ok,m)=>{if(!ok)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exactPin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'};
const sourceProofSHA256=Object.freeze({"factory":"6e74b12b92d3e1b8831a9baedd73206adf7ed4c462b0b4ec58e455fe0eea46ca","shared":"010e21f6fef6f57d50bbbc65830438a00829e237afddd52804f4bf5a537c5493","freight":"6ee5b9b699d609195929e065039747733549d061a3a79ae7bb340354ff4d23ad","station21":"39e7726b1bf6acc023010555f9b54890613ae0deb9aa19b1b2e175caf5a5f6d4","five":"93313ec7d73ed1b0674f41f39663f13a1bb21bf9751b6084315d3d8c2af9e89b","eight":"127be8b804d8c6b0b4ddcc45a03410b231cc6349656addac72eb6dea05a77e09","two":"299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b","last":"5dbec5b58b335ca81311bd843181297be163e1890b563fc4b69a23dd16f1e23c","school4":"1694d4301d17038cd045c9c1fcdc03d3ad2b0f16f2f42d55543f8f8e4461d53e","school5":"daf7b6a5aaf937b34445ae888e503b23bc4f1b465111bea7db49993f09fc0697","school6a":"8cd9fbc28870c180ee97399cbde3f5c3ac95c61b7ffc5b6cf941784b936faeab","school6b":"6c7dc477c22cf017015dd2c1b4e10ca6467f1f7697aeb0585db0bf21e0614ba7"});
const projectionSHA='ab16fe90406900cb81f8f1eabfed95a5d08151c45827218f660dc670eb8215f3';
const targets=Object.freeze([
 {district:'YD-XL-03-D02',settlement:'YD-XL-03/town/0010',serial:67,originalGrid:[8513,8956,3,2,0],badGrid:[8509,8951,4,3,0],expectedGrid:[8506,8956,4,3,0],originalDigest:'6ff2902bec06e228c44ca491ab8184c9c2addd4f3bbc515cbe52d68bdaded297',priorDraftDigest:'eb4c01177e8f8459cf8b16e58e98b7f803fa55823690df69d7e2db74ed274626',candidateDigest:'6af0281e00d0baab109870231a036504f71e6206622f4cd8315dad8a202fc421',line:'xlr-through-4e85cc74efd285aa5217',tower:'xlb-yd-xl-03-town-0010-1v',hospital:'xlb-yd-xl-03-town-0010-20',cover:[10.2,19.8,10.2]},
 {district:'YD-FY-01-D01',settlement:'YD-FY-01/main/0001',serial:266,originalGrid:[12094,17820,3,2,0],badGrid:[12115,17878,4,3,0],expectedGrid:[12139,17860,4,3,0],originalDigest:'e1c731dd449b27735e5c85d2054ce2e7a19356ca2121f4fe386d2d5593593cae',priorDraftDigest:'c5f04dab053e730df5b8098f419221d4bd3fd13e97ae53133ee9820b939ab5c1',candidateDigest:'404f8bf4650f3b82367657efafbb69c2ca1c3a0396bd8bc124a9e85a06c0ddf8',line:'xlr-local-xlb-yd-fy-01-main-0001-njx',tower:'xlb-yd-fy-01-main-0001-7g',hospital:'xlb-yd-fy-01-main-0001-7j',cover:[12.6,22.8,12.6]}
]);
const authority=Object.freeze({sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false,actualLandRights:null,actualTitleLeaseParkingRights:null,actualRoadAccess:null,actualStructure:null,actualGeotechnicalPileEvidence:null,actualMigrationApproval:null,actualOperatingCapacity:null,actualTrainMovement:null});
const exact=(value,digest,label)=>{check(value instanceof Uint8Array&&sha(value)===digest,'wrong original '+label+' bytes');return JSON.parse(value)};
const grid=q=>Array.isArray(q)&&q.length>=4&&q.slice(0,4).every(Number.isSafeInteger)&&q[2]>0&&q[3]>0;
function cells(q){check(grid(q),'invalid reservation grid');const a=[];for(let x=q[0];x<q[0]+q[2];x++)for(let y=q[1];y<q[1]+q[3];y++)a.push(x+':'+y);return a;}
function districtKey(row,label){
 check(row&&typeof row==='object'&&!Array.isArray(row),'invalid '+label+' district row');
 const id=row.id??row.district;
 check(typeof id==='string'&&/^YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/.test(id)&&
  (row.id==null||row.district==null||row.id===row.district),'missing or conflicting '+label+' district identity');
 return id;
}
function reservationGrid(q){check(grid(q)&&q.length===4&&q[0]>=0&&q[1]>=0,'invalid exact station reservation q');return q;}
function splitGrids(split){
 if(split==null)return [];
 check(split&&typeof split==='object'&&!Array.isArray(split),'invalid station split geometry');
 const modern=split.componentShapes,legacy=split.components;
 function decode(rows){check(Array.isArray(rows)&&rows.length>0,'missing station split component geometry');return rows.map(v=>reservationGrid(v?.q));}
 const a=modern==null?null:decode(modern),b=legacy==null?null:decode(legacy);
 check((a||b)&&(!a||!b||same(a,b)),'missing or conflicting station split components');
 return a??b;
}
function projectAnnex(r,id){
 check(Array.isArray(r.rows),'missing station annex rows');
 const selected=[];
 for(const row of r.rows){const owner=districtKey(row,'station annex');
  const single=row.proposal==null?[]:[reservationGrid(row.proposal.q)],split=splitGrids(row.splitProposal);
  check(!(single.length&&split.length),'conflicting single and split station reservations');
  if(owner===id)selected.push(...single,...split);
 }
 return selected;
}
// Independent raw-source verification. The checked-in compact projection is
// an exact, reproducible witness, not authority or a new land allocation.
export function projectRailRetargetReservations(rawReports){
 const reports=Object.fromEntries(Object.entries(sourceProofSHA256).map(([k,v])=>[k,exact(rawReports[k],v,k)]));
 const f=JSON.parse(gunzipSync(Buffer.from(reports.factory.compressedReservations,'base64'))),s=JSON.parse(gunzipSync(Buffer.from(reports.shared.compressedReservations,'base64')));
 function schoolDistricts(x,out=[]){if(x&&typeof x==='object'){if(Array.isArray(x.districts))out.push(...x.districts.map(d=>districtKey(d,'school')));for(const v of Object.values(x))schoolDistricts(v,out);}return out;}
 const newerSchool=['school4','school5','school6a','school6b'].flatMap(k=>schoolDistricts(reports[k]));
 const districts={};
 for(const t of targets){
  const id=t.district;check(!newerSchool.includes(id),'newer school candidate requires explicit projection');
  const freight=reports.freight.plans.filter(p=>p.district===id&&p.best?.q).map(p=>p.best.q);
  const station=reports.station21.checked.filter(p=>p.district===id).map(p=>p.q);
  const last=reports.last.district===id?[reports.last.ownReservation.q]:[];
  districts[id]=[...f.find(x=>x[0]===id)[1],...s.find(x=>x[0]===id)[1],...freight,...station,...projectAnnex(reports.five,id),...projectAnnex(reports.eight,id),...projectAnnex(reports.two,id),...last];
 }
 const bytes=encode({scope:'exact original reservation projection for two retained institutional reblock repairs',sourceProofSHA256,districts});
 check(sha(bytes)===projectionSHA,'reservation projection differs');return bytes;
}
const nativePins=Object.freeze({"development/map-versioning/rebuild/through-cover.mjs":"36486a3daadccf0ecbd86919b4c127d4afde633e81685929f3a069718e951a7f","development/map-versioning/rebuild/rail-yard-site.mjs":"8a52f6df0e90571fa02c6d649b585904ffe374143870ed02696e7ab2a10d1912","development/map-versioning/rebuild/build.mjs":"48c5e40fd5f16a731ab9c313cd5bed9338b3a6429aa32b348a25963778ab9520","development/map-versioning/rebuild/land.mjs":"a5c4bd4e0c46f0daf97f69ecd7d322e654d542f0669365cccc2d5b86708bec21","development/map-versioning/rebuild/artifact.mjs":"0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf","development/map-versioning/rebuild/school-campus-land-preflight.mjs":"de37c4dbfd368360b4e7ba78635f433959cfd0edf285f4e938bb455b2b446392","development/map-versioning/rebuild/placement.mjs":"85ef79dadce6acf9f1fb69059ffcd496e6386a1e6280f3f49e7fffeb2faa8d75","site/city2d-grid.js":"0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb","site/city2d-rebuild-block.js":"8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98","site/city2d-rebuild-district.js":"006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942","site/city2d-rebuild-physics.js":"da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744","site/city2d-rebuild-yard.js":"dcc750cef8c4663afc37ffa239db0d1dbc97fd26cc8e47b30c94bef26827798e","site/city2d-rebuild-air-airport.js":"1c070351a9e4657a177a4c96c036f892e582c57245ff92b9655de8257a4f3cbe","site/city2d-rebuild-air-campus-candidate.js":"ba6161c514390abab3850f49a6947d6ac414872b5bccd18960cd5fddcfce66b9","site/city2d-map-contract.js":"b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe"});
const landBlobs={'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'};
function world(root,name){const b=readFileSync(join(root,'design/world',name));if(landBlobs[name])check(createHash('sha1').update('blob '+b.length).update(Buffer.from([0])).update(b).digest('hex')===landBlobs[name],'land source differs '+name);return JSON.parse(b);}
const schoolSHA='46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df',jointSHA='f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4';
const airportAdditional=[[3880500,5388681.600000001,2880,1248],[3883408,5389240,72,72],[14349681.6,12044145.6,2880,1248],[14352848,12044736,72,72]];
const coords=l=>({point:l.point,rect:l.rect,parcel:l.parcel,threshold:l.threshold,facing:l.facing,approach:l.approach,sidewalk:l.sidewalk,corner:l.corner});
const polygonBox=p=>{const x=p.map(v=>v[0]),y=p.map(v=>v[1]);return[Math.min(...x),Math.min(...y),Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y)]};
const depthEqual=(a,b)=>Math.abs(a-b)<1e-9;
function paths(l){return [l.track,l.returnTrack??[]];}
export function reviewRailCoverRetargets({sourceRoot,parentRoot,inventoryBytes,priorDraftBytes,schoolBytes,jointBytes,projectionBytes}){
 check(national===true&&metre===24,'actual original national geometry frame required');
 for(const [p,h] of Object.entries(nativePins))check(sha(readFileSync(join(sourceRoot,p)))===h,'exact native source differs '+p);
 const projection=exact(projectionBytes,projectionSHA,'fixed reservation projection'),schools=exact(schoolBytes,schoolSHA,'signed school preflight'),joint=exact(jointBytes,jointSHA,'joint preflight'),inventory=exact(inventoryBytes,'834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e','613 institutional inventory');
 const parent=readArtifact(parentRoot,exactPin),m=parent.manifest,{base}=nationalIndex();check(same(parent.pin,exactPin)&&same(schools.pin,parent.pin)&&same(joint.pin,parent.pin)&&same(inventory.parentPin,parent.pin)&&inventory.counts.totalInstitutions===613&&m.districts.length===296,'wrong parent or prior geometry');
 const hydro=world(sourceRoot,'hydrology.json'),transport=world(sourceRoot,'transport-network.json'),regions=world(sourceRoot,'regions.json'),footprints=Object.groupBy(world(sourceRoot,'settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world(sourceRoot,'land-cells.json'),r=>r[0]),settlements=Object.groupBy(world(sourceRoot,'settlements.json'),r=>r.districtId);
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original land source differs');
 const constraints=siteConstraints(hydro,transport),air=airports.flatMap(a=>{const c=remoteAirportCampusCandidate(a.id);check(same(c.sourcePin,parent.pin)&&c.mayActivate===false,'wrong airport source');return[c.planningEnvelope,c.terminal.footprint,c.landside.plaza,c.landside.localStreet,c.landside.portalShaft,c.futureSideReservations.publicTransportAndParking,c.futureSideReservations.serviceAndLogistics]}).concat(airportAdditional);
 check(airports.length===20,'incomplete airport source');const rows=[],candidateBytes={};
 for(const t of targets){
  const id=t.district,old=parent.district(id),p=old.places.find(p=>p.id===t.settlement),r=p.blocks.find(r=>r[7]===t.serial),d=m.districts.find(d=>d.id===id),admin=base.shards.find(d=>d.districtId===id),region=regions.find(r=>r.id===id),iv=inventory.rows.find(x=>x.district===id);
  check(d.digest===t.originalDigest&&iv.originalDigest===d.digest&&iv.unsignedCandidateDigest===t.priorDraftDigest&&admin.digest===d.adminDigest&&same(r.slice(0,5),t.originalGrid),'old source block or draft pin differs');
  const bytes=priorDraftBytes[id],child=exact(bytes,t.priorDraftDigest,'prior unsigned child'),cp=child.places.find(p=>p.id===t.settlement),ix=cp.blocks.findIndex(r=>r[7]===t.serial),bad=cp.blocks[ix];
  check(same(child.metro,old.metro)&&same(bad.slice(0,5),t.badGrid)&&encode(child).equals(bytes),'old exact rail/child geometry differs');
  const land=landIndex({boundary:admin.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion});
  const settle=settlements[id].find(x=>x.id===p.id),foot=footprints[id].find(x=>x.id===p.id);check(settle?.districtId===id&&settle.cityId===old.city&&settle.name===p.name&&settle.kind===p.kind&&foot?.properties?.districtId===id&&Math.abs(settle.areaKm2-foot.properties.areaKm2)<.00001,'original settlement source mismatch');
  const oldBlock=readBlock(old,p,r),priorBlock=readBlock(child,cp,bad),occupied=new Set();
  for(const shard of [old,child])for(const place of shard.places)for(const br of place.blocks)if(shard===old||place.id!==p.id||br[7]!==t.serial)for(const c of cells(br))occupied.add(c);
  const school=schools.districts.find(x=>x.district===id),sj=joint.districts.find(x=>x.district===id);check(school.sourceDigest===d.digest,'wrong school district pin');
  const schoolQ=school.rows.filter(x=>x.candidate?.q).map(x=>sj?.selected.find(z=>z.id==='school:'+x.sourceId)?.option.q??x.candidate.q);
  for(const q of [...schoolQ,...projection.districts[id]])for(const c of cells(q))occupied.add(c);
  const q=t.expectedGrid,rect=streetRect(...q),shape=land.shapes.get(p.id);
  check(cells(q).every(c=>!occupied.has(c))&&land.eligible(shape,...q.slice(0,4))&&!buildSignedSchoolSurfaceBarrierIndex(old).hit(rect)&&air.every(a=>!overlaps(a,rect,.0001)),'replacement actual land/road/airport/reservation blocked');
  const options=land.sites(p.id,bad[2],bad[3],1,1);check(options.some(x=>x.i===q[0]&&x.j===q[1]),'replacement absent from original settlement site enumeration');
  const oldDepth=railCover(old),priorDepth=railCover(child),lineRows=old.metro.lines.map(l=>({id:l.id,depthM:l.depthM,old:oldDepth(paths(l)),prior:priorDepth(paths(l))}));
  const next=[...q,...bad.slice(5)];cp.blocks[ix]=next;const b=readBlock(child,cp,next),stats=emptyStats();auditBlock(b,stats);
  const address=oldBlock.lots.map((a,i)=>{const l=b.lots[i],prev=priorBlock.lots[i];check(a.id===l.id&&a.plotId===l.plotId&&prev.id===l.id&&same(prev.spec,l.spec)&&a.bays.length<=l.bays.length&&prev.bays.length===l.bays.length,'original lot/spec/parking lost');return{id:a.id,plotId:a.plotId,old:coords(a),prior:coords(prev),candidate:coords(l),oldParking:a.bays.map((x,j)=>({id:bayId(a.id,j+1),old:x,prior:prev.bays[j],candidate:l.bays[j]})),newParkingUnassigned:l.bays.length-a.bays.length};});
  check(address.length===8&&address.reduce((n,x)=>n+x.oldParking.length,0)===24&&address.reduce((n,x)=>n+x.newParkingUnassigned,0)===6&&b.lots.some(l=>l.id===t.tower)&&b.lots.some(l=>l.id===t.hospital&&l.spec.institutionalEnvelope==='v1-expanded'&&l.spec.operatingCapacity===null),'original institution/tower geometry mismatch');
  const newDepth=railCover(child);for(const x of lineRows){const l=old.metro.lines.find(l=>l.id===x.id);x.next=newDepth(paths(l));check(depthEqual(x.old,x.next)&&x.next<=x.depthM+1e-9,'native rail cover changed '+x.id);}
  const targetLine=lineRows.find(x=>x.id===t.line);check([targetLine.old,targetLine.prior,targetLine.next].every((v,i)=>depthEqual(v,t.cover[i])),'original depth blocker proof differs');
  const candidate=encode(child);check(sha(candidate)===t.candidateDigest&&same(child.metro,old.metro),'unexpected full candidate bytes');
  cp.blocks[ix]=bad;check(encode(child).equals(bytes),'full inverse failed');
  candidateBytes[id]=candidate;rows.push({district:id,settlement:p.id,serial:t.serial,originalDigest:d.digest,priorDraftDigest:t.priorDraftDigest,candidateDigest:t.candidateDigest,candidateBytes:candidate.length,oldRaw:r,badRaw:bad,nextRaw:next,rect,originalRailExact:true,fullByteInverse:true,sourceSiteOptions:options.length,protectedSchools:schoolQ.length,protectedOtherReservations:projection.districts[id].length,addressMap:address,stats,railLines:lineRows,targetLine,...authority});
 }
 // Global current signed through/return tracks and exact secondary exits;
 // local native yard geometry in the two affected original districts.
 let segments=0,secondaryExits=0,localYards=0;
 for(const d of m.districts){const s=parent.district(d.id);
  for(const l of s.metro.lines)for(const p of paths(l))for(let j=1;j<p.length;j++){segments++;for(const row of rows)check(!clip(row.rect,p[j-1],p[j],72),'national signed running track crosses candidate');}
  const stations=[...s.metro.lines.flatMap(l=>l.stations),...(s.metro.terminals??[]),...(s.metro.city?.stations??[])];for(const station of stations)for(const e of station.exits??[]){secondaryExits++;for(const row of rows)check(!overlaps(row.rect,e.rect,.0001)&&!clip(row.rect,e.point,e.shaft,8)&&!e.access.some((v,j)=>j>0&&clip(row.rect,e.access[j-1],v,8)),'national signed secondary platform exit crosses candidate');}
  const row=rows.find(x=>x.district===d.id);if(row)for(const y of s.metro.yards??[]){localYards++;const g=railYardGeometry(y,s.metro.lines);check(g.polygons.every(p=>!overlaps(row.rect,polygonBox(p),.0001))&&g.tracks.every(tr=>tr.points.every((p,j)=>j===0||!clip(row.rect,tr.points[j-1],p,72))),'local original yard overlaps candidate');}
 }
 check(segments===692970&&secondaryExits===779&&localYards===46,'incomplete original national/local source cover');
 return {candidateBytes,proof:{scope:'two exact replacement reblocks correcting native original rail cover without moving rail',pin:parent.pin,sourceProofSHA256,projectionSHA,schoolSHA,jointSHA,originalLandBlobs:landBlobs,globalSignedMainAndReturnSegments:segments,globalSecondaryExits:secondaryExits,localOriginalYards:localYards,rows,...authority}};
}
