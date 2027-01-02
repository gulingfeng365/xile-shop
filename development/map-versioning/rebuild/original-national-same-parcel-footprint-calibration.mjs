import{createHash}from'node:crypto';import{execFileSync}from'node:child_process';import assert from'node:assert/strict';
import fs from 'node:fs';import{pathToFileURL}from'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex'),sourceRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11';
const sourceBlobs=Object.freeze({'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','hydrology.json':'8374371304adf501e50b0afcd20ce9f7cb36a301','transport-network.json':'4c38cf1481960e09790fe822dea7aa81b6e0383d'});
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-7),inside=(a,b)=>a[0]>=b[0]-1e-7&&a[1]>=b[1]-1e-7&&a[0]+a[2]<=b[0]+b[2]+1e-7&&a[1]+a[3]<=b[1]+b[3]+1e-7;
const bounds=p=>{const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),x=Math.min(...xs),y=Math.min(...ys);return [x,y,Math.max(...xs)-x,Math.max(...ys)-y];};
const corners=([x,y,w,h])=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]];
const target=s=>s?.kind==='service'||s?.kind==='housing'&&s.type==='tower';
const qstep=6,minSide=12,minRear=24;
const immutable={actualTitle:null,actualLandRights:null,actualStructuralApproval:null,actualInteriorExpansion:null,actualNewRoadOrAccess:null,actualOperationalCapacity:null,formalWriteAuthorized:false,mayActivate:false};
const dKey=type=>({shop:'shop',office:'office',civic:'civic',clinic:'clinic','hospital-outpatient-and-ward':'hospital',school:'school','primary-school':'school','lower-secondary-school':'school','upper-secondary-school':'school',university:'higherEducation','masters-institute':'higherEducation','doctoral-research-institute':'higherEducation','manufacturing-workshop':'industrial','freight-logistics-terminal':'logistics',terminal:'terminal',airport:'airport'}[type]??null);
const scenarioArea=(programmes,type)=>{const k=dKey(type);return k?Math.max(...programmes[k].map(f=>f.grossM2)):null;};
const reportedNativePins=Object.freeze({'site/city2d-rebuild-yard.js':'dcc750cef8c4663afc37ffa239db0d1dbc97fd26cc8e47b30c94bef26827798e','site/city2d-rebuild-physics.js':'da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744','site/city2d-rebuild-block.js':'8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98','site/city2d-rebuild-district.js':'006267b3f879071579fecc55171f2b9b16a64b5b0a07ef5149b7cc95f4c8a942','site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb','development/map-versioning/rebuild/land.mjs':'a5c4bd4e0c46f0daf97f69ecd7d322e654d542f0669365cccc2d5b86708bec21','development/map-versioning/rebuild/school-campus-land-preflight.mjs':'3fc92a1d29b06d9a7b35a6d4890f7f7001912596424635cafdb7d445df6371d2','site/city2d-rebuild-air-catalog.js':'d2bf60fae332783ae015c5ba130c3cf9a659b29dfd4593a92b23bb3720159ae3','site/city2d-map-contract.js':'b5fb659b3b19babed9d2c2d8f9157244ae706a1ff4eb75c83070b2645509bebe','site/city2d-rebuild-air-airfield.js':'12d24d1e147fd6d71a98b5a78ca8d872f82f070e9425100671a3b2ed9ad9be40','site/city2d-rebuild-air-geometry.js':'b474a3cf2b08c676c40372b97a4d17b48a205ac33635f028f17bf6376e13408c','site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed','site/city2d-rebuild-air-airport.js':'1c070351a9e4657a177a4c96c036f892e582c57245ff92b9655de8257a4f3cbe','site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d'}),bindingPins=Object.freeze({...reportedNativePins,
 'development/map-versioning/rebuild/school-campus-site-review.mjs':'4a230145c62015e4c58e1ce20159c4deafbf280edeb09155ba3f582ef3139d4f',
 'development/map-versioning/rebuild/school-campus-native-candidate.mjs':'8f5ce06e60694272b09a5eaaf3df8d983894b2db828b3edbaf46d5758087c2f8',
 'development/map-versioning/xl-map-02-d-programme.mjs':'f4bc84e5a6fc0a33589f8771fe47b21876dd3b60a455b2afb5eadd9be14847ee',
 'development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf',
 'development/map-versioning/rebuild/build.mjs':'48c5e40fd5f16a731ab9c313cd5bed9338b3a6429aa32b348a25963778ab9520',
 'site/city2d-nation-data.js':'f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604'
});
const exactOriginalSourceHead='3f8337f05e92cbd448813c92dc3ef54f8463a970',trustedNative=new WeakSet();
export function assertOriginalNativeBytes(path,bytes){assert.ok(Object.hasOwn(bindingPins,path),'original source path not pinned');assert.equal(sha(bytes),bindingPins[path],'exact imported original native '+path);}
export function verifyOriginalNativeSourceRoot(sourceRoot){
 const root=fs.realpathSync(sourceRoot),git=(...a)=>execFileSync('git',a,{cwd:root,maxBuffer:128*1024*1024}).toString().trim();
 assert.equal(fs.realpathSync(git('rev-parse','--show-toplevel')),root,'actual original repository root');
 assert.equal(git('rev-parse','HEAD'),exactOriginalSourceHead,'exact reviewed original source HEAD required');
 assert.equal(git('status','--porcelain=v1','--untracked-files=no','--','site','development/map-versioning','design/world'),'','exact original source tracked tree must be clean');
 for(const n of Object.keys(bindingPins)){const file=root+'/'+n;assert.equal(fs.realpathSync(file),file,'original imported module must be inside verified source root');assertOriginalNativeBytes(n,fs.readFileSync(file));}
 return root;
}
export async function openOriginalNativeModules(sourceRoot){
 const root=verifyOriginalNativeSourceRoot(sourceRoot),load=n=>import(pathToFileURL(root+'/'+n).href);
 const [grid,block,district,boundary,schoolLand,land,artifact,programme,services,yard,airport]=await Promise.all([
 load('site/city2d-grid.js'),load('site/city2d-rebuild-block.js'),load('site/city2d-rebuild-district.js'),
 load('development/map-versioning/rebuild/school-campus-site-review.mjs'),load('development/map-versioning/rebuild/school-campus-land-preflight.mjs'),
 load('development/map-versioning/rebuild/land.mjs'),load('development/map-versioning/rebuild/artifact.mjs'),
 load('development/map-versioning/xl-map-02-d-programme.mjs'),load('site/city2d-rebuild-services.js'),
 load('site/city2d-rebuild-yard.js'),load('site/city2d-rebuild-air-airport.js')]);
 assert.equal(verifyOriginalNativeSourceRoot(root),root,'original actual import roots rechecked after imports');
 const comparisonProfiles=Object.freeze(Object.fromEntries(['hospital-outpatient-and-ward','multi-tenant-shopping-centre','office'].map(type=>{const s=services.serviceShell(type,type==='office'?{}:{institutionalEnvelope:services.institutionalEnvelopeVersion});return [type,{widthU:s.frontage,depthU:s.depth}];})));
 assert.deepEqual(comparisonProfiles,{'hospital-outpatient-and-ward':{widthU:1964,depthU:860},'multi-tenant-shopping-centre':{widthU:2436,depthU:1076},office:{widthU:892,depthU:416}});
 const native=Object.freeze({root,national:grid.national,metre:grid.metre,fromFloor:block.fromFloor,toFloor:block.toFloor,overlaps:block.overlaps,rearGap:block.rearGap,streetX:block.streetX,streetY:block.streetY,verge:block.verge,readBlock:district.readBlock,openVerifiedSchoolBoundaryContext:boundary.openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin:boundary.expectedSchoolSourcePin,buildSignedSchoolSurfaceBarrierIndex:schoolLand.buildSignedSchoolSurfaceBarrierIndex,surface:land.surface,siteConstraints:land.siteConstraints,touches:land.touches,hash:artifact.hash,programmes:programme.programmes,railYardGeometry:yard.railYardGeometry,airports:airport.airports,comparisonProfiles});
 assert.equal(native.metre,24);assert.ok(native.national);trustedNative.add(native);return native;
}
const candidateComparison=({type,levels},comparisonProfiles)=>type==='hospital-outpatient-and-ward'?{kind:'reviewed-larger-native-hospital',...comparisonProfiles[type]}:type==='multi-tenant-shopping-centre'?{kind:'reviewed-larger-native-mall',...comparisonProfiles[type]}:type==='shop'&&levels>2?{kind:'comparison-only-original-native-office-envelope-no-reclassification',...comparisonProfiles.office}:null;
export function sameParcelEnvelopeProposal(lot,block,protectedSource,native){
 assert.ok(trustedNative.has(native),'verified actual original source modules required');const {fromFloor,toFloor,overlaps,rearGap,programmes,comparisonProfiles}=native;
 const local=(lot,r)=>bounds(corners(r).map(p=>toFloor(lot,p))),world=(lot,r)=>bounds(corners(r).map(p=>fromFloor(lot,p)));
 const {spec}=lot,F=spec.frontage,D=spec.depth,parcel=local(lot,lot.parcel);assert.equal(rearGap,minRear);
 assert.ok(Number.isFinite(F)&&Number.isFinite(D)&&F>0&&D>0);assert.ok(same(world(lot,[0,0,F,D]),lot.rect));assert.ok(same(fromFloor(lot,[F/2,D]),lot.threshold));assert.ok(same(fromFloor(lot,[F/2,D+24]),lot.point));
 const maxSide=Math.max(0,Math.floor((Math.min(-parcel[0],parcel[0]+parcel[2]-F)-minSide)/qstep)*qstep),maxRear=Math.max(0,Math.floor((-parcel[1]-minRear)/qstep)*qstep);
 const oldArea=F*D/576,comparison=candidateComparison(spec,comparisonProfiles),fullTarget=spec.type==='airport'&&spec.cityHall?null:scenarioArea(programmes,spec.type);
 const base={id:lot.id,type:spec.type,levels:spec.levels,facing:lot.facing,oldFootprint:lot.rect,oldParcel:lot.parcel,oldDoor:lot.point,oldThreshold:lot.threshold,oldApproach:lot.approach,oldBays:lot.bays,oldAreaM2:oldArea,oldFrontageU:F,oldDepthU:D,oldCityHall:spec.cityHall??false,oldProgramLevels:spec.programLevels??null,oldCapacity:spec.capacity??null,oldWorkstations:spec.workstations??null,maxSideU:maxSide,maxRearU:maxRear,originalDScenarioAreaM2:fullTarget,comparison,...immutable};
 if(maxSide+maxRear===0)return {...base,state:'original-parcel-setbacks-exhausted',proposal:null,checks:0,blocks:[]};
 const obstacles={neighbourBuildings:block.lots.filter(x=>x.id!==lot.id).map(x=>x.rect),approaches:block.lots.map(x=>x.approach),bays:block.lots.flatMap(x=>x.bays),roadAndPedestrian:[...block.roads,...block.walks,...block.crossings,...block.aprons],station:(block.stations??[]).map(x=>x.rect)};
 function shape(side,rear){const newLocal=[-side,-rear,F+2*side,D+rear],footprint=world(lot,newLocal),newLot={...lot,rect:footprint};
  assert.ok(inside(footprint,lot.parcel));assert.ok(same(fromFloor(newLot,[newLocal[2]/2,newLocal[3]]),lot.threshold));assert.ok(same(fromFloor(newLot,[newLocal[2]/2,newLocal[3]+24]),lot.point));
  for(const p of corners([0,0,F,D]))assert.ok(same(fromFloor(newLot,[p[0]+side,p[1]+rear]),fromFloor(lot,p)));
  const strips=[side?[-side,0,side,D]:null,side?[F,0,side,D]:null,rear?[-side,-rear,F+2*side,rear]:null].filter(Boolean).map(r=>world(lot,r));
  assert.ok(Math.abs(strips.reduce((n,r)=>n+r[2]*r[3],0)-(newLocal[2]*newLocal[3]-F*D))<1e-5);
  return {footprint,strips,oldFloorLocalOffset:[side,rear],frontageU:newLocal[2],depthU:newLocal[3],areaM2:newLocal[2]*newLocal[3]/576,comparisonPlanarFit:comparison?newLocal[2]>=comparison.widthU&&newLocal[3]>=comparison.depthU:null,oldCoordinatesInvariant:true,noRoomRightsWrite:true,actualOldRoomRights:null,requiresNewPublisherFrozenLotOverride:true,requiresInteriorGeometryAndAllDependencyReview:true};
 }
 function clear(q){const why=new Set();for(const r of q.strips){
  for(const [key,list] of Object.entries(obstacles))if(list.some(p=>overlaps(p,r,.0001)))why.add(key);
  if(!protectedSource.district.contains(r))why.add('signed-administrative-boundary');
  if(!protectedSource.settlement.contains(r))why.add('original-settlement-boundary');
  if(!protectedSource.terrainClear(r))why.add('original-terrain-rail-and-road-reserve');
  const h=protectedSource.signedSurface.hit(r);if(h)why.add('original-signed-surface:'+h.split('/')[0]);
  if(protectedSource.extraProjectionHit){const locator=protectedSource.extraProjectionHit(r);if(locator){const routeKind=locator.startsWith('nativeAirport/')?(locator.includes('/draft')?'airport-planning-source-reserve':'original-airport-native-geometry'):locator.includes('/yard')?'original-yard-projection':locator.includes('/track')||locator.includes('/returnTrack')?'original-running-track-projection':locator.includes('/exits/')?'original-secondary-station-exit-projection':'original-station-footway-passage-projection';why.add('strong-protected-geometry:'+routeKind);}}
 }return [...why];}
 // The bounded alternatives preserve the original parcel; no candidate is
 // claimed exhaustive if the maximum is obstructed. Current old geometry
 // itself is never rejected/replaced by this proposal screen.
 const alternatives=[[maxSide,maxRear],[maxSide,0],[0,maxRear],[Math.floor(maxSide/(2*qstep))*qstep,maxRear],[maxSide,Math.floor(maxRear/(2*qstep))*qstep],[Math.floor(maxSide/(2*qstep))*qstep,Math.floor(maxRear/(2*qstep))*qstep],[Math.min(qstep,maxSide),Math.min(qstep,maxRear)],[Math.min(qstep,maxSide),0],[0,Math.min(qstep,maxRear)]];
 const seen=new Set(),reasons=new Set();let checks=0,selected=null;
 for(const [side,rear] of alternatives){if(!side&&!rear||seen.has(side+':'+rear))continue;seen.add(side+':'+rear);const q=shape(side,rear);if(selected&&q.areaM2<=selected.areaM2)continue;checks++;const why=clear(q);if(!why.length){selected=q;if(side===maxSide&&rear===maxRear)break;}else for(const w of why)reasons.add(w);}
 return {...base,state:selected?'same-parcel-static-envelope-proposal':'bounded-candidates-obstructed-not-exhaustive',proposal:selected,checks,blocks:[...reasons].sort()};
}


const blob=s=>{const b=Buffer.from(s);return createHash('sha1').update('blob '+b.length).update(Buffer.from([0])).update(b).digest('hex');};
// Reuse the exact independently reviewed #2470 strong original station
// and airport guard. Only index all shapes spatially (instead of O(n*m)
// windows), tighten original running/yard path protection to #2479 72u.
// All original station/shaft/platform/via/return/secondary/airport source
// extraction is preserved byte-for-byte in the derived function.
export async function originalGlobalRailProtection(map,{strongSource,airportCampusSource,sourceRoot,native=null}){
 native??=await openOriginalNativeModules(sourceRoot);assert.ok(trustedNative.has(native)&&native.root===fs.realpathSync(sourceRoot),'actual verified rail import root');const {metre,streetX,streetY,verge,touches,railYardGeometry,airports}=native;
 assert.equal(blob(strongSource),'7a96630a5f0b93bac0991255fce7e2b097275613','exact previously reviewed strong station source');
 assert.equal(blob(airportCampusSource),'772fa215423c0f498f9e0b6a564a9ea3e4d69d00','exact original remote-airport proposal source');
 const a=strongSource.indexOf('function barrierIndex(parent,windows,neededStationIds,neededTerminalPlotIds){'),b=strongSource.indexOf('export function inspectStationInstitutionSites',a);assert.ok(a>=0&&b>a);const original=strongSource.slice(a,b);
 const get=n=>{const p=strongSource.split('\n').filter(l=>l.startsWith(n));assert.equal(p.length,1);return p[0];};
 const lines=['const check=','const gi=','const pt=','const rect=','const bbox=','const grow='].map(get).join('\n');
 const edits=[
 ['const shapes=[],stationOwners=new Map(),terminalOwners=new Map();let secondary=0,lines=0,yards=0;','const shapes=[],spatial=new Map(),stationOwners=new Map(),terminalOwners=new Map();let secondary=0,lines=0,yards=0,trackSegments=0,yardSegments=0;\n const size=2048,cells=([x,y,w,h])=>{const a=[];for(let i=Math.floor(x/size);i<=Math.floor((x+w)/size);i++)for(let j=Math.floor(y/size);j<=Math.floor((y+h)/size);j++)a.push(i*1000000+j);return a;};\n function put(s){const index=shapes.length;shapes.push(s);for(const k of cells(s.q)){const bucket=spatial.get(k)??[];bucket.push(index);spatial.set(k,bucket);}}'],
 ['const near=q=>windows.some(w=>gi(w,q));','const near=q=>true;'],
 ['shapes.push({id,q});','put({id,q});'],
 ['shapes.push({id,q,a,b,pad});','put({id,q,a,b,pad});'],
 ["path(l.track,prefix+l.id+'/track',2.2*metre);if(l.returnTrack)path(l.returnTrack,prefix+l.id+'/returnTrack',2.2*metre);","trackSegments+=l.track.length-1;path(l.track,prefix+l.id+'/track',72);if(l.returnTrack){trackSegments+=l.returnTrack.length-1;path(l.returnTrack,prefix+l.id+'/returnTrack',72);}"],
 ["addRect(grow(bbox(poly),.8*metre),prefix+y.id+'/yardEnvelope/'+i);}}","addRect(grow(bbox(poly),.8*metre),prefix+y.id+'/yardEnvelope/'+i);}for(const [i,tr] of g.tracks.entries()){yardSegments+=tr.points.length-1;path(tr.points,prefix+y.id+'/yardTrack/'+i,72);}}"],
 ["function hit(q){return shapes.find(s=>gi(s.q,q)&&(!s.a||touches(s.a,s.b,q[0]-s.pad,q[1]-s.pad,q[0]+q[2]+s.pad,q[1]+q[3]+s.pad)))?.id??null;}","function hit(q){const seen=new Set();let first=Infinity;for(const k of cells(q))for(const i of spatial.get(k)??[]){if(i>=first||seen.has(i))continue;seen.add(i);const s=shapes[i];if(gi(s.q,q)&&(!s.a||touches(s.a,s.b,q[0]-s.pad,q[1]-s.pad,q[0]+q[2]+s.pad,q[1]+q[3]+s.pad)))first=i;}return Number.isFinite(first)?shapes[first].id:null;}"],
 ['return {hit,secondary,lines,yards,stationOwners,terminalOwners,localScreenedShapes:shapes.length,airportSites:airports.length};','return {hit,secondary,lines,yards,stationOwners,terminalOwners,localScreenedShapes:shapes.length,airportSites:airports.length,trackSegments,yardSegments};']
 ];
 let code=original;for(const [old,next] of edits){assert.equal(code.split(old).length,2,'unique reviewed indexed edit');code=code.replace(old,()=>next);}
 let inverse=code;for(const [old,next] of edits.slice().reverse()){assert.equal(inverse.split(next).length,2);inverse=inverse.replace(next,()=>old);}assert.equal(inverse,original);
 const airText=airportCampusSource.replace(/from '\.\/([^'\n]+)'/g,(m,n)=>"from '"+pathToFileURL(native.root+'/site/'+n).href+"'");
 const {remoteAirportCampusCandidate}=await import('data:text/javascript;base64,'+Buffer.from(airText).toString('base64'));assert.equal(verifyOriginalNativeSourceRoot(native.root),native.root,'verified original airport imports');
 const build=new Function('createHash','metre','streetX','streetY','verge','touches','railYardGeometry','airports','remoteAirportCampusCandidate',lines+'\n'+code+'\nreturn barrierIndex;')(createHash,metre,streetX,streetY,verge,touches,railYardGeometry,airports,remoteAirportCampusCandidate);
 const out=build(map,[],new Set(),new Set());assert.equal(out.trackSegments,692970);assert.equal(out.yards,5492);assert.equal(out.secondary,779);assert.equal(out.airportSites,20);
 return {...out,clear:r=>!out.hit(r),originalStrongSpanSHA256:sha(original),indexedStrongSpanSHA256:sha(code)};
}
export async function auditOriginalSameParcelExpansion({mapRoot,sourceRoot,strongSource,airportCampusSource,districtIds=null,progress=null}){
 const native=await openOriginalNativeModules(sourceRoot),{national,metre,openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin,readBlock,buildSignedSchoolSurfaceBarrierIndex,surface,siteConstraints,hash,comparisonProfiles}=native;
 assert.ok(national&&metre===24);const ctx=openVerifiedSchoolBoundaryContext(mapRoot),map=ctx.artifact,m=map.manifest,cities=Object.keys(sourceBlobs),git=(...a)=>execFileSync('git',a,{cwd:native.root,maxBuffer:128*1024*1024}),load=n=>{const key=sourceRef+':design/world/'+n;assert.equal(git('rev-parse',key).toString().trim(),sourceBlobs[n]);return JSON.parse(git('show',key));};
 const nativePins=reportedNativePins;
 const rail=await originalGlobalRailProtection(map,{strongSource,airportCampusSource,sourceRoot:native.root,native}),hydro=load('hydrology.json'),transport=load('transport-network.json');assert.equal(hash(hydro),m.waterDigest);assert.equal(hash(transport),m.transportDigest);
 const footprints=Object.groupBy(load('settlement-footprints.geojson').features,q=>q.properties.districtId),terrain=siteConstraints(hydro,transport),ids=districtIds??m.districts.map(r=>r.id),districts=[],legacyTall=[],all={};assert.equal(new Set(ids).size,ids.length);
 const accum=(by,r)=>{const x=by[r.type]??={buildings:0,oldFootprintM2:0,proposalCount:0,proposedAddedAreaM2:0,zeroParcelSlack:0,boundedBlocked:0,comparisonAlreadyFits:0,comparisonCandidateFits:0,originalDScenarioBelowArea:0,originalDScenarioCandidateStillBelow:0,areaGainAtLeast10M2:0,areaGainAtLeast10Percent:0,widthGainAtLeast2M:0,depthGainAtLeast2M:0,maxProposedAreaM2:0};x.buildings++;x.oldFootprintM2+=r.oldAreaM2;if(r.proposal){x.proposalCount++;const gain=r.proposal.areaM2-r.oldAreaM2;x.proposedAddedAreaM2+=gain;x.areaGainAtLeast10M2+=+(gain>=10);x.areaGainAtLeast10Percent+=+(gain>=r.oldAreaM2*.1);x.widthGainAtLeast2M+=+(r.proposal.frontageU-r.oldFrontageU>=48);x.depthGainAtLeast2M+=+(r.proposal.depthU-r.oldDepthU>=48);x.maxProposedAreaM2=Math.max(x.maxProposedAreaM2,r.proposal.areaM2);}if(r.state==='original-parcel-setbacks-exhausted')x.zeroParcelSlack++;if(r.state==='bounded-candidates-obstructed-not-exhaustive')x.boundedBlocked++;if(r.comparison){if(r.oldFrontageU>=r.comparison.widthU&&r.oldDepthU>=r.comparison.depthU)x.comparisonAlreadyFits++;if(r.proposal?.comparisonPlanarFit)x.comparisonCandidateFits++;}if(r.originalDScenarioAreaM2!==null&&r.oldAreaM2<r.originalDScenarioAreaM2){x.originalDScenarioBelowArea++;if((r.proposal?.areaM2??r.oldAreaM2)<r.originalDScenarioAreaM2)x.originalDScenarioCandidateStillBelow++;}};
 for(const id of ids){const ref=m.districts.find(r=>r.id===id);assert.ok(ref);const shard=map.district(id),ss=buildSignedSchoolSurfaceBarrierIndex(shard),ds=ctx.surfaceFor(id),shapes=new Map(footprints[id].map(q=>[q.id,surface(q.geometry)])),by={},rows=[],extraProjectionHit=rail.hit;
  for(const p of shard.places){const settlement=shapes.get(p.id);assert.ok(settlement);for(const record of p.blocks){if(![...record[5],...record[6]].some(c=>target(shard.specs[c<0?shard.legacy[-c-1][1]:c])))continue;const block=readBlock(shard,p,record);
   for(const lot of block.lots){if(!target(lot.spec))continue;const r=sameParcelEnvelopeProposal(lot,block,{district:ds,settlement,terrainClear:terrain.terrainClear,signedSurface:ss,extraProjectionHit},native);r.district=id;r.settlement=p.id;r.originalBlock=record.slice(0,5);rows.push(r);accum(by,r);accum(all,r);if(r.type==='shop'&&r.levels>2)legacyTall.push(r);}
  }}
  districts.push({district:id,rows:rows.length,sourceDigest:sha(JSON.stringify(rows)),byType:by,originalSignedProjectionScreenComplete:!!extraProjectionHit,secondaryExitsProtected:ss.secondaryExitCount});progress?.(id,rows.length);
 }
 return {schema:'original-national-same-parcel-expansion-screen-v1',sourcePin:expectedSchoolSourcePin,originalLandSourceRef:sourceRef,originalLandSourceBlobs:sourceBlobs,scope:'all-original-service-and-housing-towers',districts,byType:all,legacyTall,comparisonProfiles,actualNativePins:nativePins,originalGlobalRail:{trackSegments:rail.trackSegments,yards:rail.yards,secondaryExits:rail.secondary,yardSegments:rail.yardSegments,lines:rail.lines,airportSites:rail.airportSites,localScreenedShapes:rail.localScreenedShapes,originalStrongSpanSHA256:rail.originalStrongSpanSHA256,indexedStrongSpanSHA256:rail.indexedStrongSpanSHA256},completeOriginalSignedProjectionScreen:districts.every(d=>d.originalSignedProjectionScreenComplete),actualRailDepthCoverAndStructureApproval:null,actualCompleteLegalLandRights:null,actualNewPlacement:null,mayActivate:false,formalWriteAuthorized:false};
}
