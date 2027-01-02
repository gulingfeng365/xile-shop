// Static source planning only: old station/airport owner geometry is immutable.
// No child map, new property identity, formal station link, route, rights,
// placement, asset or save operation. The separate land allowance is a
// conservative candidate; actual ownership, structures and unified MAP owner
// approval remain mandatory.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as eq} from 'node:util';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {national,metre,across,deep} from '../../../site/city2d-grid.js';
import {streetX,streetY,streetRect,overlaps,verge,pitch,rowDepth,sideSetback} from '../../../site/city2d-rebuild-block.js';
import {bayId} from '../../../site/city2d-map-contract.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {railYardGeometry} from '../../../site/city2d-rebuild-yard.js';
import {airports} from '../../../site/city2d-rebuild-air-airport.js';
import {remoteAirportCampusCandidate} from '../../../site/city2d-rebuild-air-campus-candidate.js';
import {protectedLand} from './air/airfield-land.mjs';
import {landIndex,siteConstraints,touches} from './land.mjs';
import {nationalIndex} from './build.mjs';
import {designService} from './services.mjs';
import {auditBlock,emptyStats} from './placement.mjs';
import {readArtifact,hash} from './artifact.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const sourceGeometryBlobs=Object.freeze({"site/city2d-rebuild-air-campus-candidate.js":"772fa215423c0f498f9e0b6a564a9ea3e4d69d00","development/map-versioning/rebuild/air/airfield-land.mjs":"8b545cac87614a6a93549d79679387189bf0b734","site/city2d-rebuild-air-airport.js":"0585ce10560f60fa72d2a71b650e3a74ca4259c2","site/city2d-rebuild-yard.js":"4ef5d3880447a2cb837070c40cbb08c045e1ba68","site/city2d-rebuild-district.js":"038032b8fdb946672a01a536eb1f72b895c60387","site/city2d-rebuild-services.js":"ae184dad9073965669532db7c244fff48dd12572","development/map-versioning/rebuild/services.mjs":"910104f4d8e610198e0ba8946d655af1899cbae2","site/city2d-grid.js":"cddbf6363768f7f649f90759a3458a46eca63b5e","site/city2d-rebuild-block.js":"1abda6743b78cc5a0a1c58754abd95cfe88b81a8","site/city2d-map-contract.js":"2ff5b9053a114a3d6d6f7736ae8fe73f1ba37a65","site/city2d-nation-data.js":"c8292050da844932c2e6f6f5bbfe2bc1872494f2","site/city2d-hubs.js":"30f466ca6d1fc4fcff79a3c732ae99509b6fd066","site/city2d-rebuild-air-airfield.js":"4f29fd512ab2394463ca2f5f963cd7a3239ba9db","site/city2d-rebuild-air-sites.js":"b5574170d3d023293dc65d5b98d14dff254448d0","development/map-versioning/rebuild/land.mjs":"be81f6fe8e48e2a28406b4cd0070d0001243c286","development/map-versioning/rebuild/build.mjs":"0480ed35c9678bc179f5ddadc16addb5ea9ec273","development/map-versioning/rebuild/placement.mjs":"dd90cb222d39708e12d6d459ac39a2ce60c37d36","development/map-versioning/rebuild/artifact.mjs":"859e3018c19dd8f6ac2092ab25de10d55d1941bd","development/map-versioning/rebuild/station-roads-land.mjs":"1d922d634c991472d0934dd7f84a9a49dddd57aa","development/map-versioning/rebuild/transit-sources.mjs":"8d77ef69a2a9e1fa1bac87cbe5cd7198130b1c1f","development/map-versioning/rebuild/rail-yard-site.mjs":"314da5c0418ea1ef04780ca573be2c4bcc1ea9e6","design/world/hydrology.json":"8374371304adf501e50b0afcd20ce9f7cb36a301","design/world/transport-network.json":"4c38cf1481960e09790fe822dea7aa81b6e0383d"});
function verifyNativeSource(repo){for(const [p,blob] of Object.entries(sourceGeometryBlobs)){const bytes=readFileSync(join(repo,p));check(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===blob,'canonical native source changed '+p);}}
const landRef='c8fab364ad3578ce7b1b39015c719ab1da1a7d11';
const pins={institution:'9ce4db5282026fce427c63f9ea045f9377c4b21479226d102d31b9ed8289bc97',school:'46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df',joint:'f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4',remaining:'88ed377760fd337993a499c565fa8f8ddea6df9021a253ba878bd91c939d7a85'};
const pin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'};
const landBlobs={'settlement-footprints.geojson':'10628fc45ebef2d35dac4aad3273f022d12dbb3a','settlements.json':'5809312bd9ca55ca561f0facb8d10084518b647f','land-cells.json':'f429a93e0b5109a421140a26fb83d3edc9f26b8f'};
const check=(b,m)=>{if(!b)throw Error(m)},sha=b=>createHash('sha256').update(b).digest('hex');
const noAuthority={completeNationwideDependencyProof:false,sourceOnly:true,actualLandRights:null,actualStructure:null,actualPlacement:null,actualRoadAccess:null,actualStationConnection:null,actualMigration:null,actualNewBuildingId:null,actualNewParkingIds:null,actualOperatingCapacity:null,formalWriteAuthorized:false,mayActivate:false};
const readExact=(bytes,expected)=>{check(sha(bytes)===expected,'original proof digest changed');return JSON.parse(bytes)};
const key=(p,r)=>p.id+':'+r[7]+':'+r[0]+','+r[1],q4=q=>q.slice(0,4);
const valid=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isSafeInteger)&&q[0]>0&&q[1]>0&&q[2]>0&&q[3]>0&&q[2]<=4&&q[3]<=4&&q[0]+q[2]<across-1&&q[1]+q[3]<deep-1;
const gi=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
function cells(q){const out=[];for(let y=q[1];y<q[1]+q[3];y++)for(let x=q[0];x<q[0]+q[2];x++)out.push(y*across+x);return out;}
function world(repo,n){const f=landRef+':design/world/'+n,git=(a,o={})=>execFileSync('git',a,{cwd:repo,maxBuffer:128*1024*1024,...o});if(landBlobs[n])check(git(['rev-parse',f],{encoding:'utf8'}).trim()===landBlobs[n],'original land source changed '+n);return JSON.parse(git(['show',f]));}
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>=0&&r[3]>=0;
const bbox=ps=>{const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)]};
const grow=(q,p)=>[q[0]-p,q[1]-p,q[2]+2*p,q[3]+2*p];
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const lotGeometry=l=>({id:l.id,name:l.name,plotId:l.plotId,point:l.point,rect:l.rect,parcel:l.parcel,threshold:l.threshold,facing:l.facing,approach:l.approach,sidewalk:l.sidewalk,corner:l.corner,parking:l.bays.map((r,i)=>({id:bayId(l.id,i+1),rect:r}))});
const oldBlockGeometry=b=>({envelope:b.envelope,roads:b.roads,walks:b.walks,crossings:b.crossings,aprons:b.aprons,stations:b.stations??[],lots:b.lots.map(l=>({...lotGeometry(l),spec:l.spec,source:l.source}))});
const expanded=l=>{const s=l.spec,n=designService(s.type,{use:s.use,levels:s.levels,programLevels:s.programLevels,cityHall:false,institutionalEnvelope:'v1-expanded'});check(n.type===s.type&&n.kind===s.kind&&n.use===s.use&&n.levels===s.levels&&n.programLevels===s.programLevels&&eq(n.capacity,s.capacity)&&n.beds===s.beds&&n.workstations===s.workstations&&n.operatingCapacity===null&&n.grossM2>s.grossM2,'original institution design changed');return n;};
function localTrial(shard,p,r,b,target,n){
 const work={...shard,specs:shard.specs.slice(),legacy:shard.legacy.slice()},codes=[...r[5],...r[6]],idx=b.lots.indexOf(target);let i=work.specs.findIndex(s=>eq(s,n));if(i<0)i=work.specs.push(n)-1;
 if(codes[idx]<0){const k=-codes[idx]-1;work.legacy[k]=work.legacy[k].slice();work.legacy[k][1]=i;}else codes[idx]=i;
 let attempts=0,validLayouts=0,exact=0;for(const axis of [r[4],1-r[4]])for(let split=0;split<=codes.length;split++){
  if(!r[9]&&split===0&&codes.length===0)continue;attempts++;
  const raw=[...q4(r),axis,codes.slice(0,split),codes.slice(split),r[7],...r.slice(8)];
  try{const t=readBlock(work,p,raw);auditBlock(t,emptyStats());validLayouts++;
   const a=oldBlockGeometry(b),z=oldBlockGeometry(t),u=z.lots[idx];
   // Same existing station/terminal and old route geometry, existing doors
   // and all old bay indices at their exact positions. No induced move.
   if(!eq(a.stations,z.stations)||!eq(a.roads,z.roads)||!eq(a.walks,z.walks)||!eq(a.crossings,z.crossings)||!eq(a.aprons,z.aprons)||t.end!==b.end||a.lots.length!==z.lots.length||
      a.lots.some((o,k)=>k!==idx&&!eq(o,z.lots[k]))||!u||u.id!==target.id||!eq(u.point,target.point)||!eq(u.threshold,target.threshold)||u.facing!==target.facing||!inside(u.rect,target.parcel)||!eq(u.parking.slice(0,target.bays.length),a.lots[idx].parking))continue;
   exact++; // For now only report geometry; no new block record emitted.
  }catch{}
 }
 return {attempts,validLayouts,exactOldOwnerPreservingLayouts:exact};
}
function nativeAnnex(shard,p,target,n,q,axis){
 const w={...shard,specs:[...shard.specs,n]},idx=w.specs.length-1;
 // Temporary decoder geometry only. Never return its synthetic serial, ID,
 // door ID, parking IDs or block record; original door remains at old site.
 try{const b=readBlock(w,p,[...q,axis,[idx],[],1,0]);auditBlock(b,emptyStats());const l=b.lots[0];if(b.lots.length!==1||l.spec!==n||l.bays.length<target.bays.length||!inside(l.rect,b.envelope))return null;
  return {axis,footprint:l.rect.slice(),enclosure:l.parcel.slice(),prospectiveDoor:l.point.slice(),threshold:l.threshold.slice(),facing:l.facing,approach:l.approach.slice(),prospectiveUnassignedBayRectangles:l.bays.map(r=>r.slice()),priorBayCount:target.bays.length,geometryOnly:true};
 }catch{return null;}
}
function reservations(A,B,J,R){
 check(eq(A.pin,pin)&&eq(B.pin,pin)&&eq(J.pin,pin)&&eq(R.parentPin,pin)&&eq(J.originalProofDigests,{institution:pins.institution,school:pins.school})&&R.latestSchool===pins.school&&R.latestJoint===pins.joint&&R.authorizesWrite===false&&R.mayActivate===false,'original reservation scope changed');
 const overridden=new Map();for(const d of J.districts)for(const z of d.selected){check(z.option&&z.option.mayActivate===false&&z.option.formalWriteAuthorized===false,'formal prior selection');overridden.set(d.district+'\0'+z.id,z.option.q);}
 const out=[],ids=new Set();function add(d,id,orig,kind){const q=overridden.get(d+'\0'+id)??orig;check(q.length>=4&&q4(q).every(Number.isSafeInteger)&&q[2]>0&&q[3]>0&&!ids.has(d+'\0'+id),'invalid prior reservation');ids.add(d+'\0'+id);out.push({district:d,id,q:q4(q),kind});}
 for(const d of A.districts)for(const p of d.plans)if(p.candidateBlock)add(d.district,'institution:'+p.blockKey,p.candidateBlock,'institution');
 for(const d of B.districts)for(const p of d.rows)if(p.candidate?.q)add(d.district,'school:'+p.sourceId,p.candidate.q,'school');
 for(const p of R.reservations)add(p.district,'remaining:'+p.blockKey,p.q,'remaining');
 check(out.filter(x=>x.kind==='institution').length===464&&out.filter(x=>x.kind==='school').length===1822&&out.filter(x=>x.kind==='remaining').length===148&&overridden.size===111,'incomplete fixed prior reservations');
 for(let i=0;i<out.length;i++)check(!out.slice(0,i).some(x=>gi(x.q,out[i].q)),'prior cross-purpose global reservation conflict');
 return out;
}
function barrierIndex(parent,windows,neededStationIds,neededTerminalPlotIds){
 const shapes=[],stationOwners=new Map(),terminalOwners=new Map();let secondary=0,lines=0,yards=0;
 const near=q=>windows.some(w=>gi(w,q));
 function addRect(q,id){if(rect(q)&&near(q))shapes.push({id,q});}
 function addPoint(p,id,pad=8){if(pt(p))addRect([p[0]-pad,p[1]-pad,2*pad,2*pad],id);}
 function path(ps,id,pad=8){if(!Array.isArray(ps)||ps.length<2||!ps.every(pt))return;
  if(!near(grow(bbox(ps),pad)))return;
  for(let i=1;i<ps.length;i++){const a=ps[i-1],b=ps[i],q=grow(bbox([a,b]),pad);if(near(q))shapes.push({id,q,a,b,pad});}
 }
 function edge(q,id){if(Array.isArray(q)&&q.length===3&&q.every(Number.isSafeInteger)&&[0,1].includes(q[2]))path([[streetX(q[0]),streetY(q[1])],[streetX(q[0]+1-q[2]),streetY(q[1]+q[2])]],id,verge);}
 function station(s,id){addRect(s.rect,id+'/rect');addPoint(s.point,id+'/point');addPoint(s.shaft,id+'/shaft');addPoint(s.platform,id+'/platform',2.2*metre);path(s.access,id+'/access');if(s.returnAccess!=null){check(Array.isArray(s.returnAccess)&&s.returnAccess.length>=2&&s.returnAccess.every(pt),'malformed station returnAccess');path(s.returnAccess,id+'/returnAccess');}addPoint(s.returnPlatform,id+'/returnPlatform',2.2*metre);if(pt(s.shaft)&&pt(s.returnPlatform))path([s.shaft,s.returnPlatform],id+'/shaftReturnPlatform',1.6*metre);if(pt(s.shaft)&&pt(s.platform))path([s.shaft,s.platform],id+'/shaftPlatform',1.6*metre);for(const [i,a] of (s.anchors??[]).entries())path(a.path,id+'/anchors/'+i);
  for(const [i,t] of (s.transfers??[]).entries()){check(pt(s.shaft)&&pt(t.shaft)&&(t.via==null||(Array.isArray(t.via)&&t.via.every(pt))),'malformed signed transfer');path([s.shaft,...(t.via??[]),t.shaft],id+'/transfers/'+i+'/signedVia',1.6*metre);path([s.shaft,t.shaft],id+'/transfers/'+i+'/conservativeChord',1.6*metre);}
  if(s.exits!=null)check(Array.isArray(s.exits),'malformed secondary exit');
  for(const [i,e] of (s.exits??[]).entries()){const k=id+'/exits/'+i;check(rect(e.rect)&&e.rect[2]>0&&e.rect[3]>0&&pt(e.point)&&pt(e.shaft)&&Array.isArray(e.access)&&e.access.length>=2&&e.access.every(pt),'malformed secondary exit');secondary++;addRect(e.rect,k+'/rect');addPoint(e.point,k+'/point');addPoint(e.shaft,k+'/shaft');path([e.point,e.shaft],k+'/surface');path(e.access,k+'/access');if(e.returnAccess!=null){check(Array.isArray(e.returnAccess)&&e.returnAccess.length>=2&&e.returnAccess.every(pt),'malformed secondary returnAccess');path(e.returnAccess,k+'/returnAccess');}addPoint(e.returnPlatform,k+'/returnPlatform',2.2*metre);if(pt(e.shaft)&&pt(e.returnPlatform))path([e.shaft,e.returnPlatform],k+'/shaftReturnPlatform',1.6*metre);if(pt(s.shaft))path([s.shaft,e.shaft],k+'/underground',1.6*metre);}
 }
 for(const d of parent.manifest.districts){const s=parent.district(d.id),z=s.metro??{},prefix=d.id+'/';for(const [i,e] of (s.footways?.roads??[]).entries())edge(e,prefix+'footways/roads/'+i);for(const [i,e] of (s.footways?.bridges??[]).entries())edge(e.edge,prefix+'footways/bridges/'+i);for(const [i,e] of (z.links??[]).entries())edge(e,prefix+'metro/links/'+i);
  for(const [i,e] of (s.passages??[]).entries()){const k=prefix+'passages/'+i;path(e.path,k+'/path',1.6*metre);for(const [j,t] of (e.ends??[]).entries()){addRect(t.rect,k+'/end/'+j);if(pt(t.point)&&pt(t.shaft))path([t.point,t.shaft],k+'/end/'+j);}}
  const byId=new Map((z.lines??[]).map(l=>[l.id,l]));
  function recordOwner(l,t,parentId=null){if(!neededStationIds.has(t.id)&&!neededTerminalPlotIds.has(t.plotId))return;const record={district:d.id,sourceDigest:d.digest,lineId:l.id,lineSourceSHA256:sha(JSON.stringify(l)),trackSHA256:sha(JSON.stringify(l.track)),returnTrackSHA256:l.returnTrack?sha(JSON.stringify(l.returnTrack)):null,parentStationId:parentId,station:t};if(neededStationIds.has(t.id)){check(!stationOwners.has(t.id),'duplicate original station owner');stationOwners.set(t.id,record);}if(neededTerminalPlotIds.has(t.plotId)){const a=terminalOwners.get(t.plotId)??[];a.push(record);terminalOwners.set(t.plotId,a);}}
  for(const l of byId.values()){lines++;check(Array.isArray(l.track)&&l.track.length>=2&&l.track.every(pt),'malformed whole line');path(l.track,prefix+l.id+'/track',2.2*metre);if(l.returnTrack)path(l.returnTrack,prefix+l.id+'/returnTrack',2.2*metre);for(const t of l.stations){station(t,prefix+l.id+'/'+t.id);recordOwner(l,t);for(const e of t.exits??[])recordOwner(l,e,t.id);}}
  for(const y of z.yards??[]){yards++;const g=railYardGeometry(y,byId);for(const [i,poly] of g.polygons.entries()){check(Array.isArray(poly)&&poly.every(pt),'malformed original yard');addRect(grow(bbox(poly),.8*metre),prefix+y.id+'/yardEnvelope/'+i);}}
  for(const t of z.terminals??[])station(t,prefix+'terminals/'+t.id);for(const t of z.city?.stations??[])station(t,prefix+'cityStations/'+t.id);
 }
 check(secondary===779,'wrong nationwide secondary exit count');
 // Protect actual native field/terminal owners AND all 20 remote-campus
 // candidate planning reserves (whether or not title/placement approved).
 for(const a of airports){const k='nativeAirport/'+a.id,c=remoteAirportCampusCandidate(a.id);check(c.mayActivate===false&&c.formalWriteAuthorized===false,'unexpected airport activation');addRect(a.rect,k+'/cityEntry');addRect(a.deck,k+'/deck');addRect(a.dock.rect,k+'/dock');path(a.access,k+'/access');path(a.concourse,k+'/concourse');path([a.tunnel.from,a.tunnel.to],k+'/tunnel',2.2*metre);for(const d of a.doors)path(d.walk,k+'/gate/'+d.code,8);addRect(c.planningEnvelope,k+'/draftCampus');for(const n of ['publicTransportAndParking','serviceAndLogistics'])addRect(c.futureSideReservations[n],k+'/draftReserve/'+n);}
 check(airports.length===20,'original airport count changed');
 function hit(q){return shapes.find(s=>gi(s.q,q)&&(!s.a||touches(s.a,s.b,q[0]-s.pad,q[1]-s.pad,q[0]+q[2]+s.pad,q[1]+q[3]+s.pad)))?.id??null;}
 check(stationOwners.size===neededStationIds.size&&terminalOwners.size===neededTerminalPlotIds.size,'original station/terminal route owner missing');
 return {hit,secondary,lines,yards,stationOwners,terminalOwners,localScreenedShapes:shapes.length,airportSites:airports.length};
}
export function inspectStationInstitutionSites({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),repo=root,institutionBytes,schoolBytes,jointBytes,remainingBytes,searchRadius=24,terminalSearchRadius=48}={}){
 check(national&&metre===24&&Number.isSafeInteger(searchRadius)&&searchRadius>=1&&searchRadius<=24&&Number.isSafeInteger(terminalSearchRadius)&&terminalSearchRadius>=searchRadius&&terminalSearchRadius<=48,'invalid static scope');
 verifyNativeSource(root);
 const A=readExact(institutionBytes,pins.institution),B=readExact(schoolBytes,pins.school),J=readExact(jointBytes,pins.joint),R=readExact(remainingBytes,pins.remaining),fixed=reservations(A,B,J,R),parent=readArtifact(parentRoot,pin),m=parent.manifest;
 const wanted=A.districts.flatMap(d=>d.plans.filter(p=>p.status==='station-terminal-specialist').map(p=>({...p,sourceDigest:d.sourceDigest})));
 check(wanted.length===22&&wanted.every(p=>p.targets.length===1&&p.formalWriteAuthorized===false&&p.actualLandRights===null),'wrong 22 source cases');
 const stationIds=new Set(),terminalPlots=new Set();
 for(const p of wanted){const s=parent.district(p.district),pl=s.places.find(x=>x.id===p.settlementId),r=pl?.blocks.find(x=>key(pl,x)===p.blockKey);check(r,'original station case missing');const b=readBlock(s,pl,r);for(const z of b.stations??[])stationIds.add(z.id);for(const z of b.lots.filter(l=>l.source?.terminalMode||l.spec.capacity?.unit==='waiting-seats'))terminalPlots.add(z.id);}
 check(stationIds.size===31&&terminalPlots.size===1,'wrong original station frontage inventory');
 const windows=wanted.map(p=>grow(streetRect(...q4(p.parentBlock)),(p.blockKey==='YD-XL-XLC/main/0001:1:9329,11591'?terminalSearchRadius+5:searchRadius+5)*840)),barriers=barrierIndex(parent,windows,stationIds,terminalPlots);
 const {base}=nationalIndex(),regions=world(repo,'regions.json'),hydro=world(repo,'hydrology.json'),transport=world(repo,'transport-network.json');
 check(m.sourceRevision===base.sourceRevision&&m.sourceManifestDigest===base.manifestDigest&&m.sourceGeometryVersion===base.sourceGeometryVersion&&m.waterDigest===hash(hydro)&&m.transportDigest===hash(transport),'original land/transport changed');
 const footprints=Object.groupBy(world(repo,'settlement-footprints.geojson').features,f=>f.properties.districtId),landCells=Object.groupBy(world(repo,'land-cells.json'),r=>r[0]),settlements=Object.groupBy(world(repo,'settlements.json'),r=>r.districtId),constraints=siteConstraints(hydro,transport),surfaceGuard=protectedLand();
 const byDistrict=Object.groupBy(wanted,p=>p.district),rows=[];
 for(const [id,plans] of Object.entries(byDistrict)){
  const s=parent.district(id),ref=m.districts.find(r=>r.id===id),region=regions.find(r=>r.id===id),boundary=base.shards.find(r=>r.districtId===id);check(region&&boundary&&boundary.digest===ref.adminDigest,'original district boundary changed');
  const placeIndex=new Map(s.places.map(p=>[p.id,p])),originalPlaces=new Map(settlements[id].map(p=>[p.id,p])),originalFoot=new Map(footprints[id].map(p=>[p.id,p]));
  check(placeIndex.size===s.places.length&&originalPlaces.size===settlements[id].length&&originalFoot.size===footprints[id].length,'duplicate original place');
  for(const p of s.places){const q=originalPlaces.get(p.id),f=originalFoot.get(p.id);check(q&&f&&q.districtId===id&&q.cityId===s.city&&q.name===p.name&&q.kind===p.kind&&f.properties.districtId===id&&Math.abs(q.areaKm2-f.properties.areaKm2)<.00001,'original settlement source changed');}
  const land=landIndex({boundary:boundary.payload.boundary,footprints:footprints[id],landCells:landCells[id],constraints,expansionKm2:region.constructionKm2.expansion});
  const occupied=new Set(),reserved=new Set();for(const p of s.places)for(const q of p.blocks)for(const c of cells(q))occupied.add(c);
  for(const r of fixed.filter(x=>x.district===id))for(const c of cells(r.q))reserved.add(c);
  for(const p0 of plans){check(ref.digest===p0.sourceDigest,'actual case shard digest differs');const place=placeIndex.get(p0.settlementId),raw=place?.blocks.find(r=>key(place,r)===p0.blockKey);check(raw&&eq(raw.slice(0,5),p0.parentBlock),'actual block differs');const b=readBlock(s,place,raw),target=b.lots.find(x=>x.id===p0.targets[0].id);check(target&&target.spec.type===p0.targets[0].type,'original institution missing');
   const term=b.lots.filter(l=>l.source?.terminalMode||l.spec.capacity?.unit==='waiting-seats');check((b.stations??[]).length>0||term.length>0,'original protected station/terminal missing');
   const stationOwners=(b.stations??[]).map(z=>{const o=barriers.stationOwners.get(z.id);check(o&&['id','plotId','point','shaft','rect','facing'].every(k=>eq(o.station[k],z[k])),'signed station primary/secondary source differs '+z.id);return o;});
   const terminalOwners=term.map(z=>{const o=barriers.terminalOwners.get(z.id),a=airports.find(a=>a.id===z.id);check(o?.some(x=>eq(x.station.point,z.point))&&a,'signed original airport city lounge owner differs');return {plotId:z.id,signedLines:o,actualNativeAirportId:a.id,actualAirportSourceSHA256:sha(JSON.stringify(a)),candidateAirportPlanningIsNotLegalPlacement:true};});
   const spec=expanded(target),old=oldBlockGeometry(b),oldProof=sha(JSON.stringify(old)),local=localTrial(s,place,raw,b,target,spec),shape=land.shapes.get(place.id);
   check(shape,'original same-settlement footprint missing');
   const reason={outsideBoundary:0,oldBlock:0,priorCandidate:0,railAirportProtected:0,originalLand:0,shapeDoesNotFit:0,additionalTransportConstraint:0},usable=[];let examined=0;
   const [i,j,nx,ny]=q4(raw),options=[],radius=term.length?terminalSearchRadius:searchRadius;
   check(!term.length||p0.blockKey==='YD-XL-XLC/main/0001:1:9329,11591','unexpected airport terminal case');
   // Bounded nearest actual same-settlement cells, with independent 1..4
   // native geometry. Old block remains occupied; never reuse station slots.
   for(let w=1;w<=4;w++)for(let h=1;h<=4;h++)for(let axis=0;axis<=1;axis++){
    const span=axis?h*720:w*840,depth=axis?w*840:h*720;
    if(span<2*sideSetback+pitch(spec)||depth<sideSetback+rowDepth(spec))continue;
    for(let dx=-radius;dx<=nx+radius;dx++)for(let dy=-radius;dy<=ny+radius;dy++){
     const q=[i+dx,j+dy,w,h],d=Math.max(0,i-q[0]-q[2],q[0]-i-nx,j-q[1]-q[3],q[1]-j-ny);if(d>radius)continue;
     options.push({q,axis,d,dist:(streetX(q[0])-streetX(i))**2+(streetY(q[1])-streetY(j))**2});
    }
   }
   options.sort((a,b)=>a.d-b.d||a.q[2]*a.q[3]-b.q[2]*b.q[3]||a.dist-b.dist||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.axis-b.axis);
   let selected=null;for(const v of options){const q=v.q;examined++;if(!valid(q)){reason.outsideBoundary++;continue;}const cs=cells(q);if(cs.some(c=>occupied.has(c))){reason.oldBlock++;continue;}if(cs.some(c=>reserved.has(c))){reason.priorCandidate++;continue;}const env=streetRect(...q);if(barriers.hit(env)){reason.railAirportProtected++;continue;}if(!land.eligible(shape,...q)){reason.originalLand++;continue;}const g=nativeAnnex(s,place,target,spec,q,v.axis);if(!g){reason.shapeDoesNotFit++;continue;}if(!surfaceGuard.land(env)){reason.additionalTransportConstraint++;continue;}
    selected={q,gridDistanceFromOldBlock:v.d,worldEnvelope:env,...g,...noAuthority};for(const c of cs)reserved.add(c);break;
   }
   check(sha(JSON.stringify(oldBlockGeometry(readBlock(s,place,raw))))===oldProof,'original signed station block changed');
   rows.push({district:id,blockKey:p0.blockKey,settlementId:place.id,originalSourceDigest:ref.digest,sourceId:target.id,sourceName:target.name,sourceType:target.spec.type,oldBlockRecord:raw,oldBlockProof:oldProof,original:old,stationOwners,terminalOwners,stationCount:old.stations.length,originalTerminalCount:term.length,expandedMeasuredSpec:spec,local,searchRadiusCells:radius,examined,reason,geometryCandidate:selected,state:selected?'independent-nearby-native-envelope-only':'station-protected-owner-required',required:['original institution/land title and whole-campus structural owner','original station/airport route, track, building and parking owner; old IDs and actual current journeys unchanged','actual original door/room and asset/save mapping before any future authority','full signed cross-purpose and cross-district native road/access/structure review; no operational capacity or new entry inferred'],...noAuthority});
  }
 }
 const proposed=rows.filter(r=>r.geometryCandidate);
 for(let i=0;i<proposed.length;i++){const q=proposed[i].geometryCandidate.q;check(!proposed.slice(0,i).some(x=>gi(x.geometryCandidate.q,q))&&!fixed.some(x=>gi(x.q,q)),'new global reservation overlap');}
 // Separate nationwide protection audit over every original signed block,
 // independent of the per-district local occupied-set gate above. If a
 // cross-district reference overlaps no output is accepted.
 for(const d of parent.manifest.districts){const s=parent.district(d.id);for(const p of s.places)for(const b of p.blocks)check(!proposed.some(x=>gi(x.geometryCandidate.q,b)),'new proposal overlaps original national block '+d.id);}
 check(rows.length===22&&rows.every(x=>x.actualNewBuildingId===null),'incomplete source-only station cases');
 return {scope:'station-protected-institution-existing-owner-source-review-v1',parentPin:pin,sourceGeometryBlobs,priorProofDigests:pins,priorReservationCounts:{institution:464,school:1822,remaining:148},globalOriginalBlockAndPriorCandidateOverlap:0,barriers:{secondary:barriers.secondary,lines:barriers.lines,yards:barriers.yards,airports:barriers.airportSites,screenedShapes:barriers.localScreenedShapes},rows,counts:{cases:rows.length,stations:rows.reduce((n,r)=>n+r.stationCount,0),terminals:rows.reduce((n,r)=>n+r.originalTerminalCount,0),exactInBlock:rows.filter(r=>r.local.exactOldOwnerPreservingLayouts>0).length,primaryStationOwners:rows.flatMap(r=>r.stationOwners).filter(o=>o.parentStationId===null).length,secondaryStationOwners:rows.flatMap(r=>r.stationOwners).filter(o=>o.parentStationId!==null).length,nearbyProposals:rows.filter(r=>r.geometryCandidate).length,unresolved:rows.filter(r=>!r.geometryCandidate).length},...noAuthority};
}

/** Recheck only the previous proposals against complete signed rail access paths. */
export function recheckStationProposalAccess({parentRoot=join(root,'development/map-versioning/rebuild/rail-map'),previousReportBytes}={}){
 check(national&&metre===24,'national geometry required');
 verifyNativeSource(root);
 const previousReport=readExact(previousReportBytes,'187ec26b23f41ba575fa8de61d923efa421507826380c35b706e478a87f851dd');
 check(previousReport?.scope==='station-protected-institution-existing-owner-source-review-v1'&&eq(previousReport.parentPin,pin)&&eq(previousReport.priorProofDigests,pins)&&previousReport.rows?.length===22,'wrong prior station proposal');
 const parent=readArtifact(parentRoot,pin),stationIds=new Set(),terminalPlots=new Set(),wanted=previousReport.rows;
 for(const r of wanted){const d=parent.district(r.district),p=d.places.find(x=>x.id===r.settlementId),b=p?.blocks.find(q=>key(p,q)===r.blockKey);check(b&&eq(b,r.oldBlockRecord),'prior block differs');const original=readBlock(d,p,b);check(sha(JSON.stringify(oldBlockGeometry(original)))===r.oldBlockProof,'prior block geometry differs '+r.blockKey+' '+sha(JSON.stringify(oldBlockGeometry(original)))+' '+r.oldBlockProof);for(const t of original.stations??[])stationIds.add(t.id);for(const t of original.lots.filter(l=>l.source?.terminalMode||l.spec.capacity?.unit==='waiting-seats'))terminalPlots.add(t.id);}
 check(stationIds.size===31&&terminalPlots.size===1,'prior owner count differs');
 const proposals=wanted.filter(r=>r.geometryCandidate).map(r=>{const c=r.geometryCandidate;check(valid(c.q)&&eq(streetRect(...c.q),c.worldEnvelope),'prior envelope differs');return {district:r.district,blockKey:r.blockKey,q:c.q,worldEnvelope:c.worldEnvelope};});
 const barriers=barrierIndex(parent,proposals.map(p=>p.worldEnvelope),stationIds,terminalPlots);
 const checked=proposals.map(p=>({...p,conflict:barriers.hit(p.worldEnvelope)}));
 return {scope:'signed-path-supplement-recheck-v1',parentPin:pin,priorReportSHA256:'187ec26b23f41ba575fa8de61d923efa421507826380c35b706e478a87f851dd',selected:checked.length,conflicts:checked.filter(x=>x.conflict).length,checked,screenedShapes:barriers.localScreenedShapes,secondary:barriers.secondary,lines:barriers.lines,yards:barriers.yards,oldProposalRecomputed:false,...noAuthority};
}

// Shared source-only planning predicates; no runtime or write capability.
export {root,sourceGeometryBlobs,pins,pin,check,sha,noAuthority,readExact,key,q4,valid,gi,cells,world,pt,grow,oldBlockGeometry,expanded,nativeAnnex,reservations,barrierIndex,verifyNativeSource};
