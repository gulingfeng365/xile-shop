// Pure source geometry candidate. This does not create property, transit or capacity.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {isDeepStrictEqual as eq} from 'node:util';
import {national,metre} from '../../../site/city2d-grid.js';
import {streetRect,pitch,rowDepth,sideSetback} from '../../../site/city2d-rebuild-block.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {cityEntrance,cityPlatform} from '../../../site/city2d-rebuild-metro-city.js';
import {landIndex,siteConstraints} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {protectedLand} from './air/airfield-land.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {root,sourceGeometryBlobs,pins,pin,check,sha,noAuthority,readExact,key,q4,valid,gi,cells,world,pt,grow,oldBlockGeometry,expanded,nativeAnnex,reservations,barrierIndex,verifyNativeSource} from './station-protected-institution-site-review.mjs';
const stationSupplementSHA='39e7726b1bf6acc023010555f9b54890613ae0deb9aa19b1b2e175caf5a5f6d4';
const supplementalPins={"remaining":"88ed377760fd337993a499c565fa8f8ddea6df9021a253ba878bd91c939d7a85","stationRecheck":"39e7726b1bf6acc023010555f9b54890613ae0deb9aa19b1b2e175caf5a5f6d4","priorFive":"93313ec7d73ed1b0674f41f39663f13a1bb21bf9751b6084315d3d8c2af9e89b","freight":"5c898b49cd528c16bd7ddb966e566cce28fbbadd034cbe658bb9a2e9e7422749","factory":"619f262c1cd077556a02dbd6936147d20ba40002724ec4fcd858767da82e97a6","factoryFix":"bc6614e5942f8ddc3d4acc0417e71ead6edbc8d4305ab0b1d83d77b1e20126aa","school4":"1694d4301d17038cd045c9c1fcdc03d3ad2b0f16f2f42d55543f8f8e4461d53e","school5":"daf7b6a5aaf937b34445ae888e503b23bc4f1b465111bea7db49993f09fc0697","school6":"8cd9fbc28870c180ee97399cbde3f5c3ac95c61b7ffc5b6cf941784b936faeab"};
const latestPins={"freight2":"6ee5b9b699d609195929e065039747733549d061a3a79ae7bb340354ff4d23ad","factory3":"6e74b12b92d3e1b8831a9baedd73206adf7ed4c462b0b4ec58e455fe0eea46ca","sixProof":"127be8b804d8c6b0b4ddcc45a03410b231cc6349656addac72eb6dea05a77e09"};
const blockersSHA='6211752c31c0a8008f855c42f12ded247c06b446d474eb70a53a9961e960462c';
const supplementInventorySHA='834864ccffb141da3cb89f34d35af7344c136ee78ebfda15b6d802124377e94e';
const annexNativeSourceBlobs={'site/city2d-rebuild-metro-city.js':'6a4e72fc0e5caac1219c7b26b70c2b4c01d29c58','site/city2d-rebuild-physics.js':'f2585929a410665e31698b10931a3ebe3978ccb5'};
/** Final two actual city-metro host annexes; prior six result is exact and inherited: existing stations and all old lots remain.
 * No new site identity or design capacity grant; geometry only. */
export function inspectLastOwnReservedAnnex({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),repo=root,institutionBytes,schoolBytes,jointBytes,remainingBytes,stationRecheckBytes,priorFiveBytes,freight2Bytes,factory3Bytes,sixProofBytes,twoProofBytes,school4Bytes,school5Bytes,school6Bytes,blockersBytes,supplementRoot}={}){
 check(national&&metre===24,'national source required');verifyNativeSource(root);
 for(const [path,blob] of Object.entries(annexNativeSourceBlobs)){const bytes=readFileSync(join(root,path));check(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===blob,'canonical annex native source changed '+path);}
 const stationRecheck=readExact(stationRecheckBytes,stationSupplementSHA);
 const A=readExact(institutionBytes,pins.institution),B=readExact(schoolBytes,pins.school),J=readExact(jointBytes,pins.joint),R=readExact(remainingBytes,pins.remaining);
 const fixed=reservations(A,B,J,R),parent=readArtifact(parentRoot,pin),m=parent.manifest;
 check(stationRecheck?.scope==='signed-path-supplement-recheck-v1'&&eq(stationRecheck.parentPin,pin)&&stationRecheck.selected===21&&stationRecheck.conflicts===0&&stationRecheck.checked?.length===21&&stationRecheck.priorReportGitBlob==='7bf8db4d0b8dfc1119b4547c4e2575c8303c09bf'&&stationRecheck.checked.every(p=>valid(p.q)&&eq(streetRect(...p.q),p.worldEnvelope)&&p.conflict===null),'missing exact 21 station candidate reservations');
 for(const p of stationRecheck.checked)fixed.push({district:p.district,id:'station:'+p.blockKey,q:p.q,kind:'station'});

 const priorFive=readExact(priorFiveBytes,supplementalPins.priorFive),freight=readExact(freight2Bytes,latestPins.freight2),factory=readExact(factory3Bytes,latestPins.factory3),six=readExact(sixProofBytes,latestPins.sixProof),sc4=readExact(school4Bytes,supplementalPins.school4),sc5=readExact(school5Bytes,supplementalPins.school5),sc6=readExact(school6Bytes,supplementalPins.school6),blockers=readExact(blockersBytes,blockersSHA);
 check(eq(priorFive.pin,pin)&&priorFive.sourceOnly&&priorFive.mayActivate===false&&priorFive.counts.cases===5&&priorFive.counts.selected===5,'five host proof differs');
 const previousStations=new Set(priorFive.rows.map(x=>x.stationId));
 function reserve(d,q,kind){check(typeof d==='string'&&q.length===4&&q.every(Number.isSafeInteger)&&q[2]>0&&q[3]>0,'invalid supplemental reservation');fixed.push({district:d,q,kind});}
 const five=priorFive.rows.flatMap(x=>x.proposal?[{district:x.district,q:x.proposal.q}]:x.splitProposal.componentShapes.map(z=>({district:x.district,q:z.q})));check(five.length===11,'wrong five-host reservation count');for(const p of five)reserve(p.district,p.q,'prior-five-host');
 check(freight.plans.length===63&&freight.sourceOnly&&freight.mayActivate===false,'wrong freight scope');for(const p of freight.plans)reserve(p.district,p.best.q,'freight');
 const factoryRows=JSON.parse(gunzipSync(Buffer.from(factory.compressedReservations,'base64')));
 check(factoryRows.length===296&&factoryRows.reduce((n,[_,qs])=>n+qs.length,0)===7119&&factory.sourceOnly&&factory.mayActivate===false&&factory.currentDedicated===7119,'wrong current factory scope');
 for(const [d,qs] of factoryRows)for(const q of qs)reserve(d,q,'factory');
 const schoolRows=[sc4.thirteenDistricts,sc4.additionalMultiCampusDistrict,sc5.additional14DistrictV4Proof,sc5.additional3DistrictV4Proof,sc6];let multi=0,schoolKeys=new Set();
 for(const p of schoolRows)for(const d of p.districts)for(const r of d.rows)if(r.components?.length){const k=d.id+'\0'+r.sourceId;check(!schoolKeys.has(k),'duplicate new school');schoolKeys.add(k);for(const c of r.components){reserve(d.id,c.q,'new-school-component');multi++;}}
 check(multi===200&&schoolKeys.size===50,'wrong exact new school component set');
 // School/factory owners are separately resolving prior cross-purpose
 // reservation conflicts. Protect the UNION of both current exact sets,
 // do not certify them all disjoint or auto-release either.
 check(blockers.sourceOnly&&blockers.signedMap===false&&blockers.mayActivate===false&&blockers.sourceInventory===supplementInventorySHA&&blockers.rows.length===13&&blockers.digest==='0d4a0d16096caa1d67f5930e3dd0ac6a01daf86337b44b9c574f9dff482f44cd','wrong station blockers report');
 const inv=readExact(readFileSync(join(supplementRoot,'draft-inventory.json')),supplementInventorySHA);
 const allCases=[["YD-FY-01-D01","xlu-yd-fy-01-main-0001-s2","xlb-yd-fy-01-main-0001-du","YD-FY-01/main/0001:493:12082,17744"],["YD-FY-01-D01","xlu-yd-fy-01-main-0001-s9","xlb-yd-fy-01-main-0001-3ps","YD-FY-01/main/0001:4816:12130,17778"],["YD-FY-01-D01","xlu-yd-fy-01-main-0001-s25","xlb-yd-fy-01-main-0001-3o0","YD-FY-01/main/0001:4752:12127,17806"],["YD-XL-XLC-YX","xlu-yd-xl-xlc-main-0001-s5","xlb-yd-xl-xlc-main-0001-lo","YD-XL-XLC/main/0001:779:9387,11555"],["YD-XL-XLC-YX","xlu-yd-xl-xlc-main-0001-s8","xlb-yd-xl-xlc-main-0001-w0","YD-XL-XLC/main/0001:1148:9387,11639"],["YD-XL-XLC-YX","xlu-yd-xl-xlc-main-0001-s20","xlb-yd-xl-xlc-main-0001-7u1","YD-XL-XLC/main/0001:10150:9387,11513"],["YD-XL-XLC-YX","xlu-yd-xl-xlc-main-0001-s46","xlb-yd-xl-xlc-main-0001-x3","YD-XL-XLC/main/0001:1188:9405,11639"],["YD-YL-01-D01","xlu-yd-yl-01-main-0001-s27","xlb-yd-yl-01-main-0001-4hh","YD-YL-01/main/0001:5807:10295,6744"]];
 check(six.counts.cases===8&&six.counts.selected===6&&six.counts.unresolved===2&&six.sourceOnly&&six.mayActivate===false&&eq(six.pin,pin),'wrong six inherited proof');
 const inherited=six.rows.filter(r=>r.proposal);check(inherited.length===6,'wrong inherited geometries');
 for(const r of inherited){const p=r.proposal;check(valid(p.q)&&eq(streetRect(...p.q),p.worldEnvelope)&&!fixed.some(x=>gi(x.q,p.q))&&p.mayActivate===false,'older six candidate intersects revised prior reservation');reserve(r.district,p.q,'inherited-six-800m');}
 const cases=allCases.filter(([d,st])=>six.rows.some(r=>r.district===d&&r.stationId===st&&!r.proposal&&!r.splitProposal));
 check(cases.every(([d,st,h,b])=>!previousStations.has(st)&&blockers.rows.some(r=>r.district===d&&r.station===st&&r.host===h&&r.hostBlock.key===b))&&cases.length===2,'wrong unresolved host set');

 const two=readExact(twoProofBytes,'299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b'),last=two.rows.find(x=>!x.proposal&&!x.splitProposal),yl=two.rows.find(x=>x.proposal);
 check(two.sourceOnly&&two.mayActivate===false&&two.counts.selected===1&&two.counts.unresolved===1&&last?.stationId==='xlu-yd-xl-xlc-main-0001-s20'&&yl?.stationId==='xlu-yd-yl-01-main-0001-s27'&&eq(yl.proposal.q,[10295,6706,2,4])&&eq(two.pin,pin),'wrong remaining two-host proof');
 check(!fixed.some(p=>gi(p.q,yl.proposal.q)),'Yunling inherited candidate intersects current fixed reservations');reserve(yl.district,yl.proposal.q,'inherited-2000m');
 const id=last.district,stationId=last.stationId,hostId=last.hostId,blockKey=last.blockKey,s=parent.district(id),station=s.metro.city.stations.find(x=>x.id===stationId),ref=m.districts.find(x=>x.id===id),blocker=blockers.rows.find(x=>x.station===stationId),iv=inv.rows.find(x=>x.district===id);
 check(station?.plotId===hostId&&iv?.originalDigest===ref.digest,'last exact original owner differs');
 const p=s.places.find(p=>p.blocks.some(r=>key(p,r)===blockKey)),r=p?.blocks.find(r=>key(p,r)===blockKey),b=r&&readBlock(s,p,r),host=b?.lots.find(l=>l.id===hostId);
 check(host&&eq(host.point,station.point)&&eq(host.point,blocker.oldHostPoint)&&eq(blocker.hostBlock.originalBlock,r.slice(0,5)),'exact last original host differs');
 const ov=openDistrict(s),next=readExact(readFileSync(join(supplementRoot,'changed-districts',id+'.json')),iv.unsignedCandidateDigest),nv=openDistrict(next),newHost=nv.locate(hostId);
 check(newHost&&eq(newHost.point,blocker.newHostPoint),'exact last candidate differs');
 const gates=station.lines.map(lineId=>{const l=s.metro.lines.find(l=>l.id===lineId),g=l?.stations.find(g=>g.hub===station.id),proof=blocker.gates.find(t=>t.line===l.id&&t.gate===g?.id),newPlatform=cityPlatform(newHost,l.axis,l.offset,l.depthM)?.platform;
  check(g&&proof&&proof.oldValid===true&&proof.newValid===false&&cityEntrance(ov,l.id,g.id)&&!cityEntrance(nv,l.id,g.id)&&eq(g.platform,proof.oldPlatform)&&eq(newPlatform,proof.newPlatform)&&!eq(g.platform,newPlatform),'last actual rail gate mismatch');
  return {lineId:l.id,stationId:g.id,originalGate:g,trackHash:sha(JSON.stringify(l.track)),returnTrackHash:l.returnTrack?sha(JSON.stringify(l.returnTrack)):null,newCandidatePlatform:newPlatform};
 });
 const own=R.reservations.filter(z=>z.district===id&&z.settlementId===p.id&&z.blockKey===blockKey&&z.targets.length===1&&z.targets[0].id===hostId&&z.targets[0].type===host.spec.type);
 check(own.length===1&&own[0].componentBlocks.length===1&&eq(own[0].q,own[0].componentBlocks[0])&&eq(own[0].q,[9376,11396,4,3]),'exact existing same-owner reservation unavailable');
 const q=own[0].q,env=streetRect(...q),ownFixed=fixed.filter(z=>z.kind==='remaining'&&z.district===id&&z.id==='remaining:'+blockKey&&eq(z.q,q));
 check(ownFixed.length===1&&!fixed.some(z=>z!==ownFixed[0]&&gi(z.q,q)),'existing same-owner reserved shape overlaps another current reservation');
 // It is an already protected reservation; no new block allocation or
 // release. Only the interpretation as future independent geometry changes.
 for(const d of m.districts){const z=parent.district(d.id);for(const a of z.places)for(const old of a.blocks)check(!gi(q,old),'existing draft reserve intersects original signed block');}
 const {base}=nationalIndex(),regions=world(repo,'regions.json'),hydro=world(repo,'hydrology.json'),transport=world(repo,'transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.sourceGeometryVersion===base.sourceGeometryVersion&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original land changed');
 const boundary=base.shards.find(x=>x.districtId===id),region=regions.find(x=>x.id===id),footprints=world(repo,'settlement-footprints.geojson').features.filter(f=>f.properties.districtId===id),landCells=world(repo,'land-cells.json').filter(r=>r[0]===id),settlement=world(repo,'settlements.json').find(x=>x.id===p.id),foot=footprints.find(f=>f.id===p.id);
 check(boundary?.digest===ref.adminDigest&&region&&settlement?.name===p.name&&settlement.kind===p.kind&&settlement.cityId===s.city&&Math.abs(settlement.areaKm2-foot.properties.areaKm2)<.00001,'original same-settlement land proof differs');
 const land=landIndex({boundary:boundary.payload.boundary,footprints,landCells,constraints:siteConstraints(hydro,transport),expansionKm2:region.constructionKm2.expansion});
 const barriers=barrierIndex(parent,[env],new Set(),new Set()),spec=expanded(host),oldProof=sha(JSON.stringify(oldBlockGeometry(b)));
 let layout=null,reason=null;
 if(barriers.hit(env))reason='signed rail/airport protected';
 else if(!land.eligible(land.shapes.get(p.id),...q))reason='original land ineligible';
 else if(!protectedLand().land(env))reason='additional original transport constraint';
 else for(const axis of [0,1]){layout=nativeAnnex(s,p,host,spec,q,axis);if(layout)break;}
 if(!layout&&!reason)reason='same-owner reserve does not fit full reference geometry';
 check(oldProof===sha(JSON.stringify(oldBlockGeometry(readBlock(s,p,r))))&&gates.every(g=>cityEntrance(ov,g.lineId,g.stationId)),'original gate changed');
 const proposal=layout?{q,worldEnvelope:env,...layout,oldReservedSourceKind:'exact existing 148 same host; no new land allocation',doorStraightLineM:Math.hypot(layout.prospectiveDoor[0]-host.point[0],layout.prospectiveDoor[1]-host.point[1])/metre,actualPedestrianConnection:null,newDesignCapacity:null,newOperatingCapacity:null,...noAuthority}:null;
 return {scope:'remaining-original-station-host-existing-own-reservation-geometric-review-v1',pin,sourceAdditionalPins:{...supplementalPins,...latestPins,remainingTwo:'299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b',blockers: blockersSHA,inventory:supplementInventorySHA},priorEightInheritedSeven:true,priorGeometryReservationsNewlyAllocated:0,ownReservation:own[0],district:id,stationId,hostId,hostName:host.name,blockKey,oldBlockRecord:r,oldBlockProof:oldProof,originalStation:station,originalGates:gates,oldHostSpec:host.spec,expandedReferenceSpec:spec,additionalGrossTargetM2:spec.grossM2-host.spec.grossM2,additionalUsableTargetM2:spec.usableM2-host.spec.usableM2,proposal,reason,requiresNativeOwnerApproval:true,actualIndependentAnnexOperation:null,...noAuthority};
}
