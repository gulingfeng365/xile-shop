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
export function inspectFinalTwoCityStationAnnexes({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),repo=root,institutionBytes,schoolBytes,jointBytes,remainingBytes,stationRecheckBytes,priorFiveBytes,freight2Bytes,factory3Bytes,sixProofBytes,school4Bytes,school5Bytes,school6Bytes,blockersBytes,supplementRoot}={}){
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
 const radiusM=2000,maxWorld=radiusM*metre;
 const windows=cases.map(([id,st])=>{const z=parent.district(id).metro.city.stations.find(x=>x.id===st);check(z&&pt(z.point),'original station missing');return grow([z.point[0],z.point[1],0,0],maxWorld+4*840);});
 const barriers=barrierIndex(parent,windows,new Set(),new Set());
 const {base}=nationalIndex(),regions=world(repo,'regions.json'),hydro=world(repo,'hydrology.json'),transport=world(repo,'transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.sourceGeometryVersion===base.sourceGeometryVersion&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original land differs');
 const footprints=Object.groupBy(world(repo,'settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world(repo,'land-cells.json'),r=>r[0]),settlements=Object.groupBy(world(repo,'settlements.json'),r=>r.districtId),constraints=siteConstraints(hydro,transport),surfaceGuard=protectedLand();
 const rows=[];
 for(const [id,stationId,hostId,blockKey] of cases){
  const s=parent.district(id),ref=m.districts.find(r=>r.id===id),boundary=base.shards.find(r=>r.districtId===id),region=regions.find(r=>r.id===id),station=s.metro.city.stations.find(x=>x.id===stationId);
  check(boundary?.digest===ref.adminDigest&&region&&station?.plotId===hostId,'old city station binding differs');
  const p=s.places.find(p=>p.blocks.some(r=>key(p,r)===blockKey)),r=p?.blocks.find(r=>key(p,r)===blockKey),b=r&&readBlock(s,p,r),host=b?.lots.find(l=>l.id===hostId);check(host&&eq(host.point,station.point),'old host point differs');
  const blocker=blockers.rows.find(z=>z.station===stationId),iv=inv.rows.find(z=>z.district===id);check(iv?.originalDigest===ref.digest&&eq(blocker.oldHostPoint,host.point)&&eq(blocker.hostBlock.originalBlock,r.slice(0,5)),'blocker original host mismatch');const next=readExact(readFileSync(join(supplementRoot,'changed-districts',id+'.json')),iv.unsignedCandidateDigest),nv=openDistrict(next),newHost=nv.locate(hostId);check(newHost&&eq(newHost.point,blocker.newHostPoint),'actual candidate host mismatch');
  const oldProof=sha(JSON.stringify(oldBlockGeometry(b))),view=openDistrict(s),gates=station.lines.map(lineId=>{const l=s.metro.lines.find(l=>l.id===lineId),g=l?.stations.find(g=>g.hub===station.id);const proof=blocker.gates.find(z=>z.line===l.id&&z.gate===g?.id),newPlatform=cityPlatform(newHost,l.axis,l.offset,l.depthM)?.platform;check(g&&proof&&proof.oldValid===true&&proof.newValid===false&&cityEntrance(view,l.id,g.id)&&!cityEntrance(nv,l.id,g.id)&&eq(g.platform,proof.oldPlatform)&&eq(newPlatform,proof.newPlatform)&&!eq(g.platform,newPlatform),'actual original and invalid candidate gate differ');return {lineId:l.id,stationId:g.id,originalGate:g,trackHash:sha(JSON.stringify(l.track)),returnTrackHash:l.returnTrack?sha(JSON.stringify(l.returnTrack)):null,candidateNewPlatform:newPlatform,actualOriginalGateValid:true,actualUnsignedNewGateValid:false};});
  check(gates.length>0&&gates.length===blocker.gates.length,'wrong old gate count');
  const shapeOwner=settlements[id].find(z=>z.id===p.id),foot=footprints[id].find(z=>z.id===p.id);check(shapeOwner&&foot&&shapeOwner.name===p.name&&shapeOwner.kind===p.kind&&shapeOwner.districtId===id&&shapeOwner.cityId===s.city&&foot.properties.districtId===id&&Math.abs(shapeOwner.areaKm2-foot.properties.areaKm2)<.00001,'old land settlement differs');
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion}),shape=land.shapes.get(p.id);check(shape,'old land shape missing');
  const occupied=new Set();for(const z of s.places)for(const o of z.blocks)for(const c of cells(o))occupied.add(c);
  const held=new Set();for(const z of fixed)for(const c of cells(z.q))held.add(c);
  const spec=expanded(host),options=[],[i,j]=r,nearQ=q=>{const e=streetRect(...q);return Math.hypot(station.point[0]-Math.max(e[0],Math.min(station.point[0],e[0]+e[2])),station.point[1]-Math.max(e[1],Math.min(station.point[1],e[1]+e[3])))/metre;};
  for(let w=1;w<=4;w++)for(let h=1;h<=4;h++)for(let axis=0;axis<=1;axis++){
   const span=axis?h*720:w*840,depth=axis?w*840:h*720;if(span<2*sideSetback+pitch(spec)||depth<sideSetback+rowDepth(spec))continue;
   for(let x=i-64;x<=i+64;x++)for(let y=j-75;y<=j+75;y++){const q=[x,y,w,h];if(!valid(q))continue;const d=nearQ(q);if(d<=radiusM)options.push({q,axis,d});}
  }
  options.sort((a,b)=>a.d-b.d||a.q[2]*a.q[3]-b.q[2]*b.q[3]||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.axis-b.axis);
  const counts={options:options.length,examined:0,oldOccupied:0,fixedReservations:0,protectedRailAirport:0,originalLand:0,nativeLayout:0,additionalTransport:0,doorExceedsBudget:0};let proposal=null;
  for(const o of options){const {q,axis}=o;counts.examined++;const cs=cells(q);if(cs.some(c=>occupied.has(c))){counts.oldOccupied++;continue;}if(cs.some(c=>held.has(c))){counts.fixedReservations++;continue;}const envelope=streetRect(...q);if(barriers.hit(envelope)){counts.protectedRailAirport++;continue;}if(!land.eligible(shape,...q)){counts.originalLand++;continue;}const z=nativeAnnex(s,p,host,spec,q,axis);if(!z){counts.nativeLayout++;continue;}if(!surfaceGuard.land(envelope)){counts.additionalTransport++;continue;}const doorM=Math.hypot(z.prospectiveDoor[0]-station.point[0],z.prospectiveDoor[1]-station.point[1])/metre;if(doorM>radiusM){counts.doorExceedsBudget++;continue;}
   proposal={q,worldEnvelope:envelope,...z,doorStraightLineM:doorM,actualPedestrianConnection:null,designEnvelopeOnly:true,originalDesignCapacityPreserved:host.spec.capacity,newDesignCapacity:null,newOperatingCapacity:null,...noAuthority};fixed.push({district:id,id:'new-annex:'+blockKey,q,kind:'annex'});break;
  }

  // If the full expanded reference cannot be placed as one shape, try a
  // conservative split envelope using only the unchanged old host geometry
  // as measured low-risk building shapes. A geometry block is not itself
  // an operating mall or a new capacity/identity. All needed shapes must fit,
  // otherwise none is reserved. Every original lot remains untouched.
  let splitProposal=null,splitCounts=null;
  if(!proposal&&host.spec.type==='multi-tenant-shopping-centre'){
   const z=host.spec,needed=Math.max(Math.ceil((spec.grossM2-z.grossM2)/z.grossM2),Math.ceil((spec.usableM2-z.usableM2)/z.usableM2));
   check(needed>=2&&needed<=4,'unexpected split geometry count');
   const shapes=[],trials=[];
   for(let w=1;w<=4;w++)for(let h=1;h<=4;h++)for(let axis=0;axis<=1;axis++){const span=axis?h*720:w*840,depth=axis?w*840:h*720;if(span<2*sideSetback+pitch(z)||depth<sideSetback+rowDepth(z))continue;for(let x=i-32;x<=i+32;x++)for(let y=j-40;y<=j+40;y++){const q=[x,y,w,h];if(!valid(q))continue;const d=nearQ(q);if(d<=radiusM)trials.push({q,axis,d});}}
   trials.sort((a,b)=>a.d-b.d||a.q[2]*a.q[3]-b.q[2]*b.q[3]||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.axis-b.axis);
   splitCounts={requiredShapes:needed,options:trials.length,examined:0,oldOccupied:0,fixedReservations:0,protectedRailAirport:0,originalLand:0,nativeLayout:0,additionalTransport:0,doorExceedsBudget:0,selectedShapes:0};
   for(const o of trials){const {q,axis}=o,c=cells(q),env=streetRect(...q);splitCounts.examined++;if(c.some(a=>occupied.has(a))){splitCounts.oldOccupied++;continue;}if(c.some(a=>held.has(a))||shapes.some(a=>gi(a.q,q))){splitCounts.fixedReservations++;continue;}if(barriers.hit(env)){splitCounts.protectedRailAirport++;continue;}if(!land.eligible(shape,...q)){splitCounts.originalLand++;continue;}const g=nativeAnnex(s,p,host,z,q,axis);if(!g){splitCounts.nativeLayout++;continue;}if(!surfaceGuard.land(env)){splitCounts.additionalTransport++;continue;}const doorM=Math.hypot(g.prospectiveDoor[0]-station.point[0],g.prospectiveDoor[1]-station.point[1])/metre;if(doorM>radiusM){splitCounts.doorExceedsBudget++;continue;}
    shapes.push({q,worldEnvelope:env,...g,doorStraightLineM:doorM,measuredGeometryTemplate:{type:z.type,levels:z.levels,grossM2:z.grossM2,usableM2:z.usableM2,specSHA256:sha(JSON.stringify(z))},actualPedestrianConnection:null,newDesignCapacity:null,...noAuthority});if(shapes.length===needed)break;
   }
   // If the old full-size envelopes cover gross area but leave a small
   // physical net-area deficit, use a DEMONSTRATED existing signed retail
   // geometry template from this same district, never another business ID
   // or capacity. This is an accessory physical shell only.
   const remainingNet=spec.usableM2-z.usableM2-shapes.reduce((n,a)=>n+a.measuredGeometryTemplate.usableM2,0),remainingGross=spec.grossM2-z.grossM2-shapes.reduce((n,a)=>n+a.measuredGeometryTemplate.grossM2,0);
   if(shapes.length===needed-1&&remainingNet>0&&remainingNet<=100&&remainingGross<=0){
    const ix=s.specs.findIndex(k=>k.kind==='service'&&k.type==='shop'&&k.use==='retail'&&k.levels===1&&k.usableM2>=remainingNet),a=s.specs[ix];check(a,'original accessory retail shape missing');
    const candidates=[];for(let w=1;w<=4;w++)for(let h=1;h<=4;h++)for(let axis=0;axis<=1;axis++){const span=axis?h*720:w*840,depth=axis?w*840:h*720;if(span<2*sideSetback+pitch(a)||depth<sideSetback+rowDepth(a))continue;for(let x=i-32;x<=i+32;x++)for(let y=j-40;y<=j+40;y++){const q=[x,y,w,h];if(valid(q)){const d=nearQ(q);if(d<=radiusM)candidates.push({q,axis,d});}}}
    candidates.sort((a,b)=>a.d-b.d||a.q[2]*a.q[3]-b.q[2]*b.q[3]||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.axis-b.axis);
    splitCounts.accessorySearch={actualSignedTemplateIndex:ix,remainingGross,remainingNet,options:candidates.length,examined:0,found:false};
    for(const o of candidates){const {q,axis}=o,c=cells(q),env=streetRect(...q);splitCounts.accessorySearch.examined++;if(c.some(a=>occupied.has(a)||held.has(a))||shapes.some(a=>gi(a.q,q))||barriers.hit(env)||!land.eligible(shape,...q))continue;
     const g=nativeAnnex(s,p,{bays:[]},a,q,axis);if(!g||!surfaceGuard.land(env))continue;
     const doorM=Math.hypot(g.prospectiveDoor[0]-station.point[0],g.prospectiveDoor[1]-station.point[1])/metre;if(doorM>radiusM)continue;
     shapes.push({q,worldEnvelope:env,...g,doorStraightLineM:doorM,accessoryGeometryOnly:true,measuredGeometryTemplate:{type:a.type,levels:a.levels,grossM2:a.grossM2,usableM2:a.usableM2,specSHA256:sha(JSON.stringify(a)),actualSourceSpecIndex:ix},actualPedestrianConnection:null,newDesignCapacity:null,...noAuthority});splitCounts.accessorySearch.found=true;break;
    }
   }
   splitCounts.selectedShapes=shapes.length;
   const combinedGrossM2=shapes.reduce((n,a)=>n+a.measuredGeometryTemplate.grossM2,0),combinedUsableM2=shapes.reduce((n,a)=>n+a.measuredGeometryTemplate.usableM2,0);
   if(shapes.length===needed&&combinedGrossM2>=spec.grossM2-z.grossM2&&combinedUsableM2>=spec.usableM2-z.usableM2){splitProposal={componentShapes:shapes,combinedGrossM2,combinedUsableM2,additionalGrossTargetM2:spec.grossM2-z.grossM2,additionalUsableTargetM2:spec.usableM2-z.usableM2,designEnvelopeOnly:true,actualPedestrianConnection:null,newDesignCapacity:null,...noAuthority};for(const a of shapes)fixed.push({district:id,id:'new-annex-split:'+blockKey+':'+a.q.join(','),q:a.q,kind:'annex'});}
  }
  check(sha(JSON.stringify(oldBlockGeometry(readBlock(s,p,r))))===oldProof&&gates.every(g=>cityEntrance(view,g.lineId,g.stationId)),'old native owner changed');
  rows.push({district:id,stationId,hostId,hostName:host.name,blockKey,originalDigest:ref.digest,oldBlockRecord:r,oldBlockProof:oldProof,oldGeometry:oldBlockGeometry(b),originalStation:station,originalGates:gates,oldHostSpec:host.spec,expandedReferenceSpec:spec,additionalGrossTargetM2:spec.grossM2-host.spec.grossM2,additionalUsableTargetM2:spec.usableM2-host.spec.usableM2,counts,proposal,splitCounts,splitProposal,required:['native MAP compilation and actual road/footway owner connection before any change','institution owner must allocate residual rooms within envelope; never create additional duplicate capacity or title','original city station, entrances, platform, return path, track IDs and existing old host site remain unchanged','full land, build, structural and transfer approval'],...noAuthority});
 }
 const selected=rows.filter(r=>r.proposal||r.splitProposal),newEnvelopes=selected.flatMap(r=>r.proposal?[r.proposal]:r.splitProposal.componentShapes);for(const d of m.districts){const s=parent.district(d.id);for(const p of s.places)for(const b of p.blocks)check(!newEnvelopes.some(x=>gi(x.q,b)),'annex intersects other original national block');}
 return {scope:'final-two-additional-city-station-annex-expanded-planning-v1',pin,sourceGeometryBlobs:{...sourceGeometryBlobs,...annexNativeSourceBlobs},sourceProofDigests:pins,stationSupplement:{scope:stationRecheck.scope,sha256:stationSupplementSHA},sourceAdditionalPins:{...supplementalPins,...latestPins,blockers: blockersSHA,inventory:supplementInventorySHA},priorReservationCounts:{institution:464,school:1822,remaining:148,station:21,priorFive:11,freight:63,factory:7119,schoolExtraComponents:200,inheritedSix:6},priorCrossPurposeConflictsNotCertified:true,radiusM,planningRadiusOnly:true,operationalTransitAccessLimitChanged:false,inheritedSixValidatedCurrentReservations:true,inheritedSixRecomputed:false,rows,counts:{cases:rows.length,selected:selected.length,unresolved:rows.length-selected.length},...noAuthority};
}
