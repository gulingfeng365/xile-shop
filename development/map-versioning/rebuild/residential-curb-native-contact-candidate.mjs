// Original signed residential curb bays: local geometric contact only.
// Reuses exact #2506 baseline; no new bays, right, car, route admission,
// driving manoeuvre, property assignment, runtime, map sign or deployment.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {metre,national} from '../../../site/city2d-grid.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {streetX,streetY,lane,parkingLength,parkingDepth,walkLine,overlaps} from '../../../site/city2d-rebuild-block.js';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),same=(a,b)=>Math.abs(a-b)<1e-7;
export const inputPins=Object.freeze({priorManifest:'9e3306a1af6c29c09d576c84b855d2a4b756b0e370a17f4871145aeb6f1a9aa4',priorCanonical:'870599be654fff6eb60ad493742b2c5c3178466d261f42b2702c9630b70567ea',priorGit:'6db030157bb93a1c18b0847a148b08bfc82eeef1',vehicleRuntime:'651649fe98336be5f6d1fb426c64adb7973b8f9d85644098711dce681a25bc1a',householdOwner:'a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244'});
const rights={actualHouseholdParkingRights:null,actualRegisteredVehicles:null,actualParkingOccupancy:null,actualVehicleManeuver:null,actualNetworkRoute:null,actualDynamicTraffic:null,actualDriveway:null,actualNewBays:0,formalWriteAuthorized:false,mayActivate:false};
export function readPriorMobility(manifestRaw,parts){
 if(sha(manifestRaw)!==inputPins.priorManifest)throw Error('exact #2506 original mobility manifest required');
 const m=JSON.parse(manifestRaw);assert.equal(m.canonicalSHA,inputPins.priorCanonical);assert.equal(m.pin.manifestDigest,expectedSchoolSourcePin.manifestDigest);
 assert.equal(parts.length,12);const rows=new Map();for(const p of m.partitions){
  const raw=parts.filter(x=>x.state===p.state);assert.equal(raw.length,1);assert.equal(sha(raw[0].content),p.rawSHA);
  const wrapper=JSON.parse(raw[0].content),bytes=gunzipSync(Buffer.from(wrapper.gzip,'base64'));assert.equal(sha(bytes),p.decodedSHA);
  assert.equal(wrapper.state,p.state);assert.equal(wrapper.count,p.count);const decoded=JSON.parse(bytes);assert.equal(decoded.length,p.count);
  for(const row of decoded){assert.ok(!rows.has(row.district));rows.set(row.district,row);}
 }assert.equal(rows.size,296);return {manifest:m,rows};
}
function between(source,start,end,from=0){
 const a=source.indexOf(start,from),b=source.indexOf(end,a);if(a<0||b<a||source.indexOf(start,a+1)!==-1||source.indexOf(end,b+1)!==-1)throw Error('exact source anchor');return {start:a,end:b+end.length,text:source.slice(a,b+end.length)};
}
// Evaluate only two exact pinned static catalogue declarations (strings,
// arrays and arithmetic). Never import or run the vehicle runtime itself,
// its position authority or the household handler.
export function readPrivateVehicleGeometry(runtime,owner){
 if(sha(runtime)!==inputPins.vehicleRuntime||sha(owner)!==inputPins.householdOwner)throw Error('exact actual R1260 private-model sources required');
 const catalogue=between(runtime,'var l1=','B4.push(...a2);'),model=between(runtime,'var V={','for(let[t,e]of Object.entries(a0))V[t]=e.model;',catalogue.end);
 const {fleet,models}=Function(catalogue.text+model.text+'return {fleet:B4,models:V};')();
 const match=owner.match(/ownPrivateModels=new Set\((\[[0-9,]+\])\)/);assert.ok(match);const ids=JSON.parse(match[1]);assert.equal(ids.length,50);assert.equal(new Set(ids).size,50);
 const rows=ids.map(id=>{const style=fleet[id][4],[l,w]=models[style];assert.ok(Number.isFinite(l)&&Number.isFinite(w)&&l>0&&w>0);
  return {id,style,name:fleet[id][0],lengthU:l*2,widthU:w*2,lengthM:l/12,widthM:w/12,
   bodyFitsStandardBay:2*l<=parkingLength&&2*w<=parkingDepth,
   bodyFitsStandardBayWithConservative8uEachSide:2*l+16<=parkingLength&&2*w+16<=parkingDepth};
 });
 return {actualRuntimeSha:inputPins.vehicleRuntime,actualOwnerSha:inputPins.householdOwner,catalogueExtractSHA:sha(catalogue.text),bodyExtractSHA:sha(model.text),historicalOwnerPins:owner.match(/ownVehicleSourcePin=Object.freeze\((\{[^}]+\})\)/)?.[1]??null,ownerList:ids,rows,
  bodyFits:rows.filter(x=>x.bodyFitsStandardBay).length,bodyFitsConservative8u:rows.filter(x=>x.bodyFitsStandardBayWithConservative8uEachSide).length,
  nonfit:rows.filter(x=>!x.bodyFitsStandardBay),staticBodyFitOnly:true,formalEligibilityOrPurchase:null,...rights};
}
const withinBlock=(block,a,b,r)=>[a,b].every(p=>p[0]-r>=block.envelope[0]&&p[0]+r<=block.envelope[0]+block.envelope[2]&&p[1]-r>=block.envelope[1]&&p[1]+r<=block.envelope[1]+block.envelope[3]);
const emptyType=()=>({bays:0,contact:0,edgeOpen:0,staticLaneCentre8uBothWays:0,staticFootway8uBothWays:0,failedRect:0,failedEdge:0,failedLaneClear:0,failedFootClear:0,crossEdge:0});
const add=(row,type,key,n=1)=>{row[key]+=n;type[key]+=n};
export function auditSignedResidentialCurbDistrict(ctx,prior,district,streetGround){
 if(!national||metre!==24||parkingLength!==132||parkingDepth!==60||lane!==72)throw Error('exact native original frame');
 const ref=ctx.artifact.manifest.districts.find(x=>x.id===district),old=prior.rows.get(district);
 if(!ref||!old||old.shardSHA256!==ref.digest)throw Error('exact prior original district required');
 const {view,adminDigest}=ctx.districtFor(district),sh=ctx.artifact.district(district),ground=streetGround(view),edgeMap=new Map(),hash=createHash('sha256');
 const result={district,sourceDigest:ref.digest,adminDigest,blocks:0,...emptyType(),examples:[],bodyEnvelopeRepresentativeContacts:[],byType:{},priorBayCount:old.originalResidentialCurbBays,...rights};
 const fail=(why,lot,index,rect,more)=>{if(result.examples.length<32)result.examples.push({why,sourceLotId:lot.id,ordinal:index+1,facing:lot.facing,rect,...more});};
 function edge(i,j,axis,face){
  const key=i+','+j+','+axis+','+face;if(edgeMap.has(key))return edgeMap.get(key);
  const seg=ground.segment(i,j,axis),sign=face==='N'||face==='W'?1:-1,normal=(axis?streetX(i):streetY(j))+sign*lane/2,
   dir=axis?(sign===1?'reverse':'forward'):(sign===1?'forward':'reverse');
  const side=seg?.lanes?.find(l=>l.direction===dir),rule=seg?.restrictions??[],
   open=!!side&&side.width===lane&&side.points.every(p=>same(p[axis?0:1],normal))&&!rule.includes('closed')&&!rule.includes('no-drive')&&!rule.includes(dir==='forward'?'reverse-only':'forward-only');
  const row={open,id:seg?.id??null,normal,dir,rule};edgeMap.set(key,row);return row;
 }
 const sampleTypes=new Set();
 for(const p of sh.places)for(const rec of p.blocks){const b=readBlock(sh,p,rec);if(!b.lots.some(l=>l.spec.kind==='housing'))continue;result.blocks++;
  const [x,y,w,h]=b.envelope,lines=[];
  for(const lot of b.lots){if(lot.spec.kind!=='housing')continue;const type=result.byType[lot.spec.type]??(result.byType[lot.spec.type]=emptyType()),
   face=lot.facing,axis=['W','E'].includes(face)?1:0,sign=face==='N'||face==='W'?1:-1,road=axis?(face==='W'?x:x+w):(face==='N'?y:y+h);
   for(const [index,r] of lot.bays.entries()){add(result,type,'bays');const start=r[axis],end=start+r[axis+2],shortStart=r[1-axis],shortEnd=shortStart+r[3-axis],record=[lot.id,index+1,r];
    const good=same(r[axis+2],parkingLength)&&same(r[3-axis],parkingDepth)&&same(sign===1?shortStart:shortEnd,road+sign*lane)&&
      same(sign===1?shortEnd:shortStart,road+sign*(lane+parkingDepth))&&
      !b.aprons.some(q=>overlaps(q,r))&&!b.crossings.some(q=>overlaps(q,r))&&!b.walks.some(q=>overlaps(q,r))&&!b.stations?.some(q=>overlaps(q.rect,r));
    if(!good){add(result,type,'failedRect');fail('rectangle',lot,index,r,{});lines.push(JSON.stringify([...record,'rectangle-unverified']));continue;}add(result,type,'contact');
    const rows=[];for(let t=0;t<(axis?b.ny:b.nx);t++){
     const i=axis?(face==='W'?b.i:b.i+b.nx):b.i+t,j=axis?b.j+t:(face==='N'?b.j:b.j+b.ny),lo=axis?streetY(j):streetX(i),hi=axis?streetY(j+1):streetX(i+1);
     if(Math.min(hi,end)-Math.max(lo,start)>1e-8)rows.push({lo,hi,...edge(i,j,axis,face)});
    }
    if(rows.length>1)add(result,type,'crossEdge');
    if(!rows.length||rows.some(z=>!z.open)||rows[0].lo>start||rows.at(-1).hi<end){add(result,type,'failedEdge');fail('edge',lot,index,r,{rows});lines.push(JSON.stringify([...record,'edge-unverified',rows.map(q=>q.id)]));continue;}
    add(result,type,'edgeOpen');const a=[r[0]+r[2]/2,r[1]+r[3]/2],q=[...a],walk=[...a];q[1-axis]=road+sign*lane/2;walk[1-axis]=road+sign*walkLine;
    // These centres and full 8u margins stay inside the same original
    // signed block. Never probe a missing outside district or infer a route.
    const laneClear=withinBlock(b,a,q,8)&&ground.clear(a,q,8,true)&&ground.clear(q,a,8,true);
    const footClear=same(lot.sidewalk[1-axis],walk[1-axis])&&withinBlock(b,lot.sidewalk,walk,8)&&ground.clear(lot.sidewalk,walk,8)&&ground.clear(walk,lot.sidewalk,8);
    if(laneClear)add(result,type,'staticLaneCentre8uBothWays');else{add(result,type,'failedLaneClear');fail('native-static-lane-contact',lot,index,r,{a,q,rows});}
    if(footClear)add(result,type,'staticFootway8uBothWays');else{add(result,type,'failedFootClear');fail('native-static-footway-contact',lot,index,r,{walk,sidewalk:lot.sidewalk});}
    lines.push(JSON.stringify([...record,rows.map(z=>z.id),laneClear,footClear]));
    // One explicit representative native geometric sweep per original type
    // per district. 119x40 is a conservative bounding rectangle for all
    // 49 fitting body dimensions; three 20u-square traces cover it during
    // a lateral translation exactly. This is NOT a possible turning
    // manoeuvre, dynamic clearance, or parking/traffic permission.
    if(laneClear&&!sampleTypes.has(lot.spec.type)){
     sampleTypes.add(lot.spec.type);const points=[-39.5,0,39.5].map(offset=>{const u=[...a],v=[...q];u[axis]+=offset;v[axis]+=offset;return [u,v];});
     const clear=points.every(([u,v])=>withinBlock(b,u,v,20)&&ground.clear(u,v,20,true)&&ground.clear(v,u,20,true));
     result.bodyEnvelopeRepresentativeContacts.push({type:lot.spec.type,sourceLotId:lot.id,ordinal:index+1,rect:r,bodyEnvelopeU:[119,40],points,staticLateralTranslationProxy:clear,actualVehicleManeuver:null});
    }
   }
  }hash.update(lines.join('\n')+'\n');
 }
 result.uniqueSideLanes=edgeMap.size;result.contactDigest=hash.digest('hex');
 assert.equal(result.bays,old.originalResidentialCurbBays);
 for(const [kind,count] of Object.entries(old.byType)){assert.equal(result.byType[kind]?.bays??0,count.curbBays);}
 assert.equal(result.bays,result.contact+result.failedRect);
 assert.equal(result.contact,result.edgeOpen+result.failedEdge);
 assert.equal(result.edgeOpen,result.staticLaneCentre8uBothWays+result.failedLaneClear);
 assert.equal(result.edgeOpen,result.staticFootway8uBothWays+result.failedFootClear);
 return result;
}
export const actualNativeAssetPins=Object.freeze({"city2d-rebuild-district.js":"9d3e0755a941236031eaa4da96b0ae7c948f920c1e8fb976d00fef834652dc29","city2d-grid.js":"cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e","city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604","city2d-rebuild-block.js":"ce9859d03e184c14ef476388121920d4ed425512f16ade3659f4c334899f8bb4","city2d-map-contract.js":"0821aae9c125a36a2cdcf5625e158f5d28e6d90f6062fb78ef2357add1239d14","city2d-rebuild-ground.js":"5170d15902351e12ea47b067a40492f19893db44201c45d47dae9553097ac1e3","city2d-rebuild-physics.js":"1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99","city2d-rebuild-streets.js":"54b6235c99c39441d9fa30b391c3ddfdc7118abf917a15fe79cc20f9bd3c41e2","city2d-streets.js":"085d16ac045cfa7df21faad6b4f7db6fdef6963827af56fd337612b18474719c","city2d-projection.js":"2c9c4f9a6c985400d64133561e22c46d0dfd08d9705b0d3f475da7c08d80b6f4","city2d-network.js":"f3a66f93d2252a959133865b0e7cf3970c8676b3ea250f1f064b5432f58e9937","city2d-cities.js":"ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e","city2d-territories.js":"3a3a3507fdbfd5d65d56899d886e83e88e400c6d5bc96cd36f331c2596561d7e","city2d-corridors.js":"bdc40bca27fe99b5b6f25e837e9f8db4efe01cd65059f74c24581ce89fc9ad26","city2d-coast-port-access.js":"93c98628240dcbc05cad9eb63cb591a02e0bd4a0032fbabe8f5aa710e8447b36","city2d-nation.js":"acdbf4636ed3af5bf48c82c343c77c0d82dd3db2697c2233e13393ce39fde00b","city2d-rebuild-links.js":"ab5ecb787887583286ddda6d1c6264d4ba2ddc7c44ec9a145270931d3a315ec8","city2d-rebuild-air-airport.js":"ce755380319112733bb208a7b5a2308cfc4ed59cce111298356d6891a3125bc3","city2d-rebuild-air-docks.js":"5aea2ae4f627f69dfcccff609f896d0c098a784892cd67ee05e35982a8330f9b","city2d-rebuild-air-airfield.js":"07fdc79f177728575713f03053b6931da8315908a757f5b3d26912e682818274","city2d-rebuild-air-geometry.js":"9928e7873dbad39dbf452f1cbac94e8d8f484621acb700cbee68651c6893a26c","city2d-rebuild-walkers.js":"f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56","city2d-rebuild-services.js":"647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9","city2d-npc-activity.js":"743f19c86cd23227d4cdfaa48289221747c0c00455e73c7155f2e31c02d2d0ba"});
export function verifyActualNativeSources(nativeDir){
 for(const [file,digest] of Object.entries(actualNativeAssetPins))assert.equal(sha(readFileSync(resolve(nativeDir,file))),digest,'actual R1260 native '+file);
}
export function verifyOldRelevantStaticEquivalence(oldSiteDir,nativeDir){
 verifyActualNativeSources(nativeDir);
 const norm=s=>s.replace(/\?v=[^'"]+(?=['"])/g,''),get=(d,f)=>norm(readFileSync(resolve(d,f),'utf8'));
 const names=['city2d-grid.js','city2d-rebuild-block.js','city2d-rebuild-physics.js','city2d-streets.js','city2d-nation-data.js','city2d-rebuild-district.js','city2d-rebuild-links.js','city2d-rebuild-air-airport.js','city2d-corridors.js','city2d-coast-port-access.js'];
 for(const f of names)assert.equal(get(oldSiteDir,f),get(nativeDir,f),f);
 let f='city2d-rebuild-ground.js',a=get(oldSiteDir,f),b=get(nativeDir,f);
 assert.equal(a,b.replace("    routingEpoch:()=>network.pathEpoch()+':'+(original?.busGroundRevision?.()??0),\n",''));
 f='city2d-map-contract.js';a=get(oldSiteDir,f);b=get(nativeDir,f);
 assert.equal(a.replace(/\nimport \{verifyInstitutionalEnvelope\}[^\n]+\n/,'').replace('  verifyInstitutionalEnvelope(s);\n',''),b);
 f='city2d-rebuild-streets.js';a=get(oldSiteDir,f);b=get(nativeDir,f);
 const piece=(s,start,end)=>{const i=s.indexOf(start),j=s.indexOf(end,i);assert.ok(i>=0&&j>i);return s.slice(i,j);};
 assert.equal(piece(a,'import ','function push('),piece(b,'import ','function push('));
 assert.equal(piece(a,'function arc(','  function node('),piece(b,'function arc(','  function node(').replace('const edges=new Map();let pathEpoch=0;','const edges=new Map();'));
 return {oldSourceGit:'3f8337f05e92cbd448813c92dc3ef54f8463a970',actualAssets:actualNativeAssetPins,unchangedLocalGeometry:[...names,'city2d-rebuild-ground.js','city2d-map-contract.js','city2d-rebuild-streets.js:header,arc,createStreetNetwork through segment'],excluded:'Only unrelated route search, cache epoch exports, future institutional envelope validator absent from original housing, and cache version query strings differ.'};
}
export async function createResidentialCurbContactAudit(mapRoot,manifestRaw,parts,nativeDir){
 verifyActualNativeSources(nativeDir);
 const {streetGround}=await import(pathToFileURL(resolve(nativeDir,'city2d-rebuild-ground.js')).href);
 const ctx=openVerifiedSchoolBoundaryContext(mapRoot),prior=readPriorMobility(manifestRaw,parts),districts=ctx.artifact.manifest.districts.map(x=>x.id);assert.equal(districts.length,296);
 return Object.freeze({pin:expectedSchoolSourcePin,districts,priorManifest:prior.manifest,inspect:id=>auditSignedResidentialCurbDistrict(ctx,prior,id,streetGround)});
}
