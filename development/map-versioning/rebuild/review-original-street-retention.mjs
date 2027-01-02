// Pure source certificate verifier for the exact original-768 retention case.
// Never launches an alternate game, signs a map, changes any files or enables
// the running website. Inputs are materialized actual immutable source bytes.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {isDeepStrictEqual as same} from 'node:util';
import {readArtifact,hash,sha} from './artifact.mjs';
import {streetId} from '../../../site/city2d-rebuild-streets.js';
import {streetX,streetY,lane,walkLine,crossingWidth} from '../../../site/city2d-rebuild-block.js';
import * as patched from '../../../site/city2d-rebuild-ground.js';
import * as helper from '../../../site/city2d-rebuild-road-retention.js';
const ck=(a,b)=>{if(!a)throw Error(b)},raw=p=>readFileSync(p),ex=(b,h)=>{ck(sha(b)===h,'unexpected exact raw '+h);return JSON.parse(b)},gitBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const priorAuditSHA='e3fded5e32e3402ba09d6478c07e9d540d5337f449dff053f0b39a2b6165ddfa',inventorySHA='1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6';
export async function reviewExactOriginalStreetRetention({baselineSourceRoot,parentRoot,candidateRoot,candidateFor,inventoryPath,inventoryBytes,priorAuditPath,priorAuditBytes,onlyDistricts=null}={}){
 ck(baselineSourceRoot&&parentRoot&&(candidateRoot||typeof candidateFor==='function')&&(inventoryPath||inventoryBytes)&&(priorAuditPath||priorAuditBytes),'require exact baseline source, signed artifact, final materialized candidate, inventory and prior audit');
 const pinned={'site/city2d-rebuild-streets.js':'18cd024353053a285c5d9e87cc079c4915ece93b','site/city2d-rebuild-ground.js':'c3feff850c478d2be00bebea5b48d2057f31f2ee','site/city2d-rebuild-links.js':'73d576b09d22847eebc304777494d5bb4fbeec43','site/city2d-rebuild-district.js':'038032b8fdb946672a01a536eb1f72b895c60387','site/city2d-map-contract.js':'2ff5b9053a114a3d6d6f7736ae8fe73f1ba37a65'};
 for(const [p,h]of Object.entries(pinned))ck(gitBlob(raw(join(baselineSourceRoot,p)))===h,'unverified original native module '+p);
 ck(sha(raw(join(baselineSourceRoot,'development/map-versioning/rebuild/settlement-audit.mjs')))==='ad92604b6fdb16271898825c60f05bab29a3dea7bc1ba27ae2370ad80716c490','unverified original retained compiler');
 const {streetGround}=await import(pathToFileURL(join(baselineSourceRoot,'site/city2d-rebuild-ground.js')).href),{openDistrict}=await import(pathToFileURL(join(baselineSourceRoot,'site/city2d-rebuild-district.js')).href),{retainedWorld,surveyTiles}=await import(pathToFileURL(join(baselineSourceRoot,'development/map-versioning/rebuild/settlement-audit.mjs')).href);
 const ringPath=new URL('./old-ring-shopping-route-proposals.mjs',import.meta.url),ringBytes=readFileSync(ringPath);ck(gitBlob(ringBytes)==='0607d7ce4dfa2866894a742b1270f10466def2fb','actual original ring source differs');
 const ringText=ringBytes.toString().replace(/from '(\.{1,2}\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,ringPath).href))+'\nexport {edgeProof,fullRetainedGeometry};';
 const ring=await import('data:text/javascript;base64,'+Buffer.from(ringText).toString('base64'));
 const combo=ex(inventoryBytes?Buffer.from(inventoryBytes):raw(inventoryPath),inventorySHA),evidence=ex(priorAuditBytes?Buffer.from(priorAuditBytes):gunzipSync(Buffer.from(raw(priorAuditPath).toString().trim(),'base64')),priorAuditSHA);
 ck(combo.rows.length===296&&evidence.rows.length===179&&evidence.newInventorySHA===inventorySHA,'exact source evidence scope');
 const artifact=readArtifact(parentRoot,combo.parentPin),native=surveyTiles(retainedWorld(artifact)),out=[];
 const badRows=evidence.rows.map(r=>({d:r.d,previousSHA:r.priorSHA,finalSHA:r.finalSHA,rows:r.rows.filter(q=>q.status==='candidate native source not established')})).filter(x=>x.rows.length);
 ck(badRows.length===150&&badRows.reduce((n,r)=>n+r.rows.length,0)===768,'incorrect original failed edge roster');
 ck(onlyDistricts===null||Array.isArray(onlyDistricts)&&onlyDistricts.length>0&&new Set(onlyDistricts).size===onlyDistricts.length&&onlyDistricts.every(id=>badRows.some(x=>x.d===id)),'unverified targeted district selection');
 for(const bad of badRows){if(onlyDistricts&&!onlyDistricts.includes(bad.d))continue;
 const d=bad.d,row=combo.rows.find(x=>x.district===d),ob=raw(join(parentRoot,'districts',d+'.json')),old=ex(ob,row.originalDigest),nb=candidateFor?Buffer.from(candidateFor(d,row)):raw(join(candidateRoot,'districts',d+'.json')),next=ex(nb,row.unsignedCandidateDigest);
 ck(same(old.metro,next.metro)&&same(old.footways,next.footways)&&same(old.shopping,next.shopping)&&same(old.passages,next.passages),'original route source differs');
 const ov=openDistrict(old),nv=openDistrict(next),og=streetGround(ov,native),bg=streetGround(nv,native),defaultPatched=patched.streetGround(nv,native);
 ck(bad.finalSHA===sha(nb),'precise original failed source district changed');
 const policy=helper.buildOriginalStreetRetention({mode:'source-only-original-signed-edge-retention',parentPin:combo.parentPin,nativeSource:native,originalGround:og,beforeGround:bg,view:nv,edges:bad.rows.map(x=>x.e)}),inspect=policy.inspect(),ng=patched.streetGround(nv,native,policy);
 const rejects=fn=>{try{fn();return false}catch{return true}};
 if(!out.length)ck(rejects(()=>patched.streetGround(nv,native,{...policy}))&&rejects(()=>patched.streetGround(openDistrict(next),native,policy))&&rejects(()=>patched.streetGround(nv,null,policy))&&rejects(()=>helper.buildOriginalStreetRetention({mode:'source-only-original-signed-edge-retention',parentPin:combo.parentPin,nativeSource:native,originalGround:bg,beforeGround:bg,view:nv,edges:[bad.rows[0].e]}))&&rejects(()=>helper.buildOriginalStreetRetention({mode:'source-only-original-signed-edge-retention',parentPin:combo.parentPin,nativeSource:native,originalGround:og,beforeGround:bg,view:nv,edges:[bad.rows[0].e,bad.rows[0].e]})),'source ownership negative failed');
 const rows=[],adjacent=[],walkRows=[],unexpected=[],stepKey=(a,b,id)=>JSON.stringify([[a.i,a.j,a.x,a.y].join('/'),[b.i,b.j,b.x,b.y].join('/'),id]),affectedJunctions=new Set(inspect.junctions.map(p=>p.join('/'))),scope=new Map(),knownTarget=new Map(bad.rows.map(x=>[x.id,x]));
 for(const r of inspect.affected){
  const [i,j,a]=r.edge,id=r.id,oldSeg=og.segment(...r.edge),beforeSeg=bg.segment(...r.edge),defaultSeg=defaultPatched.segment(...r.edge),afterSeg=ng.segment(...r.edge);
  ck(same(beforeSeg,defaultSeg),'patched default changed original behaviour '+id);
  const oldCross=(oldSeg?.crossings??[]).map(JSON.stringify),beforeCross=(beforeSeg?.crossings??[]).map(JSON.stringify),afterCross=(afterSeg?.crossings??[]).map(JSON.stringify),turnKey=t=>JSON.stringify([t.to,t.turn,t.direction]),oldTurns=(oldSeg?.turns??[]).map(turnKey),beforeTurns=(beforeSeg?.turns??[]).map(turnKey),afterTurns=(afterSeg?.turns??[]).map(turnKey);
  const nonAuthorizedCross=afterCross.filter(x=>!r.allowedCrossingKeys.includes(x)),nonAuthorizedTurn=afterTurns.filter(x=>!r.allowedTurnKeys.includes(x));if(nonAuthorizedCross.length||nonAuthorizedTurn.length||!!afterSeg!==r.allow)unexpected.push({id,target:r.target,kind:'new-or-lost-edge-cross-turn',before:!!beforeSeg,after:!!afterSeg,allow:r.allow,nonAuthorizedCross,nonAuthorizedTurn});
  const o=ring.edgeProof(r.target?og:bg,r.edge,false),ob=o&&ring.fullRetainedGeometry(r.target?og:bg,r.edge,o,false),f=o&&ring.fullRetainedGeometry(ng,r.edge,o,false),oldSource=!!ob&&!ob.lostTurns.length,finalSource=!!f&&!f.lostTurns.length;
  const row={id,edge:r.edge,target:r.target,beforeExists:!!beforeSeg,afterExists:!!afterSeg,edgeAllowed:r.allow,oldSource,finalSource,originalGeometrySHA:o?hash(o):null,originalProofSHA:ob?hash(ob):null,finalProofSHA:f?hash(f):null,lostOldCrossings:(r.target?oldCross:beforeCross).filter(x=>!afterCross.includes(x)),lostOldTurns:(r.target?oldTurns:beforeTurns).filter(x=>!afterTurns.includes(x)),extraAuthorizedHistoricalTurns:!r.target?afterTurns.filter(x=>!beforeTurns.includes(x)&&r.allowedTurnKeys.includes(x)):[],newCrossings:nonAuthorizedCross,newTurns:nonAuthorizedTurn};
  if(r.target){
   const x=knownTarget.get(id);ck(x&&o&&hash(o)===x.oldNativeGeometry&&hash(ob)===x.oldNativeProof,'target prior actual proof differs '+id);
   row.exactOriginalCrossTurn=!!afterSeg&&same(oldCross,afterCross)&&same(oldTurns,afterTurns);row.retained=finalSource&&row.exactOriginalCrossTurn&&row.lostOldTurns.length===0&&row.lostOldCrossings.length===0;
   rows.push(row);
  }else{row.priorLegitimateRetained=!oldSource||finalSource;row.priorCrossTurnRetained=!beforeSeg||!!afterSeg&&!row.lostOldCrossings.length&&!row.lostOldTurns.length;adjacent.push(row);}
  for(const p of [[i,j],[i+1-a,j+a]])scope.set(p.join('/'),p);
 }
 const innerIDs=new Set(inspect.affected.map(q=>q.id)),outerEdges=new Map(),outer=[];
 for(const [i,j]of scope.values())for(let k=0;k<4;k++){const e=[i-(k===2?1:0),j-(k===3?1:0),k%2];if(e[0]<0||e[1]<0)continue;let id;try{id=streetId(...e)}catch{continue;}if(!innerIDs.has(id))outerEdges.set(id,e);}
 for(const [id,e]of outerEdges){const before=bg.segment(...e),after=ng.segment(...e),def=defaultPatched.segment(...e);ck(same(before,def),'default prior outer edge changed '+id);const row={id,edge:e,priorExists:!!before,afterExists:!!after,exactSegment:same(before,after)};if(before){const ag=ring.edgeProof(bg,e,false),a=ag&&ring.fullRetainedGeometry(bg,e,ag,false),b=ag&&ring.fullRetainedGeometry(ng,e,ag,false);row.priorValid=!!a&&!a.lostTurns.length;row.afterValid=!!b&&!b.lostTurns.length;row.priorSHA=a?hash(a):null;row.afterSHA=b?hash(b):null;}outer.push(row);if(!row.exactSegment||(row.priorValid&&!row.afterValid))unexpected.push({kind:'outer-adjacent-existing-edge-change',...row});}
 // Verify actual local directed walkway topology, not just crossing fields.
 const actualSteps=new Set(),stepLocations=new Map();
 for(const [i,j]of scope.values())for(const x of [-1,1])for(const y of [-1,1]){const p=ng.footCorner(i,j,x,y);if(!p)continue;const from={i,j,x,y,p};for(const q of ng.neighbours(from)){const b=q.node;if(affectedJunctions.has([i,j].join('/'))||affectedJunctions.has([b.i,b.j].join('/'))){const k=stepKey(from,b,q.id);actualSteps.add(k);stepLocations.set(k,{from:[i,j,x,y],to:[b.i,b.j,b.x,b.y],id:q.id,path:q.path});}}}
 const beforeSteps=new Set(inspect.beforeWalkKeys),originalSteps=new Set(inspect.originalWalkKeys);
 const newSteps=[...actualSteps].filter(x=>!beforeSteps.has(x)&&!originalSteps.has(x)),lostBeforeSteps=[...beforeSteps].filter(x=>!actualSteps.has(x));
 // A prior through-walk across the omitted original road is not an
 // approved crossing. Classify only this exact graph artefact separately;
 // all other prior lawful walks remain blockers pending source correction.
 const lostThrough=[],lostCandidateOnlyCrossing=[],restoredCrossIdentity=[],lostLegitimate=[];for(const k of lostBeforeSteps){const [a,b,id]=JSON.parse(k),u=a.split('/').map(Number),v=b.split('/').map(Number);let kind=null,crossReplacement=null;
  if(u[0]===v[0]&&u[1]===v[1]&&!originalSteps.has(k)){
   const i=u[0],j=u[1],axis=u[2]!==v[2]?0:u[3]!==v[3]?1:-1;
   if(axis>=0){const dir=axis===0?(u[3]>0?1:3):(u[2]>0?0:2),e=[i-(dir===2?1:0),j-(dir===3?1:0),dir%2],x=knownTarget.get(streetId(...e));if(x){const [ei,ej,ea]=e,start=[streetX(ei),streetY(ej)],end=[streetX(ei+1-ea),streetY(ej+ea)],length=Math.hypot(end[0]-start[0],end[1]-start[1]),offset=(i===ei&&j===ej)?walkLine:length-walkLine,t=offset-crossingWidth/2,rect=[start[0]-ea*lane+(1-ea)*t,start[1]-(1-ea)*lane+ea*t,...(ea?[lane*2,crossingWidth]:[crossingWidth,lane*2])],os=og.segment(...e),bs=bg.segment(...e),oldCross=!!os?.crossings.some(r=>same(r,rect)),priorCross=!!bs?.crossings.some(r=>same(r,rect));if(oldCross&&!bs){const restoredID=streetId(...e),replacement=JSON.stringify([a,b,restoredID]);if(actualSteps.has(replacement)&&originalSteps.has(replacement)){kind='same-directed-corners-restored-original-crossing-id';crossReplacement={key:replacement,id:restoredID,path:stepLocations.get(replacement)?.path};}}
   else if(!oldCross&&!bs)kind='through-former-missing-original-road';else if(!oldCross&&priorCross)kind='candidate-only-crossing-not-original-certified';}}
  }(kind==='through-former-missing-original-road'?lostThrough:kind==='candidate-only-crossing-not-original-certified'?lostCandidateOnlyCrossing:kind==='same-directed-corners-restored-original-crossing-id'?restoredCrossIdentity:lostLegitimate).push({key:k,from:u,to:v,id,kind,crossReplacement});}
 const districtResult={d,finalSHA:sha(nb),rows,adjacent,outer,unexpected,newSteps,lostThrough,lostCandidateOnlyCrossing,restoredCrossIdentity,lostLegitimate,priorWalkCount:beforeSteps.size,actualWalkCount:actualSteps.size,originalWalkCount:originalSteps.size,affectedEdges:inspect.affected.length,affectedJunctions:inspect.junctions.length,policyDigest:hash(inspect)};
 out.push(districtResult);console.log(JSON.stringify({d,target:rows.length,retained:rows.filter(q=>q.retained).length,adjacent:adjacent.length,outer:outer.length,outerPriorValid:outer.filter(q=>q.priorValid).length,outerLost:outer.filter(q=>!q.exactSegment||q.priorValid&&!q.afterValid).length,priorValid:adjacent.filter(q=>q.oldSource).length,lostPriorValid:adjacent.filter(q=>q.oldSource&&!q.finalSource).length,lostPriorCrossTurn:adjacent.filter(q=>!q.priorCrossTurnRetained).length,unexpected:unexpected.length,newSteps:newSteps.length,lostLegitimate:lostLegitimate.length,lostThrough:lostThrough.length,lostCandidateOnlyCrossing:lostCandidateOnlyCrossing.length,restoredCrossIdentity:restoredCrossIdentity.length,example:unexpected[0]??lostLegitimate[0]??rows.find(q=>!q.retained)}));
 }const all=out.flatMap(x=>x.rows),adj=out.flatMap(x=>x.adjacent),outer=out.flatMap(x=>x.outer),counts={total:all.length,retained:all.filter(q=>q.retained).length,blocked:all.filter(q=>!q.retained).length,adjacent:adj.length,outer:outer.length,outerPriorValid:outer.filter(q=>q.priorValid).length,outerLost:outer.filter(q=>!q.exactSegment||q.priorValid&&!q.afterValid).length,priorValid:adj.filter(q=>q.oldSource).length,lostPriorValid:adj.filter(q=>q.oldSource&&!q.finalSource).length,lostPriorCrossTurn:adj.filter(q=>!q.priorCrossTurnRetained).length,unexpected:out.reduce((n,r)=>n+r.unexpected.length,0),newSteps:out.reduce((n,r)=>n+r.newSteps.length,0),lostLegitimate:out.reduce((n,r)=>n+r.lostLegitimate.length,0),lostThrough:out.reduce((n,r)=>n+r.lostThrough.length,0),lostCandidateOnlyCrossing:out.reduce((n,r)=>n+r.lostCandidateOnlyCrossing.length,0),restoredCrossIdentity:out.reduce((n,r)=>n+r.restoredCrossIdentity.length,0),sourceOwnershipNegativeChecks:5},reasons={};return {...(onlyDistricts?{scopeLimited:true,onlyDistricts,complete:false}:{}),kind:'original edge-only native compatibility exact source proof',combinedParentSHA:'07e7d3efb78aedb3e3f4dc5835fb0167e69d09f86308dab88b0191f79dc62bac',newInventorySHA:'1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6',sourceOnly:true,mayActivate:false,authorizesWrite:false,actualRoadAuthority:null,counts,reasons,digest:hash(out),rows:out};}

// A caller may run against actual pinned source bytes only; output is a
// source certificate, not any gameplay, production, land or road authority.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [baselineSourceRoot,parentRoot,candidateRoot,inventoryPath,priorAuditPath]=process.argv.slice(2);
 console.log(JSON.stringify(await reviewExactOriginalStreetRetention({baselineSourceRoot,parentRoot,candidateRoot,inventoryPath,priorAuditPath})));
}
