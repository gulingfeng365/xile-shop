// Pure source geometry candidate. This does not create property, transit or capacity.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {isDeepStrictEqual as eq} from 'node:util';
import {national,metre} from '../../../site/city2d-grid.js';
import {streetRect,pitch,rowDepth,sideSetback} from '../../../site/city2d-rebuild-block.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {cityEntrance} from '../../../site/city2d-rebuild-metro-city.js';
import {landIndex,siteConstraints} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {protectedLand} from './air/airfield-land.mjs';
import {readArtifact,hash} from './artifact.mjs';
import {root,sourceGeometryBlobs,pins,pin,check,sha,noAuthority,readExact,key,q4,valid,gi,cells,world,pt,grow,oldBlockGeometry,expanded,nativeAnnex,reservations,barrierIndex,verifyNativeSource} from './station-protected-institution-site-review.mjs';
const stationSupplementSHA='39e7726b1bf6acc023010555f9b54890613ae0deb9aa19b1b2e175caf5a5f6d4';
const annexNativeSourceBlobs={'site/city2d-rebuild-metro-city.js':'6a4e72fc0e5caac1219c7b26b70c2b4c01d29c58','site/city2d-rebuild-physics.js':'f2585929a410665e31698b10931a3ebe3978ccb5'};
/** Five actual city-metro host annexes: existing stations and all old lots remain.
 * No new site identity or design capacity grant; geometry only. */
export function inspectFiveCityStationAnnexes({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),repo=root,institutionBytes,schoolBytes,jointBytes,remainingBytes,stationRecheckBytes}={}){
 check(national&&metre===24,'national source required');verifyNativeSource(root);
 for(const [path,blob] of Object.entries(annexNativeSourceBlobs)){const bytes=readFileSync(join(root,path));check(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===blob,'canonical annex native source changed '+path);}
 const stationRecheck=readExact(stationRecheckBytes,stationSupplementSHA);
 const A=readExact(institutionBytes,pins.institution),B=readExact(schoolBytes,pins.school),J=readExact(jointBytes,pins.joint),R=readExact(remainingBytes,pins.remaining);
 const fixed=reservations(A,B,J,R),parent=readArtifact(parentRoot,pin),m=parent.manifest;
 check(stationRecheck?.scope==='signed-path-supplement-recheck-v1'&&eq(stationRecheck.parentPin,pin)&&stationRecheck.selected===21&&stationRecheck.conflicts===0&&stationRecheck.checked?.length===21&&stationRecheck.priorReportGitBlob==='7bf8db4d0b8dfc1119b4547c4e2575c8303c09bf'&&stationRecheck.checked.every(p=>valid(p.q)&&eq(streetRect(...p.q),p.worldEnvelope)&&p.conflict===null),'missing exact 21 station candidate reservations');
 for(const p of stationRecheck.checked)fixed.push({district:p.district,id:'station:'+p.blockKey,q:p.q,kind:'station'});
 for(let i=0;i<fixed.length;i++)check(!fixed.slice(0,i).some(p=>gi(p.q,fixed[i].q)),'fixed reservation collision');
 const cases=[["YD-BC-01-D01","xlu-yd-bc-01-main-0001-s6","xlb-yd-bc-01-main-0001-lt","YD-BC-01/main/0001:780:16777,7519"],["YD-CG-01-D01","xlu-yd-cg-01-main-0001-s14","xlb-yd-cg-01-main-0001-495","YD-CG-01/main/0001:5509:14352,3210"],["YD-HT-01-D01","xlu-yd-ht-01-main-0001-s10","xlb-yd-ht-01-main-0001-3vg","YD-HT-01/main/0001:5020:8027,1464"],["YD-XL-XLC-YX","xlu-yd-xl-xlc-main-0001-s58","xlb-yd-xl-xlc-main-0001-84p","YD-XL-XLC/main/0001:10533:9335,11639"],["YD-XL2-01-D01","xlu-yd-xl2-01-main-0001-s7","xlb-yd-xl2-01-main-0001-1gz","YD-XL2-01/main/0001:1907:7111,16012"]];
 const radiusM=800,maxWorld=radiusM*metre;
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
  const oldProof=sha(JSON.stringify(oldBlockGeometry(b))),view=openDistrict(s),gates=station.lines.map(lineId=>{const l=s.metro.lines.find(l=>l.id===lineId),g=l?.stations.find(g=>g.hub===station.id);check(g&&cityEntrance(view,l.id,g.id),'original native entrance not valid');return {lineId:l.id,stationId:g.id,originalGate:g,trackHash:sha(JSON.stringify(l.track)),returnTrackHash:l.returnTrack?sha(JSON.stringify(l.returnTrack)):null};});
  check(gates.length>0,'no old gate');
  const shapeOwner=settlements[id].find(z=>z.id===p.id),foot=footprints[id].find(z=>z.id===p.id);check(shapeOwner&&foot&&shapeOwner.name===p.name&&shapeOwner.kind===p.kind&&shapeOwner.districtId===id&&shapeOwner.cityId===s.city&&foot.properties.districtId===id&&Math.abs(shapeOwner.areaKm2-foot.properties.areaKm2)<.00001,'old land settlement differs');
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion}),shape=land.shapes.get(p.id);check(shape,'old land shape missing');
  const occupied=new Set();for(const z of s.places)for(const o of z.blocks)for(const c of cells(o))occupied.add(c);
  const held=new Set();for(const z of fixed)for(const c of cells(z.q))held.add(c);
  const spec=expanded(host),options=[],[i,j]=r,nearQ=q=>{const e=streetRect(...q);return Math.hypot(station.point[0]-Math.max(e[0],Math.min(station.point[0],e[0]+e[2])),station.point[1]-Math.max(e[1],Math.min(station.point[1],e[1]+e[3])))/metre;};
  for(let w=1;w<=4;w++)for(let h=1;h<=4;h++)for(let axis=0;axis<=1;axis++){
   const span=axis?h*720:w*840,depth=axis?w*840:h*720;if(span<2*sideSetback+pitch(spec)||depth<sideSetback+rowDepth(spec))continue;
   for(let x=i-32;x<=i+32;x++)for(let y=j-40;y<=j+40;y++){const q=[x,y,w,h];if(!valid(q))continue;const d=nearQ(q);if(d<=radiusM)options.push({q,axis,d});}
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
 return {scope:'five-native-city-host-annex-geometric-reservations-v1',pin,sourceGeometryBlobs:{...sourceGeometryBlobs,...annexNativeSourceBlobs},sourceProofDigests:pins,stationSupplement:{scope:stationRecheck.scope,sha256:stationSupplementSHA},priorReservationCounts:{institution:464,school:1822,remaining:148,station:21},radiusM,rows,counts:{cases:rows.length,selected:selected.length,unresolved:rows.length-selected.length},...noAuthority};
}
